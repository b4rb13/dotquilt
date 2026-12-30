/** `pointerResponse` → `pointer-response`. */
export const attributeOf = (field: string) =>
  field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Problems already in this page's console, so a list of fifty says it once. */
const told = new Set<string>();

/**
 * Says a mistake in the console, with the value, the element and where to
 * read about it: an event nobody listens to helps nobody, and one from an
 * element that isn't in the page yet reaches no listener. Limits and
 * fallbacks are not mistakes, and only dispatch the event. `note` says more
 * than the field's name.
 */
export function warn(
  host: Element,
  code: string,
  field: string,
  note = field,
): void {
  if (/limit|fallback/.test(code)) return;
  // The parser may still be adding a region's placeholder.
  if (host.ownerDocument.readyState === 'loading') return;
  const value = host.getAttribute(attributeOf(field));
  const what = `${code}: ${note}${value === null ? '' : `="${value}"`}`;
  const key = `${host.localName} ${what}`;
  if (told.has(key)) return;
  told.add(key);
  console.warn(
    `Dotquilt ${what}. https://dotquilt.dev/docs/guides/troubleshooting/#${code}`,
    host,
  );
}
