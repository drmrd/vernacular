import { describe, expect, it } from 'vitest'
import type { PlanStyle } from '../elements/plan-primitive'
import { createFloor } from '../model/factories'
import { GABLE_KINDS, HIP_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import type { RoofLine, RoofLineKind } from '../roof/roof-lines'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'

const HOST = 'f1'
const UPPER = 'f2'

const floor = createFloor('Ground', { id: HOST, elevation: 0, defaultCeilingHeight: 2700 })
const hipRoof = roofSceneNode(sampleRoof(HIP_KINDS), floor)
const gableRoof = roofSceneNode(sampleRoof(GABLE_KINDS), floor)

const HIDDEN: PlanStyle = { stroke: 'hiddenLine', dash: 'hidden' }
const LIGHT_HIDDEN: PlanStyle = { stroke: 'lightHiddenLine', dash: 'hidden' }

const EAVE_LIKE: ReadonlySet<RoofLineKind> = new Set(['eave', 'rake', 'abutment'])

function line(kind: RoofLineKind, from: [number, number], to: [number, number]): RoofLine {
  return {
    kind,
    from: { x: from[0], y: from[1], height: 3000 },
    to: { x: to[0], y: to[1], height: 3500 },
  }
}

function handBuiltRoof(lines: readonly RoofLine[]): RoofSceneNode {
  return { ...hipRoof, lines }
}

function styleOf(kind: RoofLineKind): PlanStyle {
  const [primitive] = roofPlanPrimitives(handBuiltRoof([line(kind, [0, 0], [100, 0])]), {
    floorId: HOST,
  })
  if (primitive === undefined) throw new Error(`no primitive for a ${kind} line`)
  return primitive.style
}

describe('roof plan primitives', () => {
  it('draws one two-point polyline for each roof line, in order, without a height', () => {
    for (const node of [hipRoof, gableRoof]) {
      const primitives = roofPlanPrimitives(node, { floorId: HOST })

      expect(node.lines.length).toBeGreaterThan(0)
      expect(primitives.map((primitive) => primitive.shape)).toEqual(
        node.lines.map(() => 'polyline'),
      )
      expect(primitives.map((primitive) => primitive.points)).toEqual(
        node.lines.map((roofLine) => [
          { x: roofLine.from.x, y: roofLine.from.y },
          { x: roofLine.to.x, y: roofLine.to.y },
        ]),
      )
    }
  })

  it('puts every line above the walls and fills none of them', () => {
    for (const node of [hipRoof, gableRoof]) {
      const primitives = roofPlanPrimitives(node, { floorId: HOST })

      expect(primitives.length).toBeGreaterThan(0)
      for (const primitive of primitives) {
        expect(primitive.layer).toBe('aboveWalls')
        expect(primitive.style.fill).toBeUndefined()
      }
    }
  })

  it('marks every line on the host floor to hide with the roof lines', () => {
    for (const node of [hipRoof, gableRoof]) {
      const primitives = roofPlanPrimitives(node, { floorId: HOST })

      expect(primitives.length).toBeGreaterThan(0)
      expect(primitives.map((primitive) => primitive.hidesWithRoofLines)).toEqual(
        primitives.map(() => true),
      )
    }
  })

  it('draws the eave, the rake, and the abutment as a dashed hidden line', () => {
    expect(styleOf('eave')).toEqual(HIDDEN)
    expect(styleOf('rake')).toEqual(HIDDEN)
    expect(styleOf('abutment')).toEqual(HIDDEN)
  })

  it('draws the ridge, the hip, and the valley as a dashed, lighter hidden line', () => {
    expect(styleOf('ridge')).toEqual(LIGHT_HIDDEN)
    expect(styleOf('hip')).toEqual(LIGHT_HIDDEN)
    expect(styleOf('valley')).toEqual(LIGHT_HIDDEN)
  })

  it('draws a break line as a dashed, lighter hidden line, as it draws a hip', () => {
    expect(styleOf('break')).toEqual(LIGHT_HIDDEN)
    expect(styleOf('break')).toEqual(styleOf('hip'))
  })

  it('styles each line of a derived hip roof and gable roof by its kind', () => {
    for (const node of [hipRoof, gableRoof]) {
      const primitives = roofPlanPrimitives(node, { floorId: HOST })

      expect(primitives.map((primitive) => primitive.style)).toEqual(
        node.lines.map((roofLine) => (EAVE_LIKE.has(roofLine.kind) ? HIDDEN : LIGHT_HIDDEN)),
      )
    }
    const kinds = new Set([...hipRoof.lines, ...gableRoof.lines].map((roofLine) => roofLine.kind))
    expect(kinds).toContain('eave')
    expect(kinds).toContain('ridge')
    expect(kinds).toContain('hip')
    expect(kinds).toContain('rake')
  })

  it('draws nothing on a floor other than the host floor', () => {
    expect(roofPlanPrimitives(hipRoof, { floorId: UPPER })).toEqual([])
    expect(roofPlanPrimitives(gableRoof, { floorId: UPPER })).toEqual([])
  })

  it('draws nothing for a roof with no lines', () => {
    expect(roofPlanPrimitives(handBuiltRoof([]), { floorId: HOST })).toEqual([])
  })
})
