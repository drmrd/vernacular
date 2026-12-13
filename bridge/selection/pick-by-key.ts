import { parseElementKey } from '../../core'
import type { SelectionStore } from './selection-store'

/** Select, or with `additive` toggle, the element an accessibility proxy names by key. */
export function pickByKey(selection: SelectionStore, key: string, additive: boolean): void {
  const element = parseElementKey(key)
  if (element === null) return
  if (additive) {
    selection.toggle(element)
  } else {
    selection.select(element)
  }
}
