import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof, RoofProfile } from '../model/roof'
import type { Point } from '../model/types'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { SAMPLE_PLATE_HEIGHT_MM, samplePorch } from '../porch/porch-samples-test-support'
import { createFloor } from '../model/factories'
import { numbersIn } from '../roof/numbers-in-test-support'
import { mainRoof } from '../roof/joined-roof-samples-test-support'
import { liesStrictlyInside } from '../roof/visible-roof-faces-test-support'
import {
  porchNodeOfId,
  porchNodesTwice,
  projectOf,
  roofNodeOfId,
  roofNodesTwice,
  withChanged,
} from './porch-reuse-test-support'
import { porchRoofPrimitives } from './porch-plan-lines'
import { porchSceneNode } from './porch-scene-node'
import type { RoofSceneNode } from './roof-scene-node'

const LOWER_PITCH = 3
const OVERHANG_MM = 60
const DECK_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0 }] }
const UPPER_PROFILE: RoofProfile = { breaks: [{ height: 450, pitchAbove: 0.25 }] }
const TALL_BREAK_PROFILE: RoofProfile = { breaks: [{ height: 2400, pitchAbove: 0 }] }
const HIGHER_BREAK_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0.25 }] }
const HOUSE_DECK_PROFILE: RoofProfile = { breaks: [{ height: 1500, pitchAbove: 0 }] }
const HOUSE_PITCH = 2
const NARROW_DEPTH_MM = 600
const GRID_STEP_MM = 250
const GRID_MIN_X_MM = -3000
const GRID_MAX_X_MM = 10_500
const GRID_MIN_Y_MM = -3000
const GRID_MAX_Y_MM = 7000
const CREASE_STYLE = { stroke: 'lightHiddenLine', dash: 'hidden' }
const FLOOR_ID = 'floor-1'

function mansardPorch(profile: RoofProfile, overrides: Partial<Porch> = {}): Porch {
  return samplePorch({
    roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile },
    ...overrides,
  })
}

function porchRoofNodeOf(porch: Porch): RoofSceneNode {
  const roof = porchNodeOfId(
    porchNodesTwice(projectOf([], [porch]), projectOf([], [porch])).after,
    porch.id,
  ).roof
  if (roof === undefined) throw new Error('the porch has no roof node')
  return roof
}

function narrowed(porch: Porch): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.start.y > 0 ? { ...edge, start: { ...edge.start, y: NARROW_DEPTH_MM } } : edge,
    ),
  }
}

function gridPoints(): Point[] {
  const points: Point[] = []
  for (let x = GRID_MIN_X_MM; x <= GRID_MAX_X_MM; x += GRID_STEP_MM) {
    for (let y = GRID_MIN_Y_MM; y <= GRID_MAX_Y_MM; y += GRID_STEP_MM) points.push({ x, y })
  }
  return points
}

function pointsOnTwoPieces(nodes: readonly RoofSceneNode[]): Point[] {
  const pieces = nodes.flatMap((node) => node.planes.flatMap((plane) => plane.pieces))
  return gridPoints().filter(
    (point) => pieces.filter((piece) => liesStrictlyInside(point, [...piece])).length > 1,
  )
}

describe('the roof node of a porch with a profile', () => {
  it('has three lower planes, one deck at the break height, and three break lines', () => {
    const roof = porchRoofNodeOf(mansardPorch(DECK_PROFILE))

    const lower = roof.planes.filter((plane) => plane.tier === undefined && plane.deck !== true)
    const decks = roof.planes.filter((plane) => plane.deck === true)

    expect(lower).toHaveLength(3)
    expect(decks).toHaveLength(1)
    for (const piece of decks[0]?.pieces ?? []) {
      for (const corner of piece) expect(corner.height).toBeCloseTo(SAMPLE_PLATE_HEIGHT_MM + 600)
    }
    expect(roof.lines.filter((line) => line.kind === 'break')).toHaveLength(3)
  })

  it('draws the three break lines in the plan as light hidden lines', () => {
    const porch = mansardPorch(DECK_PROFILE)
    const floor = createFloor('Ground', { id: FLOOR_ID, elevation: 0, defaultCeilingHeight: 2438 })
    const node = porchSceneNode(porch, { floor, gradeElevation: -1200 })
    const breaks = node.roof?.lines.filter((line) => line.kind === 'break') ?? []

    const creases = porchRoofPrimitives(node, { floorId: FLOOR_ID }).filter(
      (primitive) =>
        primitive.style.stroke === CREASE_STYLE.stroke &&
        primitive.style.dash === CREASE_STYLE.dash &&
        breaks.some(
          (line) =>
            primitive.points.length === 2 &&
            primitive.points[0]?.x === line.from.x &&
            primitive.points[0]?.y === line.from.y &&
            primitive.points[1]?.x === line.to.x &&
            primitive.points[1]?.y === line.to.y,
        ),
    )

    expect(creases).toHaveLength(3)
  })

  it('keeps a steep roof with no deck and finite numbers when the break is above where the slopes meet', () => {
    const roof = porchRoofNodeOf(narrowed(mansardPorch(TALL_BREAK_PROFILE)))

    expect(roof.planes.length).toBeGreaterThan(0)
    expect(roof.planes.some((plane) => plane.deck === true)).toBe(false)
    expect(numbersIn(roof).every(Number.isFinite)).toBe(true)
  })

  it.each([
    ['a hip roof of the house', mainRoof()],
    [
      'a mansard roof of the house',
      { ...mainRoof(), pitch: HOUSE_PITCH, profile: HOUSE_DECK_PROFILE } as Roof,
    ],
  ])('lies on no point of the plan twice beside %s', (_name, house) => {
    const porch = wrapAroundPorch({
      roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile: UPPER_PROFILE },
    })
    const project = projectOf([house], [porch])
    const { after: porchNodes } = porchNodesTwice(project, project)
    const { after: roofNodes } = roofNodesTwice(project, project)
    const porchRoof = porchNodeOfId(porchNodes, porch.id).roof
    const houseRoof = roofNodeOfId(roofNodes, house.id)

    expect(porchRoof?.planes.some((plane) => plane.tier === 1)).toBe(true)
    expect(pointsOnTwoPieces([porchRoof!, houseRoof])).toStrictEqual([])
    expect(numbersIn([porchRoof, houseRoof]).every(Number.isFinite)).toBe(true)
  })

  it('gives the house roof a new node when the break height of the porch beside it changes', () => {
    const porch = wrapAroundPorch({
      roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile: UPPER_PROFILE },
    })
    const higherBreak = {
      ...porch,
      roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile: HIGHER_BREAK_PROFILE },
    }
    const project = projectOf([mainRoof()], [porch])

    const { before, after } = roofNodesTwice(project, withChanged(project, { porch: higherBreak }))

    expect(roofNodeOfId(after, mainRoof().id)).not.toBe(roofNodeOfId(before, mainRoof().id))
  })
})
