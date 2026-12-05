import type { Metadata } from "next";
import AnalyticsDashboardClient from "@/components/analytics/AnalyticsDashboardClient";

export const metadata: Metadata = {
  title: "Admin Analytics & Compliance | DentaCare Connect",
  description:
    "Track dental follow-up compliance rates, drop-off reduction trends, notification channel performance, and export clinic audit reports.",
};

export default function AdminAnalyticsPage() {
  return <AnalyticsDashboardClient />;
}
