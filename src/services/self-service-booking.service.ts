import {
  AppointmentStatus,
  TreatmentStatus,
  ReminderStatus,
} from '@prisma/client';
import prisma from '../config/prisma';
import { ApiError } from '../utils/ApiError';

export interface ConfirmSelfServiceBookingPayload {
  bookingToken: string;
  scheduledAt: string;
  notes?: string;
}

export class SelfServiceBookingService {
  /**
   * TSK-304 (Step 1): Validate bookingToken from WhatsApp/SMS link and retrieve
   * patient context, procedure details, and available time slots for self-service scheduling.
   */
  static async getBookingContextByToken(bookingToken: string) {
    const reminder = await prisma.reminder.findUnique({
      where: { bookingToken },
      include: {
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
          },
        },
        patientProcedure: {
          include: {
            procedure: {
              select: {
                id: true,
                name: true,
                code: true,
                description: true,
                category: true,
              },
            },
            performedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
            appointments: {
              where: {
                status: {
                  in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
                },
              },
              orderBy: {
                scheduledAt: 'asc',
              },
            },
          },
        },
        appointment: true,
      },
    });

    if (!reminder) {
      throw new ApiError(404, 'Invalid or expired scheduling link (bookingToken not found).');
    }

    if (!reminder.patientProcedure) {
      throw new ApiError(
        400,
        'This scheduling link is not linked to an active clinical follow-up procedure.'
      );
    }

    const treatment = reminder.patientProcedure;

    if (
      treatment.status === TreatmentStatus.COMPLETED ||
      treatment.status === TreatmentStatus.CANCELLED
    ) {
      throw new ApiError(
        409,
        `This follow-up treatment is already marked as ${treatment.status} and cannot be scheduled.`
      );
    }

    const existingActiveAppointment =
      treatment.appointments.length > 0 ? treatment.appointments[0] : null;

    // Generate available 30-minute clinic slots around the suggested followUpDueDate (or starting tomorrow if overdue)
    const suggestedSlots = await this.generateAvailableSlots({
      referenceDate: treatment.followUpDueDate,
      dentistId: treatment.performedById ?? undefined,
      daysToOffer: 5,
    });

    return {
      bookingToken: reminder.bookingToken,
      alreadyBooked: Boolean(existingActiveAppointment),
      existingAppointment: existingActiveAppointment,
      patient: reminder.patient,
      treatment: {
        patientProcedureId: treatment.id,
        procedureName: treatment.procedure.name,
        procedureCode: treatment.procedure.code,
        procedureDescription: treatment.procedure.description,
        procedureDate: treatment.procedureDate,
        suggestedFollowUpDate: treatment.followUpDueDate,
        status: treatment.status,
        dentist: treatment.performedBy
          ? {
              id: treatment.performedBy.id,
              fullName: `${treatment.performedBy.firstName} ${treatment.performedBy.lastName}`,
            }
          : null,
      },
      availableSlots: suggestedSlots,
    };
  }

  /**
   * Generate available 30-minute clinic slots (08:00–12:00 and 14:00–17:30 America/Bogota, Mon–Sat)
   * excluding already booked PENDING/CONFIRMED appointments to prevent double-booking.
   */
  static async generateAvailableSlots(params: {
    referenceDate: Date;
    dentistId?: string;
    daysToOffer?: number;
  }) {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    // Start offering slots from followUpDueDate if in the future, otherwise from tomorrow
    const startDate = new Date(
      Math.max(params.referenceDate.getTime(), tomorrow.getTime())
    );
    startDate.setHours(0, 0, 0, 0);

    const daysToOffer = params.daysToOffer ?? 5;
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + daysToOffer + 2);
    endDate.setHours(23, 59, 59, 999);

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        status: {
          in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        scheduledAt: {
          gte: startDate,
          lte: endDate,
        },
        ...(params.dentistId && { userId: params.dentistId }),
      },
      select: {
        scheduledAt: true,
        durationMinutes: true,
      },
    });

    const occupiedTimestamps = new Set(
      existingAppointments.map((appt) => appt.scheduledAt.toISOString())
    );

    // Standard clinic hours in Bogota (UTC-5): 08:00-11:30 and 14:00-17:30
    const clinicHours = [8, 9, 10, 11, 14, 15, 16, 17];
    const clinicMinutes = [0, 30];

    const availableDays: Array<{
      date: string;
      slots: string[];
    }> = [];

    const cursor = new Date(startDate);
    let collectedBusinessDays = 0;

    while (collectedBusinessDays < daysToOffer) {
      // Skip Sundays (0)
      if (cursor.getDay() !== 0) {
        const yyyy = cursor.getFullYear();
        const mm = String(cursor.getMonth() + 1).padStart(2, '0');
        const dd = String(cursor.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}-${mm}-${dd}`;

        const daySlots: string[] = [];

        for (const hour of clinicHours) {
          for (const minute of clinicMinutes) {
            const hh = String(hour).padStart(2, '0');
            const min = String(minute).padStart(2, '0');
            // Explicit -05:00 offset for Colombia (America/Bogota)
            const slotIso = new Date(`${dateStr}T${hh}:${min}:00.000-05:00`).toISOString();

            if (!occupiedTimestamps.has(slotIso) && new Date(slotIso) > now) {
              daySlots.push(slotIso);
            }
          }
        }

        if (daySlots.length > 0) {
          availableDays.push({
            date: dateStr,
            slots: daySlots,
          });
          collectedBusinessDays++;
        }
      }

      cursor.setDate(cursor.getDate() + 1);
    }

    return availableDays;
  }

  /**
   * Retrieve available 30-minute clinic slots for a single specific date (YYYY-MM-DD)
   * Compatible with GET /api/bookings/:token/slots?date=YYYY-MM-DD
   */
  static async getAvailableSlotsForDate(bookingToken: string, dateStr: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new ApiError(400, 'Query parameter "date" must use YYYY-MM-DD format.');
    }

    const reminder = await prisma.reminder.findUnique({
      where: { bookingToken },
      include: {
        patientProcedure: true,
      },
    });

    if (!reminder || !reminder.patientProcedure) {
      throw new ApiError(404, 'Invalid or expired booking token.');
    }

    const targetDate = new Date(`${dateStr}T00:00:00.000-05:00`);
    if (isNaN(targetDate.getTime())) {
      throw new ApiError(400, 'Invalid calendar date.');
    }

    // Clinic closed on Sundays (0)
    if (targetDate.getUTCDay() === 0 && new Date(`${dateStr}T12:00:00.000-05:00`).getDay() === 0) {
      return [];
    }

    const dayStart = new Date(`${dateStr}T00:00:00.000-05:00`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999-05:00`);
    const now = new Date();

    const existingAppointments = await prisma.appointment.findMany({
      where: {
        status: {
          in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        scheduledAt: {
          gte: dayStart,
          lte: dayEnd,
        },
        ...(reminder.patientProcedure.performedById && {
          userId: reminder.patientProcedure.performedById,
        }),
      },
      select: {
        scheduledAt: true,
      },
    });

    const occupiedTimestamps = new Set(
      existingAppointments.map((appt) => appt.scheduledAt.toISOString())
    );

    const clinicHours = [8, 9, 10, 11, 14, 15, 16, 17];
    const clinicMinutes = [0, 30];
    const slots: string[] = [];

    for (const hour of clinicHours) {
      for (const minute of clinicMinutes) {
        const hh = String(hour).padStart(2, '0');
        const min = String(minute).padStart(2, '0');
        const slotIso = new Date(`${dateStr}T${hh}:${min}:00.000-05:00`).toISOString();

        if (!occupiedTimestamps.has(slotIso) && new Date(slotIso) > now) {
          slots.push(slotIso);
        }
      }
    }

    return slots;
  }

  /**
   * TSK-304 (Step 2): Book or reschedule an appointment via self-service bookingToken
   * Atomically creates the Appointment, links it to the Reminder, updates PatientProcedure
   * to FOLLOWUP_SCHEDULED, and clears any open escalation flags.
   */
  static async confirmSelfServiceBooking(payload: ConfirmSelfServiceBookingPayload) {
    const requestedDate = new Date(payload.scheduledAt);

    if (isNaN(requestedDate.getTime())) {
      throw new ApiError(400, 'Invalid scheduledAt ISO-8601 date format.');
    }

    if (requestedDate <= new Date()) {
      throw new ApiError(400, 'Appointment slot must be scheduled in the future.');
    }

    const reminder = await prisma.reminder.findUnique({
      where: { bookingToken: payload.bookingToken },
      include: {
        patient: true,
        patientProcedure: {
          include: {
            procedure: true,
            appointments: {
              where: {
                status: {
                  in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
                },
              },
            },
          },
        },
      },
    });

    if (!reminder) {
      throw new ApiError(404, 'Invalid or expired scheduling link (bookingToken not found).');
    }

    if (!reminder.patientProcedure) {
      throw new ApiError(
        400,
        'This scheduling link does not have an associated follow-up procedure.'
      );
    }

    const treatment = reminder.patientProcedure;

    if (
      treatment.status === TreatmentStatus.COMPLETED ||
      treatment.status === TreatmentStatus.CANCELLED
    ) {
      throw new ApiError(
        409,
        `Cannot book an appointment for a ${treatment.status} treatment.`
      );
    }

    // Check slot collision for the assigned dentist (or clinic slot)
    const conflictingAppointment = await prisma.appointment.findFirst({
      where: {
        scheduledAt: requestedDate,
        status: {
          in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        ...(treatment.performedById && { userId: treatment.performedById }),
        ...(treatment.appointments[0] && {
          id: { not: treatment.appointments[0].id },
        }),
      },
    });

    if (conflictingAppointment) {
      throw new ApiError(
        409,
        'The selected time slot was just booked by another patient. Please choose another available slot.'
      );
    }

    const existingAppointment = treatment.appointments[0];
    const bookingNote = payload.notes?.trim()
      ? `[SELF-SERVICE] ${payload.notes.trim()}`
      : '[SELF-SERVICE] Booked by patient via notification link.';

    // Execute atomic transaction in Neon PostgreSQL
    const result = await prisma.$transaction(async (tx) => {
      const appointment = existingAppointment
        ? await tx.appointment.update({
            where: { id: existingAppointment.id },
            data: {
              scheduledAt: requestedDate,
              status: AppointmentStatus.CONFIRMED,
              notes: bookingNote,
            },
          })
        : await tx.appointment.create({
            data: {
              patientId: reminder.patientId,
              patientProcedureId: treatment.id,
              userId: treatment.performedById,
              scheduledAt: requestedDate,
              durationMinutes: 30,
              status: AppointmentStatus.CONFIRMED,
              notes: bookingNote,
            },
          });

      const updatedTreatment = await tx.patientProcedure.update({
        where: { id: treatment.id },
        data: {
          status: TreatmentStatus.FOLLOWUP_SCHEDULED,
        },
        include: {
          procedure: {
            select: {
              name: true,
              code: true,
            },
          },
        },
      });

      // Link appointment to reminder & mark escalation resolved if it was flagged
      await tx.reminder.update({
        where: { id: reminder.id },
        data: {
          appointmentId: appointment.id,
          status:
            reminder.status === ReminderStatus.SENT
              ? ReminderStatus.DELIVERED
              : reminder.status,
          isEscalated: false,
        },
      });

      return { appointment, updatedTreatment };
    });

    return {
      action: existingAppointment ? 'RESCHEDULED' : 'BOOKED',
      appointment: result.appointment,
      treatment: result.updatedTreatment,
      patient: {
        id: reminder.patient.id,
        firstName: reminder.patient.firstName,
        lastName: reminder.patient.lastName,
        phone: reminder.patient.phone,
        email: reminder.patient.email,
      },
    };
  }
}
