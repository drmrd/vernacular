import { describe, it, expect } from 'vitest'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createSelectionStore } from './selection-store'

const wallA = elementRefOf('wall:a')
const wallB = elementRefOf('wall:b')

describe('createSelectionStore', () => {
  it('selects a single element, replacing any prior selection', () => {
    const store = createSelectionStore()

    store.select(wallA)
    expect([...store.getSelectedIds()]).toEqual(['wall:a'])
    store.select(wallB)
    expect([...store.getSelectedIds()]).toEqual(['wall:b'])
  })

  it('gives the key of a selected reference and the reference itself', () => {
    const store = createSelectionStore()
    const wall = { kind: 'wall', id: 'w1' }

    store.select(wall)

    expect(store.getSelectedIds()).toEqual(new Set(['wall:w1']))
    expect(store.getSelectedElements()).toEqual([wall])
  })

  it('clears the selection', () => {
    const store = createSelectionStore()
    store.select(wallA)

    store.clear()
    expect(store.getSelectedIds().size).toBe(0)
    expect(store.getSelectedElements()).toEqual([])
  })

  it('reports whether a given element is selected, by its kind and id', () => {
    const store = createSelectionStore()
    store.select(wallA)

    expect(store.isSelected(wallA)).toBe(true)
    expect(store.isSelected({ kind: 'wall', id: 'a' })).toBe(true)
    expect(store.isSelected(wallB)).toBe(false)
    expect(store.isSelected({ kind: 'room', id: 'a' })).toBe(false)
  })

  it('returns a stable reference until the selection changes', () => {
    const store = createSelectionStore()
    const empty = store.getSelectedIds()

    expect(store.getSelectedIds()).toBe(empty)
    store.select(wallA)
    expect(store.getSelectedIds()).not.toBe(empty)
  })

  it('returns the same ids set and the same elements array on every call until the selection changes', () => {
    const store = createSelectionStore()
    store.setSelection([wallA, wallB])
    const ids = store.getSelectedIds()
    const elements = store.getSelectedElements()

    expect(store.getSelectedIds()).toBe(ids)
    expect(store.getSelectedElements()).toBe(elements)
    store.toggle(wallA)
    expect(store.getSelectedIds()).not.toBe(ids)
    expect(store.getSelectedElements()).not.toBe(elements)
  })

  it('notifies subscribers on change and stops after unsubscribe', () => {
    const store = createSelectionStore()
    let count = 0
    const unsubscribe = store.subscribe(() => {
      count += 1
    })

    store.select(wallA)
    store.clear()
    expect(count).toBe(2)

    unsubscribe()
    store.select(wallB)
    expect(count).toBe(2)
  })
})

describe('createSelectionStore snapshots, toggling, and replacing', () => {
  it('returns the same empty reference across repeated clears', () => {
    const store = createSelectionStore()
    store.select(wallA)

    store.clear()
    const firstEmpty = store.getSelectedIds()
    const firstEmptyElements = store.getSelectedElements()
    store.clear()

    expect(store.getSelectedIds()).toBe(firstEmpty)
    expect(store.getSelectedElements()).toBe(firstEmptyElements)
    expect(firstEmpty.size).toBe(0)
  })

  it('notifies nobody when clear runs on an empty selection', () => {
    const store = createSelectionStore()
    let count = 0
    store.subscribe(() => {
      count += 1
    })

    store.clear()

    expect(count).toBe(0)
  })

  it('toggles an element into and out of the selection while preserving the rest', () => {
    const store = createSelectionStore()

    store.toggle(wallA)
    expect([...store.getSelectedIds()]).toEqual(['wall:a'])

    store.toggle(wallB)
    expect(new Set(store.getSelectedIds())).toEqual(new Set(['wall:a', 'wall:b']))

    store.toggle(wallA)
    expect([...store.getSelectedIds()]).toEqual(['wall:b'])
    expect(store.getSelectedElements()).toEqual([wallB])
  })

  it('removes an element by its key when toggled with a second reference of the same kind and id', () => {
    const store = createSelectionStore()
    store.toggle({ kind: 'wall', id: 'a' })

    store.toggle({ kind: 'wall', id: 'a' })

    expect(store.getSelectedIds().size).toBe(0)
    expect(store.getSelectedElements()).toEqual([])
  })

  it('notifies subscribers when a toggle changes the selection', () => {
    const store = createSelectionStore()
    let count = 0
    store.subscribe(() => {
      count += 1
    })

    store.toggle(wallA)
    store.toggle(wallA)
    expect(count).toBe(2)
  })

  it('replaces the whole selection with the given elements, in the order given', () => {
    const store = createSelectionStore()
    store.select(elementRefOf('wall:z'))

    store.setSelection([wallB, wallA])
    expect(new Set(store.getSelectedIds())).toEqual(new Set(['wall:a', 'wall:b']))
    expect(store.getSelectedElements()).toEqual([wallB, wallA])

    store.setSelection([])
    expect(store.getSelectedIds().size).toBe(0)
  })

  it('holds an element once when setSelection names it twice', () => {
    const store = createSelectionStore()

    store.setSelection([wallA, { kind: 'wall', id: 'a' }])

    expect([...store.getSelectedIds()]).toEqual(['wall:a'])
    expect(store.getSelectedElements()).toEqual([wallA])
  })

  it('notifies subscribers when setSelection changes the selection', () => {
    const store = createSelectionStore()
    let count = 0
    store.subscribe(() => {
      count += 1
    })

    store.setSelection([wallA, wallB])
    expect(count).toBe(1)
  })
})
