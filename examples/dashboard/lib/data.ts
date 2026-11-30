// Sample data, served after a delay as if from an API, so each block shows
// its placeholder, then hands over. Replace `load` with your own fetching.

export interface Stat {
  label: string;
  value: string;
  mask: string;
  hint: string;
}

export const stats: readonly Stat[] = [
  {
    label: 'Revenue this month',
    value: '$48,120',
    mask: '$00,000',
    hint: '+12% from last month',
  },
  {
    label: 'Subscriptions',
    value: '+2,350',
    mask: '+0,000',
    hint: '+180 this week',
  },
  {
    label: 'Orders',
    value: '1,284',
    mask: '0,000',
    hint: '+4% from last week',
  },
  {
    label: 'Active now',
    value: '573',
    mask: '000',
    hint: '+21 in the last hour',
  },
];

/** Monthly revenue in thousands, oldest first. */
export const revenue: readonly number[] = [
  32, 41, 38, 52, 47, 61, 58, 72, 69, 84,
];

export const team = [
  {
    name: 'Ana Kovač',
    role: 'Design engineer',
    bio: 'Owns the component library and its motion.',
  },
  {
    name: 'Sam Okafor',
    role: 'Data lead',
    bio: 'Keeps the numbers on this page honest.',
  },
] as const;

export interface Invoice extends Record<string, string> {
  id: string;
  customer: string;
  status: string;
  due: string;
  amount: string;
}

export const invoices: readonly Invoice[] = [
  {
    id: 'INV-1042',
    customer: 'Northwind Traders',
    status: 'Paid',
    due: 'Nov 2',
    amount: '$4,200',
  },
  {
    id: 'INV-1043',
    customer: 'Blue Harbor',
    status: 'Open',
    due: 'Nov 14',
    amount: '$1,870',
  },
  {
    id: 'INV-1044',
    customer: 'Globex',
    status: 'Overdue',
    due: 'Oct 28',
    amount: '$9,640',
  },
  {
    id: 'INV-1045',
    customer: 'Initech',
    status: 'Paid',
    due: 'Nov 20',
    amount: '$3,115',
  },
];

export const question = 'How did revenue do this month?';
export const reply =
  'Revenue reached $48,120, up 12% on October, mostly from new subscriptions. Northwind Traders paid early; Globex is 33 days overdue.';

/** Resolves with `value` after `ms`, unless `signal` aborts first. */
export function load<T>(value: T, ms: number, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(value), ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}
