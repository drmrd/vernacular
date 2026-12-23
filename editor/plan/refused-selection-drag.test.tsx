import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createChimney,
  createEmptyProject,
  createFloor,
  type Point,
  type Project,
} from '../../core'
import { boxRoof } from '../../core/commands/testing/box-roof'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { liveRegionText } from '../elements/chimney/chimney-tool-test-support'
import { GROUND_FLOOR_ID, mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const CUTS_INTO_A_STACK = 'The chimney would cut into another chimney'
const REPEATED_OUTLINE = 'Another roof on this floor already has this outline'

const ROOF_SIZE = { widthMm: 3000, depthMm: 2000, overhang: 0 }

/** An invented plan of one floor: two stacks side by side, and two roofs of one size. */
function planWithPairs(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const roofs = [boxRoof('west', ROOF_SIZE), boxRoof('east', { ...ROOF_SIZE, westMm: 4000 })]
  project.floors = [{ ...createFloor('Ground', { id: GROUND_FLOOR_ID }), roofs }]
  const stack = (id: string, x: number) =>
    createChimney({ id, position: { x, y: 5000 }, baseFloorId: GROUND_FLOOR_ID })
  project.chimneys = [stack('standing', 1000), stack('dragged', 3000)]
  return project
}

function mountSelected(key: string) {
  const plan = mountRoofTool({ project: planWithPairs() })
  plan.turnSnappingOff()
  act(() => plan.selection.setSelection([elementRefOf(key)]))
  return {
    ...plan,
    stackAt: (): Point => plan.session.getProject().chimneys![1]!.position,
    eastRoofAt: (): Point => plan.roofs()[1]!.outline[0]!.start,
  }
}

interface RefusedDrag {
  readonly what: string
  readonly key: string
  readonly from: Point
  readonly refused: Point
  readonly clear: Point
  readonly sentence: string
  readonly placeOf: 'stackAt' | 'eastRoofAt'
  readonly start: Point
  readonly moved: Point
}

const DRAGS: readonly RefusedDrag[] = [
  {
    what: 'a stack into another stack',
    key: 'chimney:dragged',
    from: { x: 3000, y: 5000 },
    refused: { x: 1200, y: 5000 },
    clear: { x: 3000, y: 7000 },
    sentence: CUTS_INTO_A_STACK,
    placeOf: 'stackAt',
    start: { x: 3000, y: 5000 },
    moved: { x: 3000, y: 7000 },
  },
  {
    what: 'a roof onto the outline of another roof',
    key: 'roof:east',
    from: { x: 5500, y: 1000 },
    refused: { x: 1500, y: 1000 },
    clear: { x: 5500, y: 3000 },
    sentence: REPEATED_OUTLINE,
    placeOf: 'eastRoofAt',
    start: { x: 4000, y: 0 },
    moved: { x: 4000, y: 2000 },
  },
]

describe('a drag of the selection to where a rule refuses it', () => {
  it.each(DRAGS)('of $what says why while the pointer is still held', (drag) => {
    const plan = mountSelected(drag.key)

    plan.pressDown(drag.from)
    plan.dragTo(drag.refused)

    expect(plan[drag.placeOf]()).toEqual(drag.start)
    expect(planNotice()).toBe(drag.sentence)
    expect(liveRegionText()).toBe(drag.sentence)
  })

  it.each(DRAGS)('of $what takes the sentence away at a later step that is allowed', (drag) => {
    const plan = mountSelected(drag.key)
    plan.pressDown(drag.from)
    plan.dragTo(drag.refused)
    expect(planNotice()).toBe(drag.sentence)

    plan.dragTo(drag.clear)

    expect(plan[drag.placeOf]().x).toBeCloseTo(drag.moved.x, 6)
    expect(plan[drag.placeOf]().y).toBeCloseTo(drag.moved.y, 6)
    expect(planNotice()).toBeNull()
  })
})

/** The element that holds the spoken sentence. A new one is spoken again, with the same words too. */
function spokenSentence(): Element {
  return document.querySelector('.plan-overlay__live > span')!
}

describe('the release of a drag whose last step a rule refused', () => {
  it.each(DRAGS)('of $what keeps the sentence and does not say it again', (drag) => {
    const plan = mountSelected(drag.key)
    plan.pressDown(drag.from)
    plan.dragTo(drag.clear)
    plan.dragTo(drag.refused)
    const spoken = spokenSentence()
    expect(spoken).toHaveTextContent(drag.sentence)

    plan.release(drag.refused)

    expect(plan[drag.placeOf]().y).toBeCloseTo(drag.moved.y, 6)
    expect(planNotice()).toBe(drag.sentence)
    expect(spokenSentence()).toBe(spoken)
  })
})
