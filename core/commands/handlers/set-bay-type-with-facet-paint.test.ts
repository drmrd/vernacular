import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { sampleBowBay } from '../../bay/bay-test-support'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { setBayType } from './bay-commands'
import { bayDispatcher, GROUND_FLOOR_ID, projectWithBays } from './bay-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const SIDES = ['left', 'right'] as const

/** The keys of both faces of each facet of a bay whose index is in `indexes`. */
function facetPaintKeys(bayId: string, indexes: readonly number[]): string[] {
  return indexes.flatMap((index) =>
    SIDES.map((side) =>
      surfaceKey({ kind: 'wall-face', wallId: `bay:${bayId}:facet:${index}`, side }),
    ),
  )
}

const DRAWN_WALL_KEY = surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'left' })
const FIVE = [0, 1, 2, 3, 4]
const THREE = [0, 1, 2]

function projectWithPaintedBow(): Project {
  const project = projectWithBays({ ground: [sampleBowBay({ id: 'bow', segments: 5 })] })
  const keys = [...facetPaintKeys('bow', FIVE), ...facetPaintKeys('other', FIVE), DRAWN_WALL_KEY]
  project.paint = Object.fromEntries(keys.map((key) => [key, SAGE]))
  return project
}

describe('changing the type of a bow window to a type of three facets', () => {
  it('removes the paint of the facets that go and keeps the paint of the facets that stay', () => {
    const project = projectWithPaintedBow()

    bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bow', 'canted-bay'))

    expect(Object.keys(project.paint ?? {}).sort()).toEqual(
      [...facetPaintKeys('bow', THREE), ...facetPaintKeys('other', FIVE), DRAWN_WALL_KEY].sort(),
    )
  })
})
