import { describe, expect, it } from 'vitest'
import type { PlanStyle } from '../elements/plan-primitive'
import { createFloor } from '../model/factories'
import { gutteredHipRoof } from '../roof/roof-gutter-samples-test-support'
import { isSameLineSet, type PlanLine } from '../roof/roof-samples-test-support'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'

const HOST = 'f1'
const UPPER = 'f2'

const floor = createFloor('Ground', { id: HOST, elevation: 0, defaultCeilingHeight: 3000 })
const gutteredRoof = roofSceneNode(gutteredHipRoof(), floor)

const LIGHT_HIDDEN: PlanStyle = { stroke: 'lightHiddenLine', dash: 'hidden' }

const BACK_LINES: PlanLine[] = [
  { from: { x: -200, y: -200 }, to: { x: 10200, y: -200 } },
  { from: { x: 10200, y: -200 }, to: { x: 10200, y: 8200 } },
  { from: { x: 10200, y: 8200 }, to: { x: -200, y: 8200 } },
  { from: { x: -200, y: 8200 }, to: { x: -200, y: -200 } },
]

/** A roof node that holds one gutter line and nothing else to draw. */
const gutterLineOnly: RoofSceneNode = {
  ...gutteredRoof,
  lines: [
    {
      kind: 'gutter',
      from: { x: 0, y: 0, height: 2900 },
      to: { x: 100, y: 0, height: 2900 },
    },
  ],
}

describe('the gutter line in a roof plan', () => {
  it('is drawn on the host floor as a dashed, lighter hidden line, and on no other floor', () => {
    const primitives = roofPlanPrimitives(gutterLineOnly, { floorId: HOST })

    expect(primitives.map((primitive) => primitive.style)).toEqual([LIGHT_HIDDEN])
    expect(roofPlanPrimitives(gutterLineOnly, { floorId: UPPER })).toEqual([])
  })

  it('runs along the back of each trough of a hip roof with a box gutter', () => {
    const primitives = roofPlanPrimitives(gutteredRoof, { floorId: HOST })

    const backs = primitives.filter((primitive) => {
      const [from, to] = primitive.points
      return BACK_LINES.some((back) => isSameLineSet([{ from: from!, to: to! }], [back]))
    })
    expect(backs.map((primitive) => primitive.style)).toEqual(BACK_LINES.map(() => LIGHT_HIDDEN))
  })
})
