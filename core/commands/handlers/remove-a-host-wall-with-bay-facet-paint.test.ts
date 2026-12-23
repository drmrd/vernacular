import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { sampleBay } from '../../bay/bay-test-support'
import { createWall } from '../../model/factories'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { removeElements } from './element-commands'
import { elementDispatcher } from './element-commands-test-support'
import { HOST_WALL_ID, projectWithBays } from './bay-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const SIDES = ['left', 'right'] as const
const FACETS = 3

function facetPaintKeys(bayId: string): string[] {
  return Array.from({ length: FACETS }, (_, index) => index).flatMap((index) =>
    SIDES.map((side) =>
      surfaceKey({ kind: 'wall-face', wallId: `bay:${bayId}:facet:${index}`, side }),
    ),
  )
}

function projectWithBaysOnTwoWalls(): Project {
  const project = projectWithBays({
    ground: [sampleBay({ id: 'on-south' }), sampleBay({ id: 'on-north', hostWallId: 'north' })],
  })
  project.floors[0]?.walls.push(
    createWall({ x: 8000, y: 6000 }, { x: 0, y: 6000 }, { id: 'north' }),
  )
  const keys = [...facetPaintKeys('on-south'), ...facetPaintKeys('on-north')]
  project.paint = Object.fromEntries(keys.map((key) => [key, SAGE]))
  return project
}

describe('removing the host wall of a bay through the shared remove command', () => {
  it('removes the facet paint of the bay that goes with it and keeps the facet paint of other bays', () => {
    const project = projectWithBaysOnTwoWalls()

    elementDispatcher(project).dispatch(removeElements([{ kind: 'wall', id: HOST_WALL_ID }]))

    expect(Object.keys(project.paint ?? {}).sort()).toEqual(facetPaintKeys('on-north').sort())
  })
})
