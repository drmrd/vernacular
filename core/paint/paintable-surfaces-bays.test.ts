import { describe, expect, it } from 'vitest'
import { houseFloor, southBay } from '../bay/bay-house-test-support'
import { sampleBowBay } from '../bay/bay-test-support'
import { surfaceKey, type SurfaceRef } from '../model/paint'
import { paintableSurfaces } from './paintable-surfaces'

const DRAWN_WALL_COUNT = 4

function faceRefs(wallId: string): SurfaceRef[] {
  return [
    { kind: 'wall-face', wallId, side: 'left' },
    { kind: 'wall-face', wallId, side: 'right' },
  ]
}

describe('the paintable surfaces of a floor with a canted bay', () => {
  const floor = houseFloor([southBay()])

  it('list both faces of each facet after the faces of the drawn walls, under the facet ids', () => {
    const refs = paintableSurfaces(floor).map((surface) => surface.ref)

    expect(refs.slice(DRAWN_WALL_COUNT * 2, (DRAWN_WALL_COUNT + 3) * 2)).toEqual([
      ...faceRefs('bay:bay-1:facet:0'),
      ...faceRefs('bay:bay-1:facet:1'),
      ...faceRefs('bay:bay-1:facet:2'),
    ])
  })

  it('keep the floor and the ceiling last, after one wall entry for each face', () => {
    const surfaces = paintableSurfaces(floor)

    expect(surfaces.slice(-2).map((surface) => surface.ref)).toEqual([
      { kind: 'floor', floorId: floor.id },
      { kind: 'ceiling', floorId: floor.id },
    ])
    expect(surfaces.filter((surface) => surface.group === 'wall')).toHaveLength(
      (DRAWN_WALL_COUNT + 3) * 2,
    )
  })

  it('give every entry its own label and its own paint key', () => {
    const surfaces = paintableSurfaces(floor)
    const labels = surfaces.map((surface) => surface.label)
    const keys = surfaces.map((surface) => surfaceKey(surface.ref))

    expect(labels.every((label) => label.length > 0)).toBe(true)
    expect(new Set(labels).size).toBe(labels.length)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('the paintable surfaces of a floor with a bow window', () => {
  it('list both faces of each of its facets', () => {
    const refs = paintableSurfaces(houseFloor([sampleBowBay({ side: 'negative' })])).map(
      (surface) => surface.ref,
    )

    for (const index of [0, 1, 2, 3, 4]) {
      for (const ref of faceRefs(`bay:bay-1:facet:${index}`)) expect(refs).toContainEqual(ref)
    }
    expect(refs).not.toContainEqual({
      kind: 'wall-face',
      wallId: 'bay:bay-1:facet:5',
      side: 'left',
    })
  })
})

describe('the paintable surfaces of a floor with no bay', () => {
  it('list the faces of the drawn walls only, then the floor and the ceiling', () => {
    expect(paintableSurfaces(houseFloor())).toHaveLength(DRAWN_WALL_COUNT * 2 + 2)
  })
})
