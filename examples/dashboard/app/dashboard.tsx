'use client';
import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  type Invoice,
  invoices,
  load,
  question,
  reply,
  revenue,
  type Stat,
  stats,
  team,
} from '@/lib/data';
import { ChartCard } from '@/registry/dotquilt/chart-card';
import { ChatReply } from '@/registry/dotquilt/chat-reply';
import { DataTable } from '@/registry/dotquilt/data-table';
import { type Member, MemberCard } from '@/registry/dotquilt/member-card';
import { StatCard } from '@/registry/dotquilt/stat-card';

interface Data {
  stats: (string | undefined)[];
  revenue?: readonly number[];
  team: (Member | undefined)[];
  invoices?: readonly Invoice[];
  reply?: string;
}

const empty: Data = { stats: [], team: [] };

const button =
  'inline-flex h-8 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none';

export function Dashboard() {
  // Each load is a cycle: Reload starts a new one, and a stale answer from
  // an older cycle can't settle a newer one.
  const [cycle, setCycle] = useState(1);
  const [data, setData] = useState<Data>(empty);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Reload changes `cycle` to load everything again
  useEffect(() => {
    const request = new AbortController();
    const settle = <T,>(value: T, ms: number, apply: (value: T) => void) => {
      load(value, ms, request.signal).then(apply, () => {});
    };
    setData(empty);
    stats.forEach((stat: Stat, i) => {
      settle(stat.value, 700 + i * 220, (value) =>
        setData((d) => ({
          ...d,
          stats: Object.assign([...d.stats], { [i]: value }),
        })),
      );
    });
    settle(revenue, 1600, (values) =>
      setData((d) => ({ ...d, revenue: values })),
    );
    team.forEach((member, i) => {
      settle(member, 1200 + i * 250, (value) =>
        setData((d) => ({
          ...d,
          team: Object.assign([...d.team], { [i]: value }),
        })),
      );
    });
    settle(invoices, 2000, (rows) =>
      setData((d) => ({ ...d, invoices: rows })),
    );
    settle(reply, 2800, (text) => setData((d) => ({ ...d, reply: text })));
    return () => request.abort();
  }, [cycle]);

  const toggleTheme = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    setDark(next);
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Built from Dotquilt&rsquo;s shadcn blocks:{' '}
            <code className="font-mono text-xs">
              npx shadcn add @dotquilt/stat-card
            </code>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={button}
            onClick={() => setCycle((n) => n + 1)}
          >
            Reload
          </button>
          <button type="button" className={button} onClick={toggleTheme}>
            {dark ? 'Light theme' : 'Dark theme'}
          </button>
        </div>
      </header>

      <section
        aria-label="Key figures"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {stats.map((stat, i) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={data.stats[i]}
            mask={stat.mask}
            hint={stat.hint}
            cycle={String(cycle)}
          />
        ))}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard
            title="Revenue"
            description="Last ten months, in thousands"
            values={data.revenue}
            height={220}
            cycle={String(cycle)}
          />
        </div>
        <section aria-label="Team" className="grid content-start gap-4">
          {team.map((member, i) => (
            <MemberCard
              key={member.name}
              member={data.team[i]}
              cycle={String(cycle)}
            />
          ))}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent invoices</CardTitle>
            <CardDescription>Due this month</CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              label="Invoices"
              rowKey="id"
              columns={[
                { key: 'customer', header: 'Customer', kind: 'text', width: 2 },
                { key: 'status', header: 'Status', kind: 'badge' },
                { key: 'due', header: 'Due', kind: 'date' },
                { key: 'amount', header: 'Amount', kind: 'number' },
              ]}
              rows={data.invoices}
              cycle={String(cycle)}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Assistant</CardTitle>
            <CardDescription>Ask about this page</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <p className="ml-auto w-fit max-w-prose rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
              {question}
            </p>
            <ChatReply reply={data.reply} cycle={String(cycle)} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
