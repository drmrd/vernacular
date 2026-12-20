import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { CORNER_TOOLS, RECTANGLE_TOOLS } from './corner-tools-test-support'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
} from './roof/roof-tool-plan-test-support'
import { turned, turnedRectangleWalls } from './roof/roof-tool-test-support'

// Open ground south of the invented house, where nothing snaps.
const FIRST: Point = { x: 1000, y: -3000 }
const BY_ARROWS: Point = { x: 3000, y: -5000 }
const BY_POINTER: Point = { x: 7000, y: -6500 }
const ELSEWHERE: Point = { x: 5000, y: -7000 }
// 50 mm south of the front face, which lies on y = -100, and the point it snaps to.
const NEAR_THE_FACE: Point = { x: 3000, y: -150 }
const ON_THE_FACE: Point = { x: 3000, y: -100 }
// The nearest step of the candidate that still has to snap to that point.
const STEP_NEAR_THE_FACE: Point = { x: 3000, y: -200 }
// 110 mm south of the face and 163 mm from the corner of the house at (-100, -100), so it snaps to
// the side of the face. The house corner lies within reach of the snapped point, 120 mm from it,
// so a second snap would take that corner.
const BESIDE_THE_HOUSE_CORNER: Point = { x: 20, y: -210 }
const ON_THE_FACE_BESIDE_IT: Point = { x: 20, y: -100 }
const TURNED_DEGREES = 30

function offset({ x, y }: Point, dx: number, dy: number): Point {
  return { x: x + dx, y: y + dy }
}

/** The rectangle between two corners with its sides along the walls of the turned house. */
function turnedRectangle(first: Point, second: Point): Point[] {
  const a = turned(first, -TURNED_DEGREES)
  const b = turned(second, -TURNED_DEGREES)
  return inMillimeters(
    [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }].map((corner) => turned(corner, TURNED_DEGREES)),
  )
}

describe('a pointer move', () => {
  it.each(RECTANGLE_TOOLS)(
    'after arrow keys makes Enter draw to the pointer, where the outline ends, with $label',
    async ({ mount }) => {
      const mounted = await mount()
      await nudgeCandidateBy(FIRST.x, FIRST.y)
      await press('Enter')
      await nudgeCandidateBy(BY_ARROWS.x - FIRST.x, BY_ARROWS.y - FIRST.y)
      mounted.moveTo(BY_POINTER)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
        axisRectangle(FIRST, BY_POINTER),
      )

      await press('Enter')

      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, BY_POINTER)])
    },
  )

  it.each(CORNER_TOOLS)(
    'before any corner makes Enter set the first one at the pointer with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      mounted.moveTo(FIRST)

      await press('Enter')

      mounted.moveTo(ELSEWHERE)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, ELSEWHERE))
    },
  )

  it.each(CORNER_TOOLS)(
    'near a wall face makes the next arrow key step from the snapped corner with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      mounted.pressAt(FIRST)
      mounted.moveTo(NEAR_THE_FACE)

      await press('ArrowRight')

      const stepped = offset(ON_THE_FACE, 100, 0)
      expect(liveRegionText()).toBe('Candidate at 3100, -100')
      expect(mounted.candidate()).toEqual(stepped)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, stepped))
    },
  )

  it.each(CORNER_TOOLS)(
    'near a wall face shows the candidate on the snapped corner and says no position with $label',
    async ({ mount }) => {
      const mounted = await mount()

      mounted.moveTo(NEAR_THE_FACE)

      expect(mounted.candidate()).toEqual(ON_THE_FACE)
      expect(liveRegionText()).not.toMatch(/^Candidate at/)
    },
  )

  it.each(RECTANGLE_TOOLS)(
    'and Enter at each corner draw what presses there draw with $label',
    async ({ mount }) => {
      const mounted = await mount({ walls: turnedRectangleWalls(TURNED_DEGREES) })
      const first = turned(BESIDE_THE_HOUSE_CORNER, TURNED_DEGREES)
      const second = turned(BY_ARROWS, TURNED_DEGREES)
      mounted.pressAt(first)
      mounted.pressAt(second)
      const byPresses = mounted.drawn()
      expect(byPresses).toEqual([
        turnedRectangle(turned(ON_THE_FACE_BESIDE_IT, TURNED_DEGREES), second),
      ])
      act(() => mounted.session.undo())

      mounted.moveTo(first)
      await press('Enter')
      mounted.moveTo(second)
      await press('Enter')

      expect(mounted.drawn()).toEqual(byPresses)
    },
  )
})

describe('an arrow key after a pointer move', () => {
  it.each(CORNER_TOOLS)(
    'holds the outline on the candidate while the pointer moves by no distance with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      mounted.pressAt(FIRST)
      mounted.moveTo(BY_POINTER)
      await press('ArrowRight')
      const stepped = offset(BY_POINTER, 100, 0)

      mounted.moveTo(BY_POINTER)

      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, stepped))
      await press('ArrowRight')
      expect(mounted.candidate()).toEqual(offset(stepped, 100, 0))
    },
  )

  it.each(CORNER_TOOLS)(
    'gives the outline back to the pointer at its next move with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      mounted.pressAt(FIRST)
      mounted.moveTo(BY_POINTER)
      await press('ArrowRight')

      mounted.moveTo(ELSEWHERE)

      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, ELSEWHERE))
      await press('ArrowRight')
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
        outlineTo(FIRST, offset(ELSEWHERE, 100, 0)),
      )
    },
  )
})

describe('a press with no pointer move', () => {
  it.each(CORNER_TOOLS)(
    'near a wall face makes the next arrow key step from the snapped corner with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      mounted.tapAt(NEAR_THE_FACE)

      await nudgeCandidateBy(2000, -2000)

      const stepped = offset(ON_THE_FACE, 2000, -2000)
      expect(liveRegionText()).toBe('Candidate at 5000, -2100')
      expect(mounted.candidate()).toEqual(stepped)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(ON_THE_FACE, stepped))
    },
  )

  it.each(RECTANGLE_TOOLS)(
    'that draws the shape makes the next Enter start from the corner pressed with $label',
    async ({ mount }) => {
      const mounted = await mount()
      mounted.tapAt(FIRST)
      mounted.tapAt(BY_ARROWS)
      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, BY_ARROWS)])

      await press('Enter')

      await nudgeCandidateBy(2000, -2000)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
        axisRectangle(BY_ARROWS, offset(BY_ARROWS, 2000, -2000)),
      )
    },
  )

  it.each(RECTANGLE_TOOLS)(
    'beside a corner of a turned house keeps its point and direction for Enter with $label',
    async ({ mount }) => {
      const mounted = await mount({ walls: turnedRectangleWalls(TURNED_DEGREES) })
      mounted.tapAt(turned(BY_ARROWS, TURNED_DEGREES))
      mounted.tapAt(turned(BESIDE_THE_HOUSE_CORNER, TURNED_DEGREES))
      expect(mounted.drawn()).toHaveLength(1)

      await press('Enter')

      await nudgeCandidateBy(-2000, -2000)
      const set = turned(ON_THE_FACE_BESIDE_IT, TURNED_DEGREES)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
        turnedRectangle(set, offset(set, -2000, -2000)),
      )
    },
  )
})

describe('an Enter near a wall face', () => {
  it.each(CORNER_TOOLS)(
    'leaves the candidate on the snapped corner it set, where the arrow keys start, with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      await nudgeCandidateBy(STEP_NEAR_THE_FACE.x, STEP_NEAR_THE_FACE.y)

      await press('Enter')

      expect(mounted.candidate()).toEqual(ON_THE_FACE)
      await nudgeCandidateBy(2000, -2000)
      const stepped = offset(ON_THE_FACE, 2000, -2000)
      expect(liveRegionText()).toBe('Candidate at 5000, -2100')
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(ON_THE_FACE, stepped))
    },
  )

  it.each(RECTANGLE_TOOLS)(
    'that draws the shape leaves the candidate on its second corner with $label',
    async ({ mount }) => {
      const mounted = await mount()
      await nudgeCandidateBy(FIRST.x, FIRST.y)
      await press('Enter')
      await nudgeCandidateBy(STEP_NEAR_THE_FACE.x - FIRST.x, STEP_NEAR_THE_FACE.y - FIRST.y)

      await press('Enter')

      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, ON_THE_FACE)])
      expect(mounted.candidate()).toEqual(ON_THE_FACE)
    },
  )
})
