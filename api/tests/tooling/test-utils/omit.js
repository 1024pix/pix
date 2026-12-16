/**
 * Returns a copy of the object's own properties, without the given keys.
 * Handy to ignore generated values (id, createdAt...) in assertions.
 */
export function omit(object, ...keys) {
  return Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));
}
