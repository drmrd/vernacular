import { isRecord } from './is-record'

/**
 * Every text value under a key `contentHash`, at any depth of the value. An object that the value
 * holds more than once, itself included, is visited once.
 */
export function contentHashesIn(value: unknown): ReadonlySet<string> {
  const hashes = new Set<string>()
  // The loop also visits each member that it adds to the set on the way.
  const reached = new Set<unknown>([value])
  for (const item of reached) {
    if (isRecord(item)) {
      Object.values(item).forEach((member) => reached.add(member))
      if (typeof item.contentHash === 'string') {
        hashes.add(item.contentHash)
      }
    }
  }
  return hashes
}
