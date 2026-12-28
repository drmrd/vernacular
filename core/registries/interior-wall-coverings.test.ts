import { describe, expect, it } from 'vitest'
import { shadowColor } from '../color/operations'
import * as core from '../index'
import { builtinInteriorWallCoverings, type InteriorWallCovering } from './interior-wall-coverings'

type CoveringDescription = Pick<InteriorWallCovering, 'id' | 'name' | 'material' | 'motif'>

const COVERINGS: CoveringDescription[] = [
  { id: 'plaster', name: 'Plaster', material: 'plaster', motif: { kind: 'plain' } },
  {
    id: 'striped-wallpaper',
    name: 'Striped wallpaper',
    material: 'paper',
    motif: { kind: 'seams', seamSpacing: 90, seamWidth: 30 },
  },
  {
    id: 'diamond-wallpaper',
    name: 'Diamond wallpaper',
    material: 'paper',
    motif: {
      kind: 'diamonds',
      repeatWidth: 100,
      repeatHeight: 100,
      figureWidth: 36,
      figureHeight: 50,
    },
  },
  {
    id: 'beadboard',
    name: 'Beadboard',
    material: 'wood',
    motif: { kind: 'seams', seamSpacing: 38, seamWidth: 3 },
  },
  {
    id: 'horizontal-boards',
    name: 'Horizontal boards',
    material: 'wood',
    motif: { kind: 'laps', exposure: 140, shadowWidth: 3 },
  },
  {
    id: 'subway-tile',
    name: 'Subway tile',
    material: 'tile',
    motif: { kind: 'courses', unitWidth: 152, courseHeight: 76, stagger: 0.5, jointWidth: 2 },
  },
  {
    id: 'square-wall-tile',
    name: 'Square wall tile',
    material: 'tile',
    motif: { kind: 'courses', unitWidth: 108, courseHeight: 108, stagger: 0, jointWidth: 2 },
  },
]

const entries = (): InteriorWallCovering[] => Object.values(builtinInteriorWallCoverings.entries)

describe('builtinInteriorWallCoverings', () => {
  it('lists plaster, two papers, two kinds of boards, and two tiles, in that order', () => {
    expect(
      entries().map(({ id, name, material, motif }) => ({ id, name, material, motif })),
    ).toEqual(COVERINGS)
    expect(Object.keys(builtinInteriorWallCoverings.entries)).toEqual(COVERINGS.map(({ id }) => id))
  })

  it('gives plaster one color and every other covering a second one for its pattern', () => {
    expect(entries().map(({ id, colors }) => [id, colors.length])).toEqual(
      COVERINGS.map(({ id }) => [id, id === 'plaster' ? 1 : 2]),
    )
  })

  it('draws the lines of each wood covering in the shadow of its own color', () => {
    const wood = entries().filter(({ material }) => material === 'wood')

    expect(wood).toHaveLength(2)
    for (const { colors } of wood) {
      expect(colors[1]).toEqual(shadowColor(colors[0]!))
    }
  })

  it('gives every covering a roughness above 0 that a material can have', () => {
    expect(entries()).not.toHaveLength(0)
    for (const { roughness } of entries()) {
      expect(roughness).toBeGreaterThan(0)
      expect(roughness).toBeLessThanOrEqual(1)
    }
  })

  it('is exported from the core barrel', () => {
    expect(core.builtinInteriorWallCoverings).toBe(builtinInteriorWallCoverings)
  })
})
