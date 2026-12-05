import {
  TreatmentStatus,
  AppointmentStatus,
  ReminderStatus,
} from '@prisma/client';
import prisma from '../config/prisma';
import { env } from '../config/env';
import { UnresponsiveService } from './unresponsive.service';
import { ApiError } from '../utils/ApiError';

export type ReceptionistActionType =
  | 'CALLED_PATIENT'
  | 'RESCHEDULED_BY_PHONE'
  | 'LEFT_VOICEMAIL'
  | 'SENT_MANUAL_WHATSAPP'
  | 'DISMISSED_NO_LONGER_REQUIRED';

export interface LogReceptionistFollowUpPayload {
  procedureId: string; // ID del PatientProcedure
  actionType: ReceptionistActionType;
  staffName: string;
  notes?: string;
}

export class DashboardAlertService {
  /**
   * TSK-402: Build consolidated receptionist dashboard alerts & KPI metrics
   */
  static async getReceptionistDashboardAlerts(thresholdDays?: number) {
    const effectiveThreshold = thresholdDays ?? env.UNRESPONSIVE_THRESHOLD_DAYS;
    const now = new Date();

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const [
      unresponsiveReport,
      failedReminders,
      dueTodayProcedures,
      totalActivePatients,
      scheduledAppointmentsCount,
    ] = await Promise.all([
      UnresponsiveService.detectUnresponsivePatients({
        thresholdDays: effectiveThreshold,
      }),
      prisma.reminder.findMany({
        where: {
          status: ReminderStatus.FAILED,
          patientProcedure: {
            status: {
              in: [TreatmentStatus.PENDING_FOLLOWUP, TreatmentStatus.OVERDUE],
            },
            appointments: {
              none: {
                status: {
                  in: [
                    AppointmentStatus.PENDING,
                    AppointmentStatus.CONFIRMED,
                    AppointmentStatus.COMPLETED,
                  ],
                },
              },
            },
          },
        },
        include: {
          patient: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
              preferredChannel: true,
            },
          },
          patientProcedure: {
            include: {
              procedure: {
                select: {
                  name: true,
                  code: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 25,
      }),
      prisma.patientProcedure.findMany({
        where: {
          status: {
            in: [TreatmentStatus.PENDING_FOLLOWUP, TreatmentStatus.OVERDUE],
          },
          followUpDueDate: {
            gte: todayStart,
            lte: todayEnd,
          },
          appointments: {
            none: {
              status: {
                in: [
                  AppointmentStatus.PENDING,
                  AppointmentStatus.CONFIRMED,
                  AppointmentStatus.COMPLETED,
                ],
              },
            },
          },
        },
        include: {
          patient: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
              preferredChannel: true,
            },
          },
          procedure: {
            select: {
              name: true,
              code: true,
            },
          },
          performedBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: {
          followUpDueDate: 'asc',
        },
      }),
      prisma.patient.count({
        where: { isActive: true },
      }),
      prisma.appointment.count({
        where: {
          status: {
            in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
          },
        },
      }),
    ]);

    const actionQueue = [
      ...unresponsiveReport.patients.map((item) => ({
        alertId: `UNRESPONSIVE-${item.patientProcedureId}`,
        alertType: 'UNRESPONSIVE_PATIENT' as const,
        priority: item.urgencyLevel,
        title: `${item.patient.firstName} ${item.patient.lastName} sin respuesta (${item.daysSinceFirstNotification}d)`,
        description: `Notificado por ${item.channelsAttempted.join('/')} para control de ${item.procedureName} sin agendar cita.`,
        recommendedAction: 'Llamar al paciente para agendar manualmente su control odontológico.',
        patientProcedureId: item.patientProcedureId,
        patient: item.patient,
        procedureName: item.procedureName,
        dentistName: item.dentistName,
        followUpDueDate: item.followUpDueDate,
        daysElapsed: item.daysSinceFirstNotification,
      })),
      ...failedReminders
        .filter((rem) => rem.patientProcedure !== null)
        .map((rem) => ({
          alertId: `DELIVERY_FAILED-${rem.id}`,
          alertType: 'NOTIFICATION_DELIVERY_FAILED' as const,
          priority: 'HIGH' as const,
          title: `Fallo de entrega (${rem.channel}) - ${rem.patient.firstName} ${rem.patient.lastName}`,
          description: rem.errorMessage || `No se pudo entregar notificación al ${rem.patient.phone}.`,
          recommendedAction: 'Verificar número telefónico del paciente o contactar por llamada directa.',
          patientProcedureId: rem.patientProcedureId!,
          patient: {
            ...rem.patient,
            preferredChannel: String(rem.patient.preferredChannel),
          },
          procedureName: rem.patientProcedure!.procedure.name,
          dentistName: null,
          followUpDueDate: rem.patientProcedure!.followUpDueDate,
          daysElapsed: Math.floor(
            (now.getTime() - rem.createdAt.getTime()) / (1000 * 60 * 60 * 24)
          ),
        })),
      ...dueTodayProcedures.map((proc) => ({
        alertId: `DUE_TODAY-${proc.id}`,
        alertType: 'CONTROL_DUE_TODAY_UNBOOKED' as const,
        priority: 'MODERATE' as const,
        title: `Control sugerido HOY sin cita - ${proc.patient.firstName} ${proc.patient.lastName}`,
        description: `El control para ${proc.procedure.name} cumple plazo hoy y aún no tiene horario reservado.`,
        recommendedAction: 'Confirmar disponibilidad con el paciente durante el turno de hoy.',
        patientProcedureId: proc.id,
        patient: {
          ...proc.patient,
          preferredChannel: String(proc.patient.preferredChannel),
        },
        procedureName: proc.procedure.name,
        dentistName: proc.performedBy
          ? `${proc.performedBy.firstName} ${proc.performedBy.lastName}`
          : null,
        followUpDueDate: proc.followUpDueDate,
        daysElapsed: 0,
      })),
    ];

    const priorityRank: Record<string, number> = {
      CRITICAL: 1,
      HIGH: 2,
      MODERATE: 3,
    };

    actionQueue.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);

    return {
      generatedAt: now.toISOString(),
      kpis: {
        totalActivePatients,
        scheduledAppointmentsCount,
        unresponsivePatientsCount: unresponsiveReport.summary.totalUnresponsivePatients,
        criticalEscalationsCount: unresponsiveReport.summary.byUrgency.CRITICAL,
        failedDeliveriesCount: failedReminders.length,
        dueTodayUnbookedCount: dueTodayProcedures.length,
        totalOpenAlerts: actionQueue.length,
      },
      actionQueue,
    };
  }

  /**
   * TSK-402: Record receptionist manual intervention on a PatientProcedure alert
   * Updates procedure notes, status (if dismissed), and marks associated reminders as escalated.
   */
  static async logReceptionistFollowUp(payload: LogReceptionistFollowUpPayload) {
    const patientProcedure = await prisma.patientProcedure.findUnique({
      where: { id: payload.procedureId },
      include: {
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
        procedure: {
          select: {
            name: true,
            code: true,
          },
        },
      },
    });

    if (!patientProcedure) {
      throw new ApiError(404, `PatientProcedure with ID ${payload.procedureId} not found.`);
    }

    const now = new Date();
    const noteEntry = `[${now.toISOString()}] [RECEPTIONIST: ${payload.staffName}] Action: ${payload.actionType}${
      payload.notes ? ` - ${payload.notes}` : ''
    }`;

    const updatedNotes = patientProcedure.notes
      ? `${patientProcedure.notes}\n${noteEntry}`
      : noteEntry;

    const nextStatus =
      payload.actionType === 'DISMISSED_NO_LONGER_REQUIRED'
        ? TreatmentStatus.CANCELLED
        : patientProcedure.status;

    const [updatedProcedure] = await prisma.$transaction([
      prisma.patientProcedure.update({
        where: { id: payload.procedureId },
        data: {
          notes: updatedNotes,
          status: nextStatus,
        },
        include: {
          patient: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          },
          procedure: {
            select: {
              name: true,
              code: true,
            },
          },
        },
      }),
      prisma.reminder.updateMany({
        where: {
          patientProcedureId: payload.procedureId,
          isEscalated: false,
        },
        data: {
          isEscalated: true,
          escalatedAt: now,
          escalationNotes: noteEntry,
        },
      }),
    ]);

    return {
      loggedEntry: noteEntry,
      patientProcedure: updatedProcedure,
    };
  }
}