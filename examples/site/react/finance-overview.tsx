import { ActivityFeed } from './activity-feed';
import { InvoiceTable } from './invoice-table';
import { RevenueChart } from './revenue-chart';
import { RevenueTotal } from './revenue-total';

/**
 * Every part makes its own request and has its own loading region, so a slow
 * one never holds back the rest, and each keeps its place while it waits.
 */
export function FinanceOverview() {
  return (
    <main className="overview">
      <h1>Overview</h1>
      <section className="card">
        <h2>Revenue</h2>
        <RevenueTotal month="2026-11" />
      </section>
      <section className="card wide">
        <h2>Revenue by month</h2>
        <RevenueChart year={2026} />
      </section>
      <section className="card">
        <h2>Activity</h2>
        <ActivityFeed />
      </section>
      <section className="card wide">
        <h2>Invoices</h2>
        <InvoiceTable />
      </section>
    </main>
  );
}
