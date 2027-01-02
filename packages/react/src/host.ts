import { wrapperFailure } from 'dotquilt/wrapper';
import {
  type ForwardedRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { LoaderEvents } from './types.js';

const names = {
  'dotquilt-handoff-start': 'onHandoffStart',
  'dotquilt-handoff-end': 'onHandoffEnd',
  'dotquilt-handoff-cancel': 'onHandoffCancel',
  'dotquilt-error': 'onLoaderError',
} as const;
type Host = HTMLElement & { update(patch: object): void };
interface Bridge<E extends Host> {
  node: E;
  events: LoaderEvents;
  generation: number;
  listen(event: Event): void;
}
/** For a store that only says whether this render came from the server. */
const never = () => () => {};
const yes = () => true;
const no = () => false;
/**
 * `delay` holds back a placeholder the browser adds, not one already on the
 * page from the server. The element tells them apart by being defined first.
 */
export function useRegisterFirst(register: () => void): void {
  const served = useSyncExternalStore(never, no, yes);
  if (!served)
    try {
      register();
    } catch {
      /* useHost reports it once the content is on the page. */
    }
}
/** Commit-only property delivery. React owns its children; core owns presentation. */
export function useHost<E extends Host>(
  ref: ForwardedRef<E>,
  register: () => void,
  patch: object,
  events: LoaderEvents,
) {
  const node = useRef<E | null>(null);
  const bridge = useRef<Bridge<E> | undefined>(undefined);
  useLayoutEffect(() => {
    const host = node.current;
    if (!host) return;
    let current = bridge.current;
    if (!current || current.node !== host) {
      const value: Bridge<E> = {
        node: host,
        events,
        generation: 0,
        listen(event) {
          if (event.target !== host) return;
          const name = names[event.type as keyof typeof names];
          const callback = value.events[name] as
            | ((event: Event) => void)
            | undefined;
          callback?.(event);
        },
      };
      current = bridge.current = value;
      for (const name of Object.keys(names))
        host.addEventListener(name, value.listen);
    }
    current.events = events;
    const generation = ++current.generation;
    try {
      if (!host.ownerDocument.defaultView?.customElements.get(host.localName))
        for (const [key, value] of Object.entries(patch))
          Reflect.set(host, key, value);
      register();
      host.update(patch);
    } catch (error) {
      wrapperFailure(host, error);
    }
    // Native disconnection emits cancellation synchronously during DOM removal.
    // Strict Mode setup invalidates this deferred detach without duplicating listeners.
    return () =>
      queueMicrotask(() => {
        if (current.generation !== generation) return;
        for (const name of Object.keys(names))
          host.removeEventListener(name, current.listen);
        if (bridge.current === current) bridge.current = undefined;
      });
  });
  useImperativeHandle(ref, () => node.current as E, []);
  return node;
}
