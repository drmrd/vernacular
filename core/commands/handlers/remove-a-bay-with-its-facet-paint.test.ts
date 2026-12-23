import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { sampleBay } from '../../bay/bay-test-support'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { removeElements } from './element-commands'
import { elementDispatcher } from './element-commands-test-support'
import { projectWithBays } from './bay-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const SIDES = ['left', 'right'] as const

/** The keys of both faces of each facet of a bay, as `0..facets - 1`. */
function facetPaintKeys(bayId: string, facets: number): string[] {
  return Array.from({ length: facets }, (_, index) => index).flatMap((index) =>
    SIDES.map((side) =>
      surfaceKey({ kind: 'wall-face', wallId: `bay:${bayId}:facet:${index}`, side }),
    ),
  )
}

const DRAWN_WALL_KEY = surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'left' })

function projectWithPaintedBays(): Project {
  const project = projectWithBays({
    ground: [sampleBay({ id: 'b1' }), sampleBay({ id: 'b10', position: 1000, width: 1000 })],
  })
  const keys = [...facetPaintKeys('b1', 3), ...facetPaintKeys('b10', 3), DRAWN_WALL_KEY]
  project.paint = Object.fromEntries(keys.map((key) => [key, SAGE]))
  return project
}

describe('removing a bay through the shared remove command', () => {
  it('removes the paint of its facets and keeps the paint of the drawn wall and of a bay whose id starts the same', () => {
    const project = projectWithPaintedBays()

    elementDispatcher(project).dispatch(removeElements([{ kind: 'bay', id: 'b1' }]))

    expect(Object.keys(project.paint ?? {}).sort()).toEqual(
      [...facetPaintKeys('b10', 3), DRAWN_WALL_KEY].sort(),
    )
  })
})
