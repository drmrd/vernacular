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
