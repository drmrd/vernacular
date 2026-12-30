import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import {
  both,
  BRICK,
  CREAM,
  facetPaint,
  SAGE,
  type FacetFaces,
} from '../../bay/bay-facet-paint-test-support'
import { sampleBay, sampleBowBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { patternTreatment, surfaceKey, tiledImageTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import { facetWallId } from '../../scene/bay-node-id'
import { setBayType } from './bay-commands'
import {
  bayDispatcher,
  GROUND_FLOOR_ID,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

/** The project after the first of its bays, `bay-1` or `b1`, takes the type. */
function afterTypeChange(bays: Bay[], paint: Project['paint'], type: string): Project {
  const project = projectWithBays({ ground: bays })
  project.paint = paint
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, bays[0]?.id ?? '', type))
  return project
}

const END_AND_MIDDLE_PAINT = facetPaint('bay-1', [
  both(SAGE),
  undefined,
  both(CREAM),
  undefined,
  both(BRICK),
])
const THREE_PAINTED_FACETS = facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK)])

describe('the paint of a bow window that becomes a bay of three facets', () => {
  it.each([
    { type: 'box-bay', side: 'positive' },
    { type: 'canted-bay', side: 'positive' },
    { type: 'box-bay', side: 'negative' },
    { type: 'canted-bay', side: 'negative' },
  ] as const)(
    'keeps the first, middle, and last facet in place on a $type on the $side side',
    ({ type, side }) => {
      const project = afterTypeChange([sampleBowBay({ side })], END_AND_MIDDLE_PAINT, type)

      expect(project.paint).toEqual(THREE_PAINTED_FACETS)
    },
  )

  it('removes the paint of the facets whose place no new facet takes', () => {
    const paint = facetPaint('bay-1', [
      both(SAGE),
      both(SAGE),
      both(CREAM),
      both(BRICK),
      both(BRICK),
    ])

    const project = afterTypeChange([sampleBowBay()], paint, 'box-bay')

    expect(project.paint).toEqual(THREE_PAINTED_FACETS)
  })
})

describe('the paint of a canted bay that becomes a bow window', () => {
  it('covers all three middle facets with the paint of the front', () => {
    const project = afterTypeChange([sampleBay()], THREE_PAINTED_FACETS, 'bow-window')

    expect(project.paint).toEqual(
      facetPaint('bay-1', [both(SAGE), both(CREAM), both(CREAM), both(CREAM), both(BRICK)]),
    )
  })
})

describe('a front whose middle falls between two facets of a bow of six', () => {
  it.each([
    {
      painted: 'both',
      before: [both(SAGE), both(CREAM)],
      front: both(SAGE),
    },
    {
      painted: 'only the farther one',
      before: [undefined, both(CREAM)],
      front: both(CREAM),
    },
    {
      painted: 'one face of the nearer one and both of the farther one',
      before: [{ left: SAGE }, both(CREAM)],
      front: { left: SAGE, right: CREAM },
    },
  ])(
    'takes each face from the nearer facet unless it is bare, with $painted painted',
    ({ before, front }) => {
      const paint = facetPaint('bay-1', [undefined, undefined, ...before])

      const project = afterTypeChange([sampleBowBay({ segments: 6 })], paint, 'box-bay')

      expect(project.paint).toEqual(facetPaint('bay-1', [undefined, front]))
    },
  )
})

const TINT = colorFromHex('#8a9a5b')
const PATTERN = patternTreatment('plank', 150, [TINT, colorFromHex('#efe6cf')])
const TILED_IMAGE = tiledImageTreatment(
  { scope: 'project', contentHash: 'deadbeef' },
  { tint: TINT, rotation: 45 },
)

describe('the treatment of a facet that moves', () => {
  it('arrives with every field of a pattern and of a tiled image', () => {
    const faces: FacetFaces = { left: PATTERN, right: TILED_IMAGE }
    const paint = facetPaint('bay-1', [undefined, undefined, undefined, undefined, faces])

    const project = afterTypeChange([sampleBowBay()], paint, 'box-bay')

    expect(project.paint).toEqual(facetPaint('bay-1', [undefined, undefined, faces]))
  })

  it('keeps the region of the face it covers', () => {
    const dadoKey = (facet: number): string =>
      surfaceKey({
        kind: 'wall-face',
        wallId: facetWallId('bay-1', facet),
        side: 'left',
        region: 'dado',
      })

    const project = afterTypeChange([sampleBowBay()], { [dadoKey(4)]: SAGE }, 'box-bay')

    expect(project.paint).toEqual({ [dadoKey(2)]: SAGE })
  })
})

describe('the paint beside the bay whose type changes', () => {
  it('stays on a bay whose id starts the same and on a drawn wall', () => {
    const neighbor = sampleBay({ id: 'b10', position: 1000, width: 1000 })
    const others = {
      ...facetPaint('b10', [both(BRICK), both(SAGE), both(CREAM)]),
      [surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'left' })]: SAGE,
    }
    const paint = {
      ...facetPaint('b1', [both(SAGE), undefined, both(CREAM), undefined, both(BRICK)]),
      ...others,
    }

    const project = afterTypeChange([sampleBowBay({ id: 'b1' }), neighbor], paint, 'box-bay')

    expect(project.paint).toEqual({
      ...facetPaint('b1', [both(SAGE), both(CREAM), both(BRICK)]),
      ...others,
    })
  })
})

describe('a type change that removes the last paint of the project', () => {
  it('leaves no paint map behind', () => {
    const paint = facetPaint('bay-1', [undefined, both(SAGE)])

    const project = afterTypeChange([sampleBowBay()], paint, 'box-bay')

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toBeUndefined()
  })
})

describe('a type change that has no paint to move', () => {
  it('leaves the paint map itself between two bays of three facets', () => {
    const paint = { ...THREE_PAINTED_FACETS }

    const project = afterTypeChange([sampleBay()], paint, 'box-bay')

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toBe(paint)
  })

  it('leaves the paint map itself when a bare bay has fewer facets', () => {
    const paint = { [surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'left' })]: SAGE }

    const project = afterTypeChange([sampleBowBay()], paint, 'box-bay')

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toBe(paint)
  })

  it('gives a project with no paint none', () => {
    const project = afterTypeChange([sampleBowBay()], undefined, 'box-bay')

    expect(project.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(project.paint).toBeUndefined()
  })
})

const EVERY_FACET_PAINT = facetPaint('bay-1', [
  both(SAGE),
  both(CREAM),
  both(BRICK),
  both(SAGE),
  both(CREAM),
])

describe('one undo step of a type change that moves and removes paint', () => {
  it('brings back the type and the paint, and one redo makes the change again', () => {
    const project = projectWithBays({ ground: [sampleBowBay()] })
    project.paint = { ...EVERY_FACET_PAINT }
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay'))
    const changed = structuredClone(project)
    expect(changed.floors[0]?.bays?.[0]?.type).toBe('box-bay')
    expect(changed.paint).toEqual(facetPaint('bay-1', [both(SAGE), both(BRICK), both(CREAM)]))

    dispatcher.undo()

    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()

    expect(project).toEqual(changed)
  })

  it('does not exist for a refused change, which leaves the project as it was', () => {
    const project = projectWithBays({ ground: [sampleBowBay({ width: 1500, depth: 740 })] })
    project.paint = { ...EVERY_FACET_PAINT }
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)

    const refusal = refusalOf(dispatcher, setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'))

    expect(refusal.rule).toBe('bay/front')
    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
