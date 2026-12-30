import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

/** Whether the visitor asked for less motion. */
export const calm = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True from the moment `ref` first comes into view. */
export function useSeen(ref: RefObject<HTMLElement | null>, margin = '0px') {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setSeen(true);
        observer.disconnect();
      },
      { rootMargin: margin },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, margin]);
  return seen;
}

/** One card's load: `cycle` names the request, `ready` says it answered. */
export interface Load {
  cycle: number;
  ready: boolean;
}

/**
 * Requests that answer after `delays` ms, once `go` is true. The page arrives
 * waiting; a visitor who prefers less motion gets the content at once, and
 * `reload` always plays, in view or not. `hold` keeps every request waiting,
 * and once it lets go they answer after `again` ms.
 */
export function useLoads(
  delays: readonly number[],
  {
    hold = false,
    go = true,
    again = delays,
  }: { hold?: boolean; go?: boolean; again?: readonly number[] } = {},
) {
  const [state, set] = useState({ cycle: 0, ready: delays.map(() => false) });
  const latest = useRef({ delays, again });
  useEffect(() => {
    latest.current = { delays, again };
  });
  const reload = useCallback(
    () =>
      set((now) => ({
        cycle: now.cycle + 1,
        ready: now.ready.map(() => false),
      })),
    [],
  );
  useEffect(() => {
    if (calm()) set((now) => ({ ...now, ready: now.ready.map(() => true) }));
  }, []);
  useEffect(() => {
    if (hold)
      set((now) =>
        now.ready.some(Boolean)
          ? { cycle: now.cycle + 1, ready: now.ready.map(() => false) }
          : now,
      );
  }, [hold]);
  const { cycle } = state;
  useEffect(() => {
    if (hold || !(go || cycle)) return;
    const timers = latest.current[cycle ? 'again' : 'delays'].map((ms, i) =>
      setTimeout(
        () =>
          set((now) =>
            now.cycle === cycle
              ? { cycle, ready: now.ready.map((r, j) => r || i === j) }
              : now,
          ),
        ms,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [cycle, hold, go]);
  const at = (i: number): Load => ({ cycle, ready: state.ready[i] ?? true });
  return { ...state, reload, at };
}
export type Loads = ReturnType<typeof useLoads>;
