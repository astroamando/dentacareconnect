import PDFDocument from 'pdfkit';
import { AnalyticsDashboardResponse } from '../types/analytics.types';
import {
  drawPdfHeaderBanner,
  drawPdfPageFooters,
  drawPdfSectionHeading,
  drawPdfTable,
  truncatePdfText,
} from './pdfPrimitives';

export function buildCompliancePdfReport(report: AnalyticsDashboardResponse): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      bufferPages: true,
      info: {
        Title: 'DentaCare Connect Compliance Audit Report',
        Author: 'DentaCare Connect Analytics Engine',
        Subject: 'Follow-up Compliance, Drop-off Metrics, and Staff Outreach Audit',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    drawPdfHeaderBanner(doc, report);

    // Section 1: KPI Summary Table
    drawPdfSectionHeading(doc, '1. Executive Compliance Summary');
    const reductionLabel =
      report.summary.dropOffReductionPercent !== null
        ? `${report.summary.dropOffReductionPercent > 0 ? '+' : ''}${report.summary.dropOffReductionPercent}% (${report.summary.dropOffTrend})`
        : 'No prior baseline';

    drawPdfTable(
      doc,
      [
        { label: 'Compliance Metric', width: 280 },
        { label: 'Value', width: 115, align: 'right' },
        { label: 'Clinical Context', width: 120, align: 'right' },
      ],
      [
        [
          'Total Follow-up Procedures Tracked',
          String(report.summary.totalTrackedProcedures),
          `${report.summary.scheduledFollowUps} scheduled`,
        ],
        [
          'Completed / Attended Follow-ups',
          String(report.summary.completedFollowUps),
          `${report.summary.complianceRate}% compliance`,
        ],
        [
          'Overdue & Drop-off Procedures',
          `${report.summary.dropOffCount} (${report.summary.dropOffRate}%)`,
          `Trend: ${reductionLabel}`,
        ],
        [
          'Automated Notification Delivery Success',
          `${report.summary.notificationSuccessRate}%`,
          `${report.summary.sentNotifications}/${report.summary.totalNotifications} sent`,
        ],
        [
          'Manual Outreach Escalation Resolution',
          `${report.summary.manualOutreachResolutionRate}%`,
          `${report.summary.resolvedEscalations}/${report.summary.escalatedCases} resolved`,
        ],
      ],
      'No KPI data available for this period.'
    );

    // Section 2: Monthly Compliance Breakdown
    drawPdfSectionHeading(doc, '2. Monthly Attendance & Drop-off Breakdown');
    drawPdfTable(
      doc,
      [
        { label: 'Month', width: 115 },
        { label: 'Tracked', width: 75, align: 'right' },
        { label: 'Attended', width: 80, align: 'right' },
        { label: 'Overdue', width: 80, align: 'right' },
        { label: 'Drop-offs', width: 80, align: 'right' },
        { label: 'Compliance %', width: 85, align: 'right' },
      ],
      report.monthlySeries.map((item) => [
        item.label,
        String(item.scheduled),
        String(item.attended),
        String(item.overdue),
        String(item.dropOff),
        `${item.complianceRate}%`,
      ]),
      'No monthly compliance activity recorded for the selected period.'
    );

    // Section 3: Channel & Manual Outreach Performance
    drawPdfSectionHeading(doc, '3. Notification Channel & Manual Outreach Performance');
    drawPdfTable(
      doc,
      [
        { label: 'Channel', width: 145 },
        { label: 'Dispatched', width: 70, align: 'right' },
        { label: 'Delivered', width: 75, align: 'right' },
        { label: 'Failed', width: 65, align: 'right' },
        { label: 'Success %', width: 80, align: 'right' },
        { label: 'Conversion %', width: 80, align: 'right' },
      ],
      report.channelBreakdown.map((ch) => [
        ch.label,
        String(ch.totalDispatched),
        String(ch.successfulCount),
        String(ch.failedCount),
        `${ch.deliveryRate}%`,
        `${ch.conversionRate}%`,
      ]),
      'No notification dispatch activity found for this period.'
    );

    // Section 4: Staff Outreach & Patient Compliance Audit Table
    drawPdfSectionHeading(doc, '4. Patient Follow-up & Staff Outreach Audit Log');
    drawPdfTable(
      doc,
      [
        { label: 'Patient', width: 105 },
        { label: 'Procedure', width: 120 },
        { label: 'Due Date', width: 65 },
        { label: 'Outcome', width: 70 },
        { label: 'Channel', width: 65 },
        { label: 'Outreach Status', width: 90 },
      ],
      report.auditRows.map((row) => [
        truncatePdfText(row.patientName, 20),
        truncatePdfText(row.procedureName, 23),
        row.followUpDueDate,
        row.complianceOutcome,
        row.preferredChannel,
        row.outreachResolution.replace(/_/g, ' '),
      ]),
      'No patient procedure records matched the selected reporting period.'
    );

    drawPdfPageFooters(doc);
    doc.end();
  });
}
