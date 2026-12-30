import { describe, expect, it } from 'vitest'

import {
  createEmptyProject,
  createFloor,
  createRoof,
  createWall,
  deriveSceneGraph,
  type Project,
} from '../../core'

import {
  cutWallTops,
  meshesAboveTheRoof,
  meshesWithAWrongTop,
} from './walls-under-roofs-test-support'

const CEILING_HEIGHT = 2438
const PLATE_HEIGHT = 2100
const OVERHANG = 1000
const THIN = 100
const CORNERS = [
  { x: 0, y: 0 },
  { x: 5000, y: 0 },
  { x: 5000, y: 4000 },
  { x: 0, y: 4000 },
]
const SIDES = ['south', 'east', 'north', 'west']

/**
 * A room with thin walls on its south and north side and thick ones on its east and west side, under
 * a roof with a plate below the wall height. The outer corner of a thin wall lies half the thickness
 * of the thick wall past the end of its path.
 */
function roomWithThickEnds(thick: number): Project {
  const walls = SIDES.map((id, index) =>
    createWall(CORNERS[index]!, CORNERS[(index + 1) % CORNERS.length]!, {
      id,
      thickness: index % 2 === 0 ? THIN : thick,
    }),
  )
  const roof = createRoof({
    id: 'roof',
    edges: SIDES.map((id, index) => ({ id, start: CORNERS[index]! })),
    pitch: 0.5,
    overhang: OVERHANG,
  })
  const floor = createFloor('Ground', { id: 'ground', defaultCeilingHeight: CEILING_HEIGHT, walls })
  const project = createEmptyProject({
    name: 'Room with thick ends',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [{ ...floor, roofs: [{ ...roof, plateHeight: PLATE_HEIGHT }] }],
  }
}

describe('a thin wall that meets a thick wall under a low roof', () => {
  it.each([300, 500, 900])(
    'is cut to the roof over its whole top, up to the corner with a wall %i mm thick',
    (thick) => {
      const graph = deriveSceneGraph(roomWithThickEnds(thick))

      expect(Object.keys(cutWallTops(graph)).sort()).toEqual([
        'wall:east',
        'wall:north',
        'wall:south',
        'wall:west',
      ])
      expect(meshesAboveTheRoof(graph)).toEqual([])
      expect(meshesWithAWrongTop(graph)).toEqual([])
    },
  )
})
