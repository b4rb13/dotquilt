import type { Dot } from '../animations.js';

/**
 * How a loader's marks answer the pointer (design/SPEC.md). A loader only
 * says which response it wants and when; the rest, listeners included, is in
 * pointer-effects.ts, which loads the first time a loader asks for one.
 */
export type PointerResponse =
  | 'none'
  | 'lift'
  | 'grow'
  | 'part'
  | 'gather'
  | 'ripple'
  | 'trail';

export const isPointerResponse = (value: unknown): value is PointerResponse =>
  ['none', 'lift', 'grow', 'part', 'gather', 'ripple', 'trail'].includes(
    value as string,
  );
/** A host's response: its attribute, or its preset's, or `none`. */
export function pointerResponseOf(
  host: Element,
  preset: PointerResponse | undefined,
): PointerResponse {
  const value = host.getAttribute('pointer-response') ?? preset;
  return isPointerResponse(value) ? value : 'none';
}

/** What a loader asks for. */
export interface PointerRequest {
  readonly name: PointerResponse;
  /** The element whose pointer it follows: its region, or itself. */
  readonly target: HTMLElement;
  /** Whether a painter draws its marks, rather than its stylesheet. */
  readonly painted: boolean;
  /** Renders the loader, which paints its marks again. */
  render(): void;
}
/** A loader's connection to the pointer. */
export interface PointerField extends Omit<PointerRequest, 'render'> {
  /** Where the pointer is, in the loader's own pixels, while it is near. */
  readonly at: { readonly x: number; readonly y: number } | undefined;
  /** A mark as the response moves it, and how brightly it is lit. */
  respond(dot: Dot): { readonly dot: Dot; readonly light: number };
  /**
   * Sends a painter's marks through the response. The lit copies go last and
   * only as many as fit, so they never push out a mark of the drawing.
   */
  through(limit: number, write: (dot: Dot) => void): DotWriter;
  /** The marks may have changed: measure them again. */
  remeasure(): void;
  dispose(): void;
}
export interface DotWriter {
  dot(value: Dot): void;
  end(): void;
}

/** Where a host keeps its connection, for whatever paints its marks. */
const pointer: unique symbol = Symbol.for('dotquilt.pointer.v2');
export const pointerField = (host: object): PointerField | undefined =>
  Reflect.get(host, pointer) as PointerField | undefined;

let effects: typeof import('./pointer-effects.js') | undefined;
let waiting: Set<() => void> | undefined;
/** The pointer's last move while the effects load. */
let latest: PointerEvent | undefined;

/** Answers the pointer as asked, or without a request stops at once. */
export function answerPointer(
  host: HTMLElement,
  request?: PointerRequest | false,
): void {
  const field = pointerField(host);
  if (
    field &&
    request &&
    field.name === request.name &&
    field.target === request.target &&
    field.painted === request.painted
  ) {
    field.remeasure();
    return;
  }
  if (field) {
    Reflect.deleteProperty(host, pointer);
    field.dispose();
  }
  if (!request || request.name === 'none') return;
  if (effects) {
    Reflect.set(host, pointer, effects.connectPointer(host, request, latest));
    return;
  }
  if (!waiting) {
    waiting = new Set();
    // The pointer may stop over a loader before there is anything to answer
    // it. No event says where it rests, so its last move is kept until then.
    const doc = host.ownerDocument;
    const heard = (event: PointerEvent) => {
      latest = event;
    };
    doc.addEventListener('pointermove', heard);
    const done = () => {
      doc.removeEventListener('pointermove', heard);
      latest = undefined;
    };
    import('./pointer-effects.js').then((module) => {
      effects = module;
      for (const render of waiting ?? []) render();
      waiting?.clear();
      // The loaders render in a microtask; they connect before this.
      setTimeout(done);
      // A failed load leaves the marks still.
    }, done);
  }
  waiting.add(request.render);
}
