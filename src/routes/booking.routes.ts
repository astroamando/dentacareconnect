<<<<<<< HEAD
import { Router } from 'express';
import {
  getSelfServiceBookingDetails,
  submitSelfServiceBooking,
} from '../controllers/booking.controller';
import {
  bookingTokenParamValidator,
  confirmBookingValidator,
} from '../validators/booking.validator';
import { validateRequest } from '../middlewares/validate.middleware';

const router = Router();

// GET /api/public/schedule/:bookingToken - Fetch treatment context & available clinic slots
router.get(
  '/:bookingToken',
  bookingTokenParamValidator,
  validateRequest,
  getSelfServiceBookingDetails
);

// POST /api/public/schedule/:bookingToken - Confirm or reschedule follow-up appointment
router.post(
  '/:bookingToken',
  confirmBookingValidator,
  validateRequest,
  submitSelfServiceBooking
);

export default router;
=======
﻿import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { EmailService } from '../services/email.service';
import prisma from '../config/prisma';

const router = Router();

router.get('/:token', async (req, res, next) => {
  try {
    const token = req.params.token;

    res.setHeader('Cache-Control', 'no-store');

    const reminder = await prisma.reminder.findUnique({
      where: { bookingToken: token },
      include: {
        patient: true,
        patientProcedure: {
          include: {
            procedure: true,
          },
        },
      },
    });

    if (!reminder || !reminder.patient.isActive) {
      return res.status(404).json({
        message: 'Invalid booking link.',
      });
    }

    const expiresAt = new Date(
      reminder.scheduledFor.getTime() +
      7 * 24 * 60 * 60 * 1000
    );

    if (
      expiresAt.getTime() <= Date.now() ||
      reminder.status === 'CANCELLED' ||
      reminder.appointmentId ||
      !reminder.patientProcedure ||
      reminder.patientProcedure.patientId !== reminder.patientId ||
      !['PENDING_FOLLOWUP', 'OVERDUE'].includes(
        reminder.patientProcedure.status
      )
    ) {
      return res.status(410).json({
        message: 'This booking link is no longer available.',
      });
    }

    return res.json({
      valid: true,
      procedureName: reminder.patientProcedure.procedure.name,
      followUpDueDate: reminder.patientProcedure.followUpDueDate,
      expiresAt,
    });
  } catch (error) {
    next(error);
  }
});


function validLink(reminder: any) {
  return reminder &&
    reminder.patient.isActive &&
    reminder.status !== 'CANCELLED' &&
    !reminder.appointmentId &&
    reminder.patientProcedure &&
    reminder.patientProcedure.patientId === reminder.patientId &&
    ['PENDING_FOLLOWUP', 'OVERDUE'].includes(
      reminder.patientProcedure.status
    ) &&
    reminder.scheduledFor.getTime() + 7 * 86400000 > Date.now();
}

function dailySlots(date: string): Date[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];

  return [8, 9, 10, 11, 13, 14, 15, 16]
    .map(hour => new Date(
      `${date}T${String(hour).padStart(2, '0')}:00:00-05:00`
    ))
    .filter(slot =>
      Number.isFinite(slot.getTime()) &&
      slot.toISOString().slice(0, 10) === date &&
      slot.getTime() > Date.now()
    );
}

async function availableDentists(
  db: Prisma.TransactionClient,
  slot: Date,
  patientId: string
) {
  const end = new Date(slot.getTime() + 30 * 60000);

  const appointments = await db.appointment.findMany({
    where: {
      status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] },
      scheduledAt: { lt: end },
    },
  });

  const conflicts = appointments.filter(a =>
    a.scheduledAt.getTime() + a.durationMinutes * 60000 >
      slot.getTime()
  );

  if (conflicts.some(a => a.patientId === patientId || !a.userId)) {
    return [];
  }

  const busyIds = conflicts
    .map(a => a.userId)
    .filter((id): id is string => id !== null);

  return db.user.findMany({
    where: {
      role: 'DENTIST',
      isActive: true,
      id: { notIn: busyIds },
    },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
}

router.get('/:token/slots', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');

    const reminder = await prisma.reminder.findUnique({
      where: { bookingToken: req.params.token },
      include: { patient: true, patientProcedure: true },
    });

    if (!reminder || !validLink(reminder)) {
      return res.status(410).json({
        message: 'Invalid or expired booking link.',
      });
    }

    const date = String(req.query.date || '');
    const slots = [];

    for (const slot of dailySlots(date)) {
      const dentists = await availableDentists(
        prisma, slot, reminder.patientId
      );

      if (dentists.length > 0) {
        slots.push(slot.toISOString());
      }
    }

    return res.json({
      date,
      timezone: 'America/Bogota',
      slots,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:token/confirm', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');

    const scheduledAt = new Date(req.body.scheduledAt);

    if (!Number.isFinite(scheduledAt.getTime())) {
      return res.status(400).json({
        message: 'Invalid appointment time.',
      });
    }

    const date = scheduledAt.toISOString().slice(0, 10);

    if (!dailySlots(date).some(
      slot => slot.getTime() === scheduledAt.getTime()
    )) {
      return res.status(400).json({
        message: 'Select a valid future appointment slot.',
      });
    }

    const result = await prisma.$transaction(async tx => {
      const reminder = await tx.reminder.findUnique({
        where: { bookingToken: req.params.token },
        include: { patient: true, patientProcedure: true },
      });

      if (!reminder || !validLink(reminder)) {
        return null;
      }

      const dentists = await availableDentists(
        tx, scheduledAt, reminder.patientId
      );

      if (dentists.length === 0) {
        return null;
      }

      const updated = await tx.patientProcedure.updateMany({
        where: {
          id: reminder.patientProcedureId!,
          status: { in: ['PENDING_FOLLOWUP', 'OVERDUE'] },
        },
        data: { status: 'FOLLOWUP_SCHEDULED' },
      });

      if (updated.count !== 1) return null;

      const appointment = await tx.appointment.create({
        data: {
          patientId: reminder.patientId,
          patientProcedureId: reminder.patientProcedureId,
          userId: dentists[0].id,
          scheduledAt,
          durationMinutes: 30,
          status: 'CONFIRMED',
        },
      });

      await tx.reminder.update({
        where: { id: reminder.id },
        data: { appointmentId: appointment.id },
      });

      return {
        appointment,
        email: reminder.patient.email,
      };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });

    if (!result) {
      return res.status(409).json({
        message: 'Booking link or appointment slot is no longer available.',
      });
    }

    const formattedDate = scheduledAt.toLocaleString('en-US', {
      timeZone: 'America/Bogota',
      dateStyle: 'full',
      timeStyle: 'short',
    });

    const message =
      `Your dental appointment is confirmed for ${formattedDate} (Colombia time).`;

    const emailResult = await EmailService.sendEmail({
      to: result.email,
      subject: 'Dental Appointment Confirmation',
      html: `<p>${message}</p>`,
      text: message,
    });

    return res.status(201).json({
      confirmed: true,
      appointmentId: result.appointment.id,
      scheduledAt: result.appointment.scheduledAt,
      emailStatus: emailResult.status,
      emailProvider: emailResult.provider,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2034'
    ) {
      return res.status(409).json({
        message: 'Reservation conflict. Please select a slot again.',
      });
    }

    next(error);
  }
});

export default router;

>>>>>>> 778ce6f42ad8f3133b246e60b66f7ddc295b8c8e
