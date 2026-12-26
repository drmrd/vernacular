import { describe, expect, it } from 'vitest'

import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Project, Wall } from '../model/types'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'

import { roofKind } from './roof-kind'

const NO_PLAN_GEOMETRY = { planGeometry: [] }
const ROOF = sampleRoof(GABLE_KINDS)
const GABLE_EDGE_COUNT = ROOF.outline.filter(({ kind }) => kind === 'gable').length

/** The walls in a list that counts how many times it is read from its first wall on. */
function countingPasses(walls: Wall[]): { walls: Wall[]; passes: () => number } {
  let passes = 0
  const counted = new Proxy(walls, {
    get(list, key, receiver) {
      if (key === '0') passes += 1
      return Reflect.get(list, key, receiver) as unknown
    },
  })
  return { walls: counted, passes: () => passes }
}

function projectWithWalls(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [
      {
        ...createFloor('Ground', { id: 'f1', elevation: 0, walls }),
        roofs: [ROOF],
      },
    ],
  }
}

function eastWall(): Wall {
  return createWall({ x: 10000, y: 0 }, { x: 10000, y: 6000 }, { id: 'east', thickness: 114 })
}

describe('roofKind on a floor whose walls changed away from the roof', () => {
  it('reads the walls once for each gable edge to keep the node', () => {
    const derive = roofKind.createNodeDeriver()
    const [before] = derive(projectWithWalls([eastWall()]), NO_PLAN_GEOMETRY)
    const { walls, passes } = countingPasses([eastWall()])

    const [after] = derive(projectWithWalls(walls), NO_PLAN_GEOMETRY)

    expect(after).toBe(before)
    expect(passes()).toBe(GABLE_EDGE_COUNT)
  })
})
