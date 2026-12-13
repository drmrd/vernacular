import { parseElementKey, type ElementRef } from './element-ref'

/** The reference a key names, so a test writes `'wall:w1'` where the code takes `{ kind: 'wall', id: 'w1' }`. */
export function elementRefOf(key: string): ElementRef {
  const ref = parseElementKey(key)
  if (ref === null) {
    throw new Error(`Not an element key: ${JSON.stringify(key)}`)
  }
  return ref
}
