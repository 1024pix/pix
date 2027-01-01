/**
 * Text read by assistive technologies as the description of an element (aria-describedby)
 */
export function getDescription(element) {
  const ids = element.getAttribute('aria-describedby')?.split(' ') ?? [];
  return ids.map((id) => document.getElementById(id)?.textContent.trim()).join(' ');
}
