import '../../../site/drawer.css';
import { Orders } from './orders';

// The drawer guide's React example; tests/next answers its requests.
export default function OrdersPage() {
  return (
    <Orders
      orders={[
        { id: '1042', customer: 'Nordwind', total: '$1,280.00' },
        { id: '1043', customer: 'Globex', total: '$640.00' },
      ]}
    />
  );
}
