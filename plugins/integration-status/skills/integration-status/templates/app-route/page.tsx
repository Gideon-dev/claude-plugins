import type { Metadata } from 'next';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { getAppReport } from '__SCOPE__/integration-status/report';
import { IntegrationStatusPage } from '__SCOPE__/ui/components/integration-status-page';

export const metadata: Metadata = {
  title: 'Integration status',
  robots: { index: false, follow: false },
};

/**
 * What this app has wired to the backend and every ask blocking the rest
 * (data: packages/integration-status). A 404 unless INTEGRATION_STATUS_PAGE
 * is "on", read per request so a container needs a restart, not a rebuild.
 */
export default async function IntegrationStatusRoute() {
  await connection();
  if (process.env.INTEGRATION_STATUS_PAGE !== 'on') notFound();
  return <IntegrationStatusPage report={getAppReport('__APP_ID__')} />;
}
