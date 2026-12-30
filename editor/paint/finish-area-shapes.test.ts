import { describe, expect, it } from 'vitest'
import type { HeightRef } from '../../core'
import { startingShapes, type StartingShapeId } from './finish-area-shapes'

const bottom = (mm: number): HeightRef => ({ from: 'bottom', mm })
const top = (mm: number): HeightRef => ({ from: 'top', mm })

const BANDS: { id: StartingShapeId; label: string; from: HeightRef; to: HeightRef }[] = [
  { id: 'wainscot', label: 'Wainscot', from: bottom(0), to: bottom(900) },
  { id: 'frieze', label: 'Frieze', from: top(450), to: top(0) },
  { id: 'stripe', label: 'Stripe', from: bottom(900), to: bottom(1050) },
]

describe('the starting shapes of an area on the walls of a room', () => {
  it.each(BANDS)('offers "$label" as a band around every wall', ({ id, label, from, to }) => {
    const shape = startingShapes('room-walls').find((one) => one.id === id)

    expect(shape?.label).toBe(label)
    expect(shape?.description).toEqual(expect.stringMatching(/\S/))
    expect(shape?.parts({ faces: [] })).toEqual([
      { kind: 'band', run: { kind: 'all' }, bottom: from, top: to },
    ])
  })
})
