import { elementKey, type ElementRef } from '../../core'

export interface SelectionStore {
  /** The element keys. The same set object until the selection changes. */
  getSelectedIds(): ReadonlySet<string>
  /** The references, in the order they were selected. The same array until the selection changes. */
  getSelectedElements(): readonly ElementRef[]
  isSelected(element: ElementRef): boolean
  select(element: ElementRef): void
  toggle(element: ElementRef): void
  setSelection(elements: Iterable<ElementRef>): void
  clear(): void
  subscribe(listener: () => void): () => void
}

const EMPTY_ELEMENTS: readonly ElementRef[] = Object.freeze([])

interface Selected {
  readonly keys: ReadonlySet<string>
  readonly elements: readonly ElementRef[]
}

const EMPTY_SELECTION: Selected = {
  keys: Object.freeze(new Set<string>()),
  elements: EMPTY_ELEMENTS,
}

function selectedOf(elements: Iterable<ElementRef>): Selected {
  const byKey = new Map<string, ElementRef>()
  for (const element of elements) {
    const key = elementKey(element)
    if (!byKey.has(key)) byKey.set(key, element)
  }
  return { keys: new Set(byKey.keys()), elements: [...byKey.values()] }
}

export function createSelectionStore(): SelectionStore {
  let selected = EMPTY_SELECTION
  const listeners = new Set<() => void>()

  const setSelected = (next: Selected): void => {
    if (next === selected) {
      return
    }
    selected = next
    for (const listener of listeners) {
      listener()
    }
  }

  return {
    getSelectedIds: () => selected.keys,
    getSelectedElements: () => selected.elements,
    isSelected: (element) => selected.keys.has(elementKey(element)),
    select: (element) => setSelected(selectedOf([element])),
    toggle: (element) => {
      const key = elementKey(element)
      const kept = selected.elements.filter((existing) => elementKey(existing) !== key)
      setSelected(selectedOf(kept.length === selected.elements.length ? [...kept, element] : kept))
    },
    setSelection: (elements) => setSelected(selectedOf(elements)),
    clear: () => setSelected(EMPTY_SELECTION),
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
