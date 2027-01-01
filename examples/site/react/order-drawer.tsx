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
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => dialog.current?.showModal(), []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt asks again.
  useEffect(() => {
    if (loaded.has(order.id)) return;
    setFailed(false);
    const request = new AbortController();
    fetch(`/api/orders/${order.id}`, { signal: request.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed: ${response.status}`);
        return response.json();
      })
      .then((answer: Details) => {
        loaded.set(order.id, answer);
        setDetails(answer);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    // Closing the drawer cancels its request.
    return () => request.abort();
  }, [order.id, attempt]);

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
        state={details || failed ? 'ready' : 'pending'}
        delay={150}
        // An error is there at once, without the handoff.
        timing={{ duration: failed ? 0 : 500 }}
        placeholder={<SkeletonText lines={4} />}
      >
        {failed && (
          <p role="alert">
            We couldn’t load this order.{' '}
            <button type="button" onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          </p>
        )}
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
