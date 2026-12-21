/** A top-level value of a document, or its absence. */
export type SliceValue =
  | { readonly present: true; readonly value: unknown }
  | { readonly present: false }

/** One top-level key of a document, with its value before and after a change. */
export interface SliceChange {
  readonly key: string
  readonly before: SliceValue
  readonly after: SliceValue
}

/** What a change did to a document, as data: one entry for each top-level key with another value. */
export type DocumentPatch = readonly SliceChange[]

/** The keys whose values differ by identity between two documents. */
export function patchBetween(before: object, after: object): DocumentPatch {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  return [...keys].flatMap((key) => sliceChanges(key, sliceOf(before, key), sliceOf(after, key)))
}

/** Puts the values before the change into the document. */
export function restoreBefore(root: object, patch: DocumentPatch): void {
  for (const { key, before } of patch) putSlice(root, key, before)
}

/** Puts the values after the change into the document. */
export function restoreAfter(root: object, patch: DocumentPatch): void {
  for (const { key, after } of patch) putSlice(root, key, after)
}

function putSlice(root: object, key: string, slice: SliceValue): void {
  if (slice.present) Reflect.set(root, key, slice.value)
  else Reflect.deleteProperty(root, key)
}

/** Two changes in a row as one: from the value before the older to the value after the newer. */
export function mergedPatch(older: DocumentPatch, newer: DocumentPatch): DocumentPatch {
  const changes = new Map(older.map((change) => [change.key, change]))
  for (const change of newer) {
    const before = changes.get(change.key)?.before ?? change.before
    changes.set(change.key, { ...change, before })
  }
  return [...changes.values()]
}

export function sliceOf(root: object, key: string): SliceValue {
  return key in root ? { present: true, value: Reflect.get(root, key) } : { present: false }
}

/** The change of one key, or none when the key holds the identical value after it. */
export function sliceChanges(key: string, before: SliceValue, after: SliceValue): SliceChange[] {
  return holdTheSame(before, after) ? [] : [{ key, before, after }]
}

function holdTheSame(one: SliceValue, other: SliceValue): boolean {
  return one.present && other.present
    ? Object.is(one.value, other.value)
    : one.present === other.present
}
