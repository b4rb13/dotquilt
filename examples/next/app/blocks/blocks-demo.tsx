'use client';
// The shadcn registry blocks (registry/dotquilt), as an app would use them:
// pending until the data arrives, then handing over. tests/next checks them.
import { useState } from 'react';
import { ChartCard } from '@/registry/dotquilt/chart-card';
import { ChatReply } from '@/registry/dotquilt/chat-reply';
import { DataTable } from '@/registry/dotquilt/data-table';
import { MemberCard } from '@/registry/dotquilt/member-card';
import { StatCard } from '@/registry/dotquilt/stat-card';

const invoices = [
  { id: 'inv-1', customer: 'Northwind', amount: '$4,200', due: 'Nov 2' },
  { id: 'inv-2', customer: 'Acme Labs', amount: '$1,870', due: 'Nov 14' },
  { id: 'inv-3', customer: 'Globex', amount: '$9,640', due: 'Oct 28' },
];

export function BlocksDemo() {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setLoaded((value) => !value)}>
        {loaded ? 'Reset' : 'Load'}
      </button>
      <StatCard
        label="Revenue this month"
        value={loaded ? '$48,120' : undefined}
        hint="+12% from last month"
      />
      <ChartCard
        title="Revenue"
        description="Last eight months"
        values={loaded ? [32, 41, 38, 52, 47, 61, 58, 72] : undefined}
      />
      <MemberCard
        member={
          loaded
            ? { name: 'Ana Kovač', role: 'Design engineer', bio: 'Loves type.' }
            : undefined
        }
      />
      <DataTable
        label="Invoices"
        rowKey="id"
        columns={[
          { key: 'customer', header: 'Customer', kind: 'text', width: 2 },
          { key: 'amount', header: 'Amount', kind: 'number' },
          { key: 'due', header: 'Due', kind: 'date' },
        ]}
        rows={loaded ? invoices : undefined}
      />
      <ChatReply reply={loaded ? 'Your report is ready.' : undefined} />
    </>
  );
}
