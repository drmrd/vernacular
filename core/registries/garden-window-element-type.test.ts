import { describe, expect, it } from 'vitest'
import { ELEMENT_TYPE_REGISTRY_VERSION, builtinElementTypes } from './element-types'
import { openingKindOfType } from './opening-kind'
import { getEntry } from './registry'

describe('the garden window element type', () => {
  const entry = getEntry(builtinElementTypes, 'garden-window')

  it('is a window opening of the element type registry', () => {
    expect(entry?.category).toBe('opening')
    expect(openingKindOfType('garden-window')).toBe('window')
  })

  it('starts 900 wide and 900 tall, 1050 above the floor, and projects 350 from the wall', () => {
    expect(entry?.opening).toMatchObject({
      defaultWidth: 900,
      defaultHeight: 900,
      defaultSillHeight: 1050,
      defaultProjection: 350,
    })
  })

  it('gives no other built-in opening type a default projection', () => {
    const projecting = Object.values(builtinElementTypes.entries)
      .filter((type) => type.opening?.defaultProjection !== undefined)
      .map((type) => type.id)

    expect(projecting).toEqual(['garden-window'])
  })

  it('raises the registry version, which the saved registry versions record', () => {
    expect(ELEMENT_TYPE_REGISTRY_VERSION).toBe(8)
    expect(builtinElementTypes.version).toBe(8)
  })
})
