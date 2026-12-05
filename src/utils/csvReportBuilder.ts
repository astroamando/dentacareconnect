import { AnalyticsDashboardResponse } from '../types/analytics.types';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const raw = String(value);
  const needsQuotes = /[",\r\n]/.test(raw);
  const escaped = raw.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function formatCsvRow(cells: ReadonlyArray<string | number | boolean | null | undefined>): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildComplianceCsvReport(report: AnalyticsDashboardResponse): string {
  const lines: string[] = [];

  lines.push(formatCsvRow(['DentaCare Connect - Administrative Analytics & Compliance Report']));
  lines.push(formatCsvRow(['Generated At', report.generatedAt]));
  lines.push(
    formatCsvRow([
      'Reporting Period',
      report.dateRange.isAllTime
        ? `All Time (up to ${report.dateRange.endDate})`
        : `${report.dateRange.startDate} to ${report.dateRange.endDate}`,
    ])
  );
  lines.push('');

  // Section 1: Summary KPIs
  lines.push(formatCsvRow(['SECTION 1: EXECUTIVE SUMMARY KPIS']));
  lines.push(formatCsvRow(['Metric', 'Value']));
  lines.push(formatCsvRow(['Total Follow-up Procedures Tracked', report.summary.totalTrackedProcedures]));
  lines.push(formatCsvRow(['Completed / Attended Follow-ups', report.summary.completedFollowUps]));
  lines.push(formatCsvRow(['Scheduled Follow-ups', report.summary.scheduledFollowUps]));
  lines.push(formatCsvRow(['Pending Follow-ups', report.summary.pendingFollowUps]));
  lines.push(formatCsvRow(['Overdue Follow-ups', report.summary.overdueFollowUps]));
  lines.push(formatCsvRow(['Total Drop-offs', report.summary.dropOffCount]));
  lines.push(formatCsvRow(['Overall Compliance Rate (%)', `${report.summary.complianceRate}%`]));
  lines.push(formatCsvRow(['Drop-off Rate (%)', `${report.summary.dropOffRate}%`]));
  lines.push(
    formatCsvRow([
      'Drop-off Reduction vs. Prior Period (%)',
      report.summary.dropOffReductionPercent !== null
        ? `${report.summary.dropOffReductionPercent}% (${report.summary.dropOffTrend})`
        : 'N/A (No Prior Period Baseline)',
    ])
  );
  lines.push(
    formatCsvRow([
      'Automated Notifications Sent / Total',
      `${report.summary.sentNotifications} / ${report.summary.totalNotifications}`,
    ])
  );
  lines.push(
    formatCsvRow(['Notification Delivery Success Rate (%)', `${report.summary.notificationSuccessRate}%`])
  );
  lines.push(
    formatCsvRow([
      'Escalated Manual Outreach Cases (Resolved / Total)',
      `${report.summary.resolvedEscalations} / ${report.summary.escalatedCases}`,
    ])
  );
  lines.push(
    formatCsvRow(['Manual Outreach Resolution Rate (%)', `${report.summary.manualOutreachResolutionRate}%`])
  );
  lines.push('');

  // Section 2: Monthly Compliance Series
  lines.push(formatCsvRow(['SECTION 2: MONTHLY ATTENDANCE & DROP-OFF SERIES']));
  lines.push(
    formatCsvRow(['Month', 'Label', 'Tracked', 'Attended', 'Overdue', 'Drop-offs', 'Compliance Rate (%)'])
  );
  for (const point of report.monthlySeries) {
    lines.push(
      formatCsvRow([
        point.month,
        point.label,
        point.scheduled,
        point.attended,
        point.overdue,
        point.dropOff,
        `${point.complianceRate}%`,
      ])
    );
  }
  lines.push('');

  // Section 3: Channel & Manual Outreach Breakdown
  lines.push(formatCsvRow(['SECTION 3: CHANNEL & MANUAL OUTREACH PERFORMANCE']));
  lines.push(
    formatCsvRow([
      'Channel',
      'Total Dispatched',
      'Successful / Resolved',
      'Failed / Unresolved',
      'Delivery Rate (%)',
      'Converted Follow-ups',
      'Conversion Rate (%)',
    ])
  );
  for (const item of report.channelBreakdown) {
    lines.push(
      formatCsvRow([
        item.label,
        item.totalDispatched,
        item.successfulCount,
        item.failedCount,
        `${item.deliveryRate}%`,
        item.convertedCount,
        `${item.conversionRate}%`,
      ])
    );
  }
  lines.push('');

  // Section 4: Detailed Patient Follow-up & Outreach Audit Rows
  lines.push(formatCsvRow(['SECTION 4: PATIENT FOLLOW-UP & OUTREACH AUDIT LOG']));
  lines.push(
    formatCsvRow([
      'Record ID',
      'Patient Name',
      'Email',
      'Phone',
      'Procedure',
      'Category',
      'Provider',
      'Procedure Date',
      'Follow-up Due Date',
      'Treatment Status',
      'Appointment Status',
      'Compliance Outcome',
      'Preferred Channel',
      'Reminders Sent',
      'Last Reminder Status',
      'Escalated',
      'Outreach Resolution',
      'Escalation Notes',
    ])
  );

  for (const row of report.auditRows) {
    lines.push(
      formatCsvRow([
        row.procedureRecordId,
        row.patientName,
        row.patientEmail,
        row.patientPhone,
        row.procedureName,
        row.procedureCategory,
        row.dentistName,
        row.procedureDate,
        row.followUpDueDate,
        row.treatmentStatus,
        row.appointmentStatus,
        row.complianceOutcome,
        row.preferredChannel,
        row.remindersCount,
        row.lastReminderStatus,
        row.isEscalated ? 'Yes' : 'No',
        row.outreachResolution,
        row.escalationNotes ?? '',
      ])
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
