import { ChartLoader, TableLoader, TextLoader } from '@dotquilt/react';
import { useRef } from 'react';
import { Line, LineChart, XAxis, YAxis } from 'recharts';
import type { Invoice } from './invoices';
import type { Month } from './months';
import { Panel, type Result, stateOf } from './panel';
import { lineTarget } from './svg-target';

export function Dashboard({
  total,
  months,
  invoices,
}: {
  total: Result<string>;
  months: Result<Month[]>;
  invoices: Result<Invoice[]>;
}) {
  const chart = useRef<HTMLDivElement>(null);
  return (
    <>
      <section>
        <h2>Revenue this month</h2>
        <TextLoader
          className="kpi"
          aria-label="Revenue this month"
          mask="$00,000"
          state={stateOf(total)}
          delay={150}
          minDisplay={500}
        >
          {total.data ?? (total.failed ? 'Unavailable' : '')}
        </TextLoader>
      </section>

      <Panel
        label="Revenue by month"
        result={months}
        empty="No revenue yet."
        placeholder={
          <ChartLoader
            targetProvider={lineTarget(
              () => chart.current,
              '.recharts-line-curve',
            )}
            style={{ height: 240 }}
          />
        }
      >
        {(data) => (
          <div ref={chart} style={{ height: 240 }}>
            <LineChart
              responsive
              data={data}
              style={{ width: '100%', height: '100%' }}
            >
              <XAxis dataKey="month" />
              <YAxis />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#0f766e"
                isAnimationActive={false}
              />
            </LineChart>
          </div>
        )}
      </Panel>

      <Panel
        label="Invoices"
        result={invoices}
        empty="No invoices yet."
        placeholder={
          <TableLoader
            rows={5}
            rowHeight={40}
            columns={[{ kind: 'text' }, { kind: 'number' }, { kind: 'badge' }]}
          />
        }
      >
        {(data) => (
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((invoice) => (
                <tr key={invoice.customer}>
                  <td>{invoice.customer}</td>
                  <td>{invoice.amount}</td>
                  <td>{invoice.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
