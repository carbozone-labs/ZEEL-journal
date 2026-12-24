import { requirePagePermission } from "@backend/auth/rbac";
import { computeJournalAnalytics } from "@backend/integrations/analytics";
import { AnalyticsClient } from "@frontend/components/admin/AnalyticsClient";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requirePagePermission("ANALYTICS_VIEW");
  const initial = await computeJournalAnalytics("30d");

  return <AnalyticsClient initial={initial} />;
}
