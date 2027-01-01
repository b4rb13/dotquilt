/**
 * Attributes the elements give themselves: what they are to a screen reader
 * and what their styles and their region look for. Code that edits the page
 * to match HTML from a server (Turbo's morph, LiveView, Livewire, htmx's
 * morph) removes them, because that HTML doesn't have them. So an element
 * remembers its own, and puts one back when somebody else removes it.
 */
export const ownAttributes: readonly string[] = [
  'role',
  'aria-hidden',
  'data-dotquilt-surface',
  'data-moving',
  'data-custom',
];

const owned = new WeakMap<Element, Record<string, string | undefined>>();

/**
 * Gives `host` an attribute of its own, unless the page set one, or takes it
 * away with `undefined`.
 */
export function setOwn(
  host: Element,
  name: string,
  value: string | undefined,
): void {
  const attributes = owned.get(host) ?? {};
  owned.set(host, attributes);
  attributes[name] = value;
  const current = host.getAttribute(name);
  if (value === undefined) host.removeAttribute(name);
  // React writes `aria-hidden` as an empty string, which says nothing.
  else if (current === null || (current === '' && value))
    host.setAttribute(name, value);
}

/** Puts back an attribute of the host's own that was removed from outside. */
export function restoreOwn(host: Element, name: string): void {
  setOwn(host, name, owned.get(host)?.[name]);
}
