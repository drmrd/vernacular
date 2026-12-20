import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { SUPPORTED_EXTENT_MM } from '../../geometry/tolerance'
import { solidTreatment, surfaceKey } from '../../model/paint'
import { checkedRoof } from '../../roof/roof-rules'
import type { Roof, RoofEdge } from '../../model/roof'
import type { Project } from '../../model/types'
import { BOX_ROOF_OVERHANG_MM, BOX_ROOF_WIDTH_MM, boxRoof } from '../testing/box-roof'
import { SET_ROOF_OUTLINE, removeRoof, setRoofOutline } from './roof-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  clockwiseBoxRoof,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

/** Smaller than the overhang, so a refused outline has every corner inside the extent. */
const CLEARANCE_MM = 100
const WIDE_MM = 12_000
const WIDER_MM = 14_000
const WIDEST_MM = 16_000
const PLATE_HEIGHT_MM = 2700
/** Far enough south of the first roof that the two never overlap. */
const SECOND_ROOF_SOUTH_MM = 20_000
const WEST_PLANE_KEY = surfaceKey({ kind: 'roof-plane', roofId: 'r1', edgeId: 'r1-west' })

function outlineOf(width: number): RoofEdge[] {
  return boxRoof('r1', { widthMm: width }).outline
}

function secondRoof(widthMm = BOX_ROOF_WIDTH_MM): Roof {
  return boxRoof('r2', { southMm: SECOND_ROOF_SOUTH_MM, widthMm })
}

/** The box roof with a name and a plate height, so a replaced outline can show what else stays. */
function namedRoof(id: string): Roof {
  return { ...boxRoof(id), name: 'Main block', plateHeight: PLATE_HEIGHT_MM }
}

function groundRoof(project: Project, roofId = 'r1'): Roof | undefined {
  return project.floors[0]?.roofs?.find((roof) => roof.id === roofId)
}

/** A box outline whose east side, grown by the overhang, ends `gapMm` short of the extent. */
function outlineEndingShortOfExtent(gapMm: number): RoofEdge[] {
  const westMm = SUPPORTED_EXTENT_MM - BOX_ROOF_OVERHANG_MM - gapMm - BOX_ROOF_WIDTH_MM
  return boxRoof('r1', { westMm }).outline
}

/** Five corners with the fifth pushed inward, so the outline is not convex. */
function dentedOutline(): RoofEdge[] {
  const corners = [
    { x: 0, y: 0 },
    { x: 10_000, y: 0 },
    { x: 10_000, y: 6000 },
    { x: 5000, y: 2000 },
    { x: 0, y: 6000 },
  ]
  return corners.map((start, index) => ({ id: `r1-edge-${index}`, start, kind: 'eave' }))
}

function outlineWithEdgeId(id: string): RoofEdge[] {
  return outlineOf(WIDE_MM).map((edge, index) => (index === 0 ? { ...edge, id } : edge))
}

describe('setRoofOutline', () => {
  it('carries its type and the floor, roof, and outline it was given', () => {
    const outline = outlineOf(WIDE_MM)

    const command = setRoofOutline(GROUND_FLOOR_ID, 'r1', outline)

    expect(command.type).toBe(SET_ROOF_OUTLINE)
    expect(command.type).toBe('floor/set-roof-outline')
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, roofId: 'r1', outline })
  })

  it('replaces the outline and keeps every other field of the roof', () => {
    const roof = namedRoof('r1')
    const project = projectWithRoofs([roof])

    roofDispatcher(project).dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))

    expect(groundRoof(project)).toEqual({ ...roof, outline: outlineOf(WIDE_MM) })
  })

  it('leaves the other roofs of the floor and the other floors as they were', () => {
    const other = secondRoof()
    const project = projectWithRoofs([boxRoof('r1'), other])
    const upperBefore = project.floors[1]

    roofDispatcher(project).dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))

    expect(groundRoof(project, 'r2')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('stores a clockwise outline counterclockwise', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    const { outline } = clockwiseBoxRoof('r1')

    roofDispatcher(project).dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outline))

    expect(groundRoof(project)?.outline).toEqual(checkedRoof(clockwiseBoxRoof('r1')).outline)
  })

  it('takes back the old outline with one undo and restores the new one with one redo', () => {
    const roof = boxRoof('r1')
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))

    dispatcher.undo()
    expect(groundRoof(project)).toEqual(roof)

    dispatcher.redo()
    expect(groundRoof(project)?.outline).toEqual(outlineOf(WIDE_MM))
  })

  it('keeps the paint key of an edge that left the outline', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    project.paint = { [WEST_PLANE_KEY]: SAGE }
    const paintBefore = project.paint
    const triangle = outlineOf(WIDE_MM).filter((edge) => edge.id !== 'r1-west')

    roofDispatcher(project).dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', triangle))

    expect(project.paint).toBe(paintBefore)
    expect(Object.keys(project.paint)).toEqual([WEST_PLANE_KEY])
  })
})

describe('setRoofOutline as one undo step for a drag', () => {
  it('undoes three commands in a row for one roof back to the first outline', () => {
    const roof = boxRoof('r1')
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)

    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDER_MM)))
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDEST_MM)))
    expect(groundRoof(project)?.outline).toEqual(outlineOf(WIDEST_MM))

    dispatcher.undo()
    expect(groundRoof(project)).toEqual(roof)

    dispatcher.redo()
    expect(groundRoof(project)?.outline).toEqual(outlineOf(WIDEST_MM))
  })

  it('starts a new step for a command on another roof', () => {
    const project = projectWithRoofs([boxRoof('r1'), secondRoof()])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r2', secondRoof(WIDE_MM).outline))

    dispatcher.undo()

    expect(groundRoof(project, 'r1')?.outline).toEqual(outlineOf(WIDE_MM))
    expect(groundRoof(project, 'r2')?.outline).toEqual(secondRoof().outline)
  })

  it('starts a new step for a roof with the same id on another floor', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    const upper = project.floors[1]
    if (!upper) throw new Error('The project has an upper floor')
    project.floors[1] = { ...upper, roofs: [boxRoof('r1')] }
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))
    dispatcher.dispatch(setRoofOutline(UPPER_FLOOR_ID, 'r1', outlineOf(WIDER_MM)))

    dispatcher.undo()

    expect(groundRoof(project)?.outline).toEqual(outlineOf(WIDE_MM))
    expect(project.floors[1]?.roofs?.[0]).toEqual(boxRoof('r1'))
  })

  it('starts a new step after a command of another type in between', () => {
    const project = projectWithRoofs([boxRoof('r1'), secondRoof()])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM)))
    dispatcher.dispatch(removeRoof(GROUND_FLOOR_ID, 'r2'))
    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDER_MM)))

    dispatcher.undo()

    expect(groundRoof(project)?.outline).toEqual(outlineOf(WIDE_MM))
  })

  it('does not merge with a command of another type that names the same floor and roof', () => {
    const edit = setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineOf(WIDE_MM))

    expect(edit.coalesceWith?.(removeRoof(GROUND_FLOOR_ID, 'r1'))).toBeNull()
  })
})

describe('setRoofOutline when the outline does not fit', () => {
  it.each([
    {
      label: 'an outline that is not convex',
      outline: dentedOutline(),
      rule: 'loop/convex',
      message: /convex/i,
    },
    {
      label: 'a colon in an edge id',
      outline: outlineWithEdgeId('r1:west'),
      rule: 'roof/id-separator',
      message: /Roof and edge ids must not contain a colon/,
    },
    {
      label: 'a footprint that leaves the supported extent',
      outline: outlineEndingShortOfExtent(-CLEARANCE_MM),
      rule: 'roof/supported-extent',
      message: /extent/i,
    },
  ])('rejects and changes nothing for $label', ({ outline, rule, message }) => {
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofOutline(GROUND_FLOOR_ID, 'r1', outline),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })

  it('accepts an outline whose footprint ends just inside the supported extent', () => {
    const project = projectWithRoofs([boxRoof('r1')])

    roofDispatcher(project).dispatch(
      setRoofOutline(GROUND_FLOOR_ID, 'r1', outlineEndingShortOfExtent(CLEARANCE_MM)),
    )

    expect(groundRoof(project)?.outline).toEqual(outlineEndingShortOfExtent(CLEARANCE_MM))
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      roofId: 'r1',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a roof id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      roofId: 'r9',
      rule: 'roof/not-on-floor',
      message: /Roof r9 is not on floor/,
    },
    {
      label: 'a roof id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      roofId: 'r1',
      rule: 'roof/not-on-floor',
      message: /Roof r1 is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, roofId, rule, message }) => {
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofOutline(floorId, roofId, outlineOf(WIDE_MM)),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
