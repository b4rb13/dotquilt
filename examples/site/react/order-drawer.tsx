'use client';
import { LoadingRegion, SkeletonText } from '@dotquilt/react';
import { useEffect, useRef, useState } from 'react';

interface Order {
  id: string;
  customer: string;
  total: string;
}
interface Details {
  address: string;
  items: string[];
}

// Orders opened before. Reading from here shows them at once.
const loaded = new Map<string, Details>();

function OrderDrawer({ order, onClose }: { order: Order; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [details, setDetails] = useState(() => loaded.get(order.id));

  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => {
    if (loaded.has(order.id)) return;
    const request = new AbortController();
    fetch(`/api/orders/${order.id}`, { signal: request.signal })
      .then((response) => response.json())
      .then((answer: Details) => {
        loaded.set(order.id, answer);
        setDetails(answer);
      })
      .catch(() => {}); // Show your own error here.
    // Closing the drawer cancels its request.
    return () => request.abort();
  }, [order.id]);

  return (
    <dialog
      ref={dialog}
      className="drawer"
      aria-labelledby="order-title"
      onClose={onClose}
    >
      <form method="dialog">
        <button type="submit">Close</button>
      </form>
      {/* The list already knows these, so they don't wait. */}
      <h1 id="order-title">{order.customer}</h1>
      <p>{order.total}</p>
      <LoadingRegion
        aria-label="Order details"
        state={details ? 'ready' : 'pending'}
        delay={150}
        timing={{ duration: 500 }}
        placeholder={<SkeletonText lines={4} />}
      >
        {details && (
          <>
            <p>{details.address}</p>
            <ul>
              {details.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        )}
      </LoadingRegion>
    </dialog>
  );
}

export function Orders({ orders }: { orders: Order[] }) {
  const [open, setOpen] = useState<Order>();
  return (
    <>
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            <button type="button" onClick={() => setOpen(order)}>
              {order.customer}
            </button>
          </li>
        ))}
      </ul>
      {/* The key gives every order a drawer, and a first load, of its own. */}
      {open && (
        <OrderDrawer
          key={open.id}
          order={open}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}
