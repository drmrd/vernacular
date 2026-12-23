import { describe, expect, it } from 'vitest'
import { GUTTER_LINER_REGISTRY_VERSION, builtinGutterLiners, gutterLinerFor } from '../index'
import type { GutterLinerEntry } from '../index'

/** Each liner with its name and its weathered, unpainted color. */
const LINERS: GutterLinerEntry[] = [
  { id: 'copper', name: 'Copper', color: '#8c5a3c' },
  { id: 'terne', name: 'Terne (tin)', color: '#6e6f6b' },
  { id: 'lead', name: 'Lead', color: '#7a7d82' },
  { id: 'epdm', name: 'EPDM rubber', color: '#2e2f31' },
  { id: 'roofing-felt', name: 'Roofing felt', color: '#4a4b4d' },
  { id: 'asphalt', name: 'Asphalt', color: '#232323' },
]

describe('the gutter liner registry', () => {
  it('has exactly one entry for each liner a box gutter can have', () => {
    const ids = LINERS.map((liner) => liner.id)

    expect(Object.keys(builtinGutterLiners.entries).sort()).toEqual(ids.sort())
    expect(GUTTER_LINER_REGISTRY_VERSION).toBe(1)
    expect(builtinGutterLiners.version).toBe(GUTTER_LINER_REGISTRY_VERSION)
  })

  it.each(LINERS)('gives the $id liner its name and color', (entry) => {
    expect(gutterLinerFor(entry.id)).toEqual(entry)
    expect(builtinGutterLiners.entries[entry.id]).toEqual(entry)
  })
})
