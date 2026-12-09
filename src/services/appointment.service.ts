import { AppointmentStatus, TreatmentStatus } from '@prisma/client';
import prisma from '../config/prisma';
import { ApiError } from '../utils/ApiError';

export interface CreateAppointmentInput {
  patientId: string;
  patientProcedureId?: string;
  userId?: string;
  scheduledAt: string;
  durationMinutes?: number;
  notes?: string;
}

export interface UpdateAppointmentInput {
  scheduledAt?: string;
  durationMinutes?: number;
  status?: AppointmentStatus;
  userId?: string | null;
  notes?: string;
}

export class AppointmentService {
  static async listAppointments(filters?: {
    date?: string;
    status?: AppointmentStatus;
    patientId?: string;
  }) {
    let dateFilter = {};
    if (filters?.date) {
      const start = new Date(`${filters.date}T00:00:00.000-05:00`);
      const end = new Date(`${filters.date}T23:59:59.999-05:00`);
      if (isNaN(start.getTime())) {
        throw new ApiError(400, 'Invalid date filter. Use YYYY-MM-DD.');
      }
      dateFilter = { scheduledAt: { gte: start, lte: end } };
    }

    return prisma.appointment.findMany({
      where: {
        ...dateFilter,
        ...(filters?.status && { status: filters.status }),
        ...(filters?.patientId && { patientId: filters.patientId }),
      },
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
              select: { name: true, code: true },
            },
          },
        },
        user: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  static async createAppointment(input: CreateAppointmentInput) {
    const scheduledDate = new Date(input.scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      throw new ApiError(400, 'scheduledAt must be a valid ISO-8601 date.');
    }

    const patient = await prisma.patient.findUnique({
      where: { id: input.patientId },
    });
    if (!patient) {
      throw new ApiError(404, 'Patient not found.');
    }

    // Check dentist slot conflict if userId is provided
    if (input.userId) {
      const conflict = await prisma.appointment.findFirst({
        where: {
          userId: input.userId,
          scheduledAt: scheduledDate,
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
        },
      });
      if (conflict) {
        throw new ApiError(409, 'Selected time slot is already booked for this provider.');
      }
    }

    return prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.create({
        data: {
          patientId: input.patientId,
          patientProcedureId: input.patientProcedureId || null,
          userId: input.userId || null,
          scheduledAt: scheduledDate,
          durationMinutes: input.durationMinutes ?? 30,
          status: AppointmentStatus.CONFIRMED,
          notes: input.notes || null,
        },
        include: {
          patient: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          patientProcedure: {
            include: { procedure: { select: { name: true } } },
          },
        },
      });

      if (input.patientProcedureId) {
        await tx.patientProcedure.update({
          where: { id: input.patientProcedureId },
          data: { status: TreatmentStatus.FOLLOWUP_SCHEDULED },
        });
      }

      return appointment;
    });
  }

  static async updateAppointment(id: string, input: UpdateAppointmentInput) {
    const existing = await prisma.appointment.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, 'Appointment not found.');
    }

    const nextScheduledAt = input.scheduledAt
      ? new Date(input.scheduledAt)
      : existing.scheduledAt;

    if (input.scheduledAt && isNaN(nextScheduledAt.getTime())) {
      throw new ApiError(400, 'scheduledAt must be a valid ISO-8601 date.');
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.appointment.update({
        where: { id },
        data: {
          scheduledAt: nextScheduledAt,
          ...(input.durationMinutes !== undefined && {
            durationMinutes: input.durationMinutes,
          }),
          ...(input.status && { status: input.status }),
          ...(input.userId !== undefined && { userId: input.userId }),
          ...(input.notes !== undefined && { notes: input.notes }),
        },
        include: {
          patient: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          patientProcedure: {
            include: { procedure: { select: { name: true } } },
          },
        },
      });

      // Synchronize PatientProcedure status when appointment outcome changes
      if (updated.patientProcedureId && input.status) {
        if (input.status === AppointmentStatus.COMPLETED) {
          await tx.patientProcedure.update({
            where: { id: updated.patientProcedureId },
            data: { status: TreatmentStatus.COMPLETED },
          });
        } else if (
          input.status === AppointmentStatus.CANCELLED ||
          input.status === AppointmentStatus.NO_SHOW
        ) {
          await tx.patientProcedure.update({
            where: { id: updated.patientProcedureId },
            data: { status: TreatmentStatus.OVERDUE },
          });
        }
      }

      return updated;
    });
  }
}