import { describe, expect, it } from 'vitest'
import type { Roof, RoofLine } from '../index'
import {
  geometryOf,
  gutteredGableRoof,
  gutteredHipRoof,
  HOUSE_GUTTER,
  hipRoofWithGutters,
  withoutGutter,
} from './roof-gutter-samples-test-support'
import { isSameLineSet, type PlanLine } from './roof-samples-test-support'

/** The height of the roof surface at the back of a 200 mm trough. */
const BACK_HEIGHT_MM = 2900

function backLine(from: [number, number], to: [number, number]): PlanLine {
  return {
    from: { x: from[0], y: from[1], height: BACK_HEIGHT_MM },
    to: { x: to[0], y: to[1], height: BACK_HEIGHT_MM },
  }
}

const SOUTH_BACK = backLine([-200, -200], [10200, -200])
const HIP_BACKS: PlanLine[] = [
  SOUTH_BACK,
  backLine([10200, -200], [10200, 8200]),
  backLine([10200, 8200], [-200, 8200]),
  backLine([-200, 8200], [-200, -200]),
]
const GABLE_BACKS: PlanLine[] = [
  backLine([-300, -200], [10300, -200]),
  backLine([-300, 8200], [10300, 8200]),
]

interface Case {
  form: string
  roof: Roof
  backs: PlanLine[]
}

const CASES: Case[] = [
  { form: 'a hip roof with a gutter on every eave', roof: gutteredHipRoof(), backs: HIP_BACKS },
  { form: 'a gable roof', roof: gutteredGableRoof(), backs: GABLE_BACKS },
  {
    form: 'a hip roof with a gutter on the south eave alone',
    roof: hipRoofWithGutters({ south: HOUSE_GUTTER }),
    backs: [SOUTH_BACK],
  },
]

function isGutterLine(line: RoofLine): boolean {
  return String(line.kind) === 'gutter'
}

describe('the lines of a roof with a box gutter', () => {
  it.each(CASES)(
    'adds a line along the back of each trough of $form, and changes no other line',
    ({ roof, backs }) => {
      const plain = geometryOf(withoutGutter(roof))

      const { lines } = geometryOf(roof)

      const added = lines.filter(isGutterLine)
      expect(isSameLineSet(added, backs), JSON.stringify(added)).toBe(true)
      expect(lines.filter((line) => !isGutterLine(line))).toEqual(plain.lines)
      expect(plain.lines.filter(isGutterLine)).toEqual([])
    },
  )
})
