
import {
  AppointmentStatus,
  ReminderStatus,
  TreatmentStatus,
} from '@prisma/client';

import prisma from '../config/prisma';
import { env } from '../config/env';

export interface UnresponsiveQueryFilters {
  thresholdDays?: number;
  dentistName?: string;
}

export interface UnresponsivePatientItem {
  patientProcedureId: string;
  procedureName: string;
  procedureCode: string | null;
  dentistName: string | null;
  procedureDate: Date;
  followUpDueDate: Date;
  treatmentStatus: TreatmentStatus;
  patient: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    preferredChannel: string;
  };
  firstNotificationSentAt: Date;
  lastNotificationSentAt: Date;
  totalRemindersSent: number;
  channelsAttempted: string[];
  daysSinceFirstNotification: number;
  daysOverdueControl: number;
  urgencyLevel: 'MODERATE' | 'HIGH' | 'CRITICAL';
}

export class UnresponsiveService {
  /**
   * TSK-401: Detect patients who received notifications
   * but have not scheduled their follow-up appointment.
   */
  static async detectUnresponsivePatients(
    filters?: UnresponsiveQueryFilters
  ) {
    const thresholdDays =
      filters?.thresholdDays ?? env.UNRESPONSIVE_THRESHOLD_DAYS;

    const now = new Date();
    const millisecondsPerDay = 24 * 60 * 60 * 1000;

    const cutoffDate = new Date(
      now.getTime() - thresholdDays * millisecondsPerDay
    );

    const notificationStatuses = [
      ReminderStatus.SENT,
      ReminderStatus.DELIVERED,
      ReminderStatus.READ,
    ];

    const candidateTreatments =
      await prisma.patientProcedure.findMany({
        where: {
          status: {
            in: [
              TreatmentStatus.PENDING_FOLLOWUP,
              TreatmentStatus.OVERDUE,
            ],
          },

          ...(filters?.dentistName && {
            performedBy: {
              OR: [
                {
                  firstName: {
                    contains: filters.dentistName,
                    mode: 'insensitive',
                  },
                },
                {
                  lastName: {
                    contains: filters.dentistName,
                    mode: 'insensitive',
                  },
                },
              ],
    const cutoffDate = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const candidateProcedures = await prisma.patientProcedure.findMany({
      where: {
        status: {
          in: [TreatmentStatus.PENDING_FOLLOWUP, TreatmentStatus.OVERDUE],
        },
        ...(filters?.dentistName && {
          performedBy: {
            OR: [
              { firstName: { contains: filters.dentistName, mode: 'insensitive' } },
              { lastName: { contains: filters.dentistName, mode: 'insensitive' } },
            ],
          },
        }),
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
        reminders: {
          some: {
            status: {
              in: [ReminderStatus.SENT, ReminderStatus.DELIVERED, ReminderStatus.READ],
            },
          }),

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

          reminders: {
            some: {
              status: {
                in: notificationStatuses,
              },
              createdAt: {
                lte: cutoffDate,
              },
            },
          },
        },

        include: {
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

          patient: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              preferredChannel: true,
        },
      },
      include: {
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
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            preferredChannel: true,
          },
        },
        reminders: {
          where: {
            status: {
              in: [ReminderStatus.SENT, ReminderStatus.DELIVERED, ReminderStatus.READ],
            },
          },

          reminders: {
            where: {
              status: {
                in: notificationStatuses,
              },
            },
            orderBy: {
              createdAt: 'asc',
            },
          },
        },

        orderBy: {
          followUpDueDate: 'asc',
        },
      });

    const unresponsiveList: UnresponsivePatientItem[] = [];

    for (const item of candidateTreatments) {
      if (item.reminders.length === 0) {
    for (const item of candidateProcedures) {
      if (!item.reminders || item.reminders.length === 0) {
        continue;
      }

      const orderedReminders = [...item.reminders].sort(
        (a, b) =>
          (a.sentAt ?? a.createdAt).getTime() -
          (b.sentAt ?? b.createdAt).getTime()
      );

      const firstReminder = orderedReminders[0];
      const lastReminder =
        orderedReminders[orderedReminders.length - 1];

      const firstSentAt =
        firstReminder.sentAt ?? firstReminder.createdAt;

      const lastSentAt =
        lastReminder.sentAt ?? lastReminder.createdAt;

      if (firstSentAt > cutoffDate) {
        continue;
      }

      const daysSinceFirstNotification = Math.floor(
        (now.getTime() - firstSentAt.getTime()) /
          millisecondsPerDay
      );

      const daysOverdueControl = Math.floor(
        (now.getTime() - item.followUpDueDate.getTime()) /
          millisecondsPerDay
        (now.getTime() - item.followUpDueDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      const channelsAttempted = Array.from(
        new Set(item.reminders.map((r) => String(r.channel)))
      );

      const dentistName = item.performedBy
        ? `${item.performedBy.firstName} ${item.performedBy.lastName}`
        : null;

      let urgencyLevel: 'MODERATE' | 'HIGH' | 'CRITICAL' =
        'MODERATE';

      if (
        daysSinceFirstNotification >= thresholdDays + 7 ||
        daysOverdueControl >= 7
      ) {
        urgencyLevel = 'CRITICAL';
      } else if (
        daysSinceFirstNotification >= thresholdDays + 3 ||
        daysOverdueControl >= 2
      ) {
        urgencyLevel = 'HIGH';
      }

      unresponsiveList.push({
        patientProcedureId: item.id,
        procedureName: item.procedure.name,
        procedureCode: item.procedure.code ?? null,
        dentistName,
        procedureDate: item.procedureDate,
        followUpDueDate: item.followUpDueDate,
        treatmentStatus: item.status,

        patient: {
          ...item.patient,
          preferredChannel: String(item.patient.preferredChannel),
        },

        firstNotificationSentAt: firstSentAt,
        lastNotificationSentAt: lastSentAt,
        totalRemindersSent: item.reminders.length,
        channelsAttempted,
        daysSinceFirstNotification,
        daysOverdueControl,
        urgencyLevel,
      });
    }

    unresponsiveList.sort(
      (a, b) =>
        b.daysSinceFirstNotification -
        a.daysSinceFirstNotification
    );

    const summary = {
      thresholdDays,
      cutoffTimestamp: cutoffDate.toISOString(),
      evaluatedAt: now.toISOString(),
      totalUnresponsivePatients: unresponsiveList.length,

      byUrgency: {
        CRITICAL: unresponsiveList.filter(
          (item) => item.urgencyLevel === 'CRITICAL'
        ).length,

        HIGH: unresponsiveList.filter(
          (item) => item.urgencyLevel === 'HIGH'
        ).length,

        MODERATE: unresponsiveList.filter(
          (item) => item.urgencyLevel === 'MODERATE'
        ).length,
      },
    };

    return {
      summary,
      patients: unresponsiveList,
    };
  }
}
}
