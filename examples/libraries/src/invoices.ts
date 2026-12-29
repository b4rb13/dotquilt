export interface Invoice {
  customer: string;
  amount: string;
  status: string;
  due: string;
}
export const invoices: Invoice[] = [
  { customer: 'Globex', amount: '$1,250.00', status: 'Paid', due: '3 Jun' },
  { customer: 'Initech', amount: '$830.50', status: 'Due', due: '9 Jun' },
  { customer: 'Umbrella', amount: '$2,410.00', status: 'Paid', due: '12 Jun' },
  { customer: 'Hooli', amount: '$95.00', status: 'Late', due: '1 Jun' },
];
