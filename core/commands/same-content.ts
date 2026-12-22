/**
 * Whether two values of a document hold the same content at every depth, lists and records alike.
 * A value that is neither a plain record nor a list, such as a date or a map, is the same only when
 * it is the same object, so the comparison never reports equal content that it cannot read.
 */
export function sameContentAtEveryDepth(one: unknown, other: unknown): boolean {
  if (Object.is(one, other)) return true
  if (!isObject(one) || !isObject(other)) return false
  const kind = readableKind(one)
  if (kind === 'opaque' || kind !== readableKind(other)) return false
  return sameFields(one, other, sameContentAtEveryDepth)
}

/** Whether two records have the same keys and, by `isSame`, the same value under each key. */
export function sameFields(
  one: object,
  other: object,
  isSame: (one: unknown, other: unknown) => boolean,
): boolean {
  const keys = Object.keys(one)
  return (
    keys.length === Object.keys(other).length &&
    keys.every(
      (key) => Object.hasOwn(other, key) && isSame(Reflect.get(one, key), Reflect.get(other, key)),
    )
  )
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}

/** A list, a plain record (with the prototype of `{}` or none), or a value it cannot read. */
function readableKind(value: object): 'list' | 'record' | 'opaque' {
  if (Array.isArray(value)) return 'list'
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null ? 'record' : 'opaque'
}
