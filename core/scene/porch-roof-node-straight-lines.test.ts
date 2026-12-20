import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import {
  bayAndArmPorch,
  entryBayPorch,
  insideCornerPorch,
  teePorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import {
  fourSidedPorchWithGap,
  mirroredPorch,
} from '../porch/porch-straight-eave-samples-test-support'
import {
  between,
  expectSameLinesByKind,
  hasLine,
  ofKind,
} from '../roof/joined-roof-lines-test-support'
import type { RoofPoint } from '../roof/roof-body'
import type { RoofLine } from '../roof/roof-lines'
import { roofOfAlonePorch } from './porch-roof-node-test-support'

const NEAR_MM = 1
const PARALLEL_TOLERANCE = 1e-6

const SAMPLES: readonly [string, Porch][] = [
  ['the wrap-around porch', wrapAroundPorch()],
  ['the three-sided porch', threeSidedPorch()],
  ['the porch with one inside corner', insideCornerPorch()],
  ['the entry bay porch', entryBayPorch()],
  ['the T porch with its east end at 7000', teePorch(7000)],
  ['the T porch with its east end at 8000', teePorch(8000)],
  ['the T porch with its east end at 12000', teePorch(12_000)],
  ['the bay and arm porch with the bay at 3000', bayAndArmPorch(3000)],
  ['the four-sided porch with a gap', fourSidedPorchWithGap()],
]

function nearPoint(a: RoofPoint, b: RoofPoint): boolean {
  return (
    Math.abs(a.x - b.x) <= NEAR_MM &&
    Math.abs(a.y - b.y) <= NEAR_MM &&
    Math.abs(a.height - b.height) <= NEAR_MM
  )
}

function directionOf({ from, to }: RoofLine): [number, number, number] {
  const length = Math.hypot(to.x - from.x, to.y - from.y, to.height - from.height)
  return [(to.x - from.x) / length, (to.y - from.y) / length, (to.height - from.height) / length]
}

function onOneStraightLine(one: RoofLine, other: RoofLine): boolean {
  const [ax, ay, az] = directionOf(one)
  const [bx, by, bz] = directionOf(other)
  return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < PARALLEL_TOLERANCE
}

/** The lines of one kind that meet end to end on one straight line, as text. */
function brokenStraightLines(lines: readonly RoofLine[]): string[] {
  const text = ({ kind, from, to }: RoofLine) =>
    `${kind} (${from.x}, ${from.y}, ${from.height}) to (${to.x}, ${to.y}, ${to.height})`
  return lines.flatMap((one, index) =>
    lines
      .slice(index + 1)
      .filter(
        (other) =>
          other.kind === one.kind &&
          [one.from, one.to].some((a) => [other.from, other.to].some((b) => nearPoint(a, b))) &&
          onOneStraightLine(one, other),
      )
      .map((other) => `${text(one)} and ${text(other)}`),
  )
}

function mirroredLine({ kind, from, to }: RoofLine): RoofLine {
  return { kind, from: { ...from, x: -from.x }, to: { ...to, x: -to.x } }
}

describe.each(SAMPLES)('the roof lines of %s', (_name, porch) => {
  const roof = roofOfAlonePorch(porch)

  it('never break a straight line into two lines of one kind that meet end to end', () => {
    expect(brokenStraightLines(roof.lines)).toStrictEqual([])
  })

  it('are the mirror image of the lines of the mirror image of the porch', () => {
    const mirrored = roofOfAlonePorch(mirroredPorch(porch))

    expectSameLinesByKind(mirrored.lines, roof.lines.map(mirroredLine))
  })
})

describe('the roof node of a T porch with its east end at 8000', () => {
  const roof = roofOfAlonePorch(teePorch(8000))

  it('has one eave along the whole front, from the west corner to the east corner', () => {
    expect(
      hasLine(ofKind(roof.lines, 'eave'), between([-300, -2300, 2325], [8300, -2300, 2325])),
    ).toBe(true)
  })
})
