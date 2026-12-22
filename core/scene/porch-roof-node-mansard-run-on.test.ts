import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { createPorch } from '../porch/create-porch'
import { createRoof } from '../roof/create-roof'
import { runOnsOf } from '../roof/porch-run-on-test-support'
import { roofOfPorchBeside } from './porch-roof-node-test-support'
import { projectOf } from './porch-reuse-test-support'
import type { RoofSceneNode } from './roof-scene-node'

const HOUSE_WIDTH_MM = 6000
const HOUSE_DEPTH_MM = 4000
const PORCH_DEPTH_MM = 2000
const PORCH_PLATE_HEIGHT_MM = 2200
const PORCH_DECK_DROP_MM = 150
const PORCH_PITCH = 3
const PORCH_OVERHANG_MM = 300
const BREAK_HEIGHT_MM = 600
const BREAK_LINE_HEIGHT_MM = PORCH_PLATE_HEIGHT_MM + BREAK_HEIGHT_MM
const INSET_OF_THE_BREAK_MM = 200
const RUN_ON_PAST_THE_WALL_MM = 200
const FIRST_BREAK_END_MM = -PORCH_DEPTH_MM + INSET_OF_THE_BREAK_MM
const LINE_TOLERANCE_MM = 1

interface Span {
  from: number
  to: number
}

const HOUSE: Roof = createRoof({
  id: 'house',
  edges: [
    { id: 'south', start: { x: 0, y: 0 } },
    { id: 'east', start: { x: HOUSE_WIDTH_MM, y: 0 } },
    { id: 'north', start: { x: HOUSE_WIDTH_MM, y: HOUSE_DEPTH_MM } },
    { id: 'west', start: { x: 0, y: HOUSE_DEPTH_MM } },
  ],
  pitch: 0.5,
  overhang: 400,
  rakeOverhang: 300,
  plateHeight: 2700,
})

const PORCH: Porch = createPorch({
  id: 'porch',
  edges: [
    { id: 'south', start: { x: -PORCH_DEPTH_MM, y: -PORCH_DEPTH_MM } },
    { id: 'east-end', start: { x: HOUSE_WIDTH_MM, y: -PORCH_DEPTH_MM } },
    { id: 'south-wall', start: { x: HOUSE_WIDTH_MM, y: 0 }, kind: 'attached' },
    { id: 'west-wall', start: { x: 0, y: 0 }, kind: 'attached' },
    { id: 'north-end', start: { x: 0, y: HOUSE_DEPTH_MM } },
    { id: 'west', start: { x: -PORCH_DEPTH_MM, y: HOUSE_DEPTH_MM } },
  ],
  deckDrop: PORCH_DECK_DROP_MM,
  plateHeight: PORCH_PLATE_HEIGHT_MM,
  roof: {
    pitch: PORCH_PITCH,
    overhang: PORCH_OVERHANG_MM,
    profile: { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0 }] },
  },
})

function breakLinesAt(roof: RoofSceneNode, axis: 'x' | 'y', coordinate: number): Span[] {
  const along = axis === 'x' ? 'y' : 'x'
  return roof.lines
    .filter(
      ({ kind, from, to }) =>
        kind === 'break' &&
        Math.abs(from[axis] - coordinate) <= LINE_TOLERANCE_MM &&
        Math.abs(to[axis] - coordinate) <= LINE_TOLERANCE_MM &&
        Math.abs(from.height - BREAK_LINE_HEIGHT_MM) <= LINE_TOLERANCE_MM &&
        Math.abs(to.height - BREAK_LINE_HEIGHT_MM) <= LINE_TOLERANCE_MM,
    )
    .map(({ from, to }) => ({
      from: Math.min(from[along], to[along]),
      to: Math.max(from[along], to[along]),
    }))
}

function unionOf(spans: Span[]): Span[] {
  const merged: Span[] = []
  for (const span of [...spans].sort((first, second) => first.from - second.from)) {
    const last = merged[merged.length - 1]
    if (last !== undefined && span.from <= last.to + LINE_TOLERANCE_MM) {
      last.to = Math.max(last.to, span.to)
    } else {
      merged.push({ ...span })
    }
  }
  return merged
}

describe('the break lines of a mansard porch whose roof runs on past the wall of a house', () => {
  const project = projectOf([HOUSE], [PORCH])

  it('belongs to a porch with at least one run-on body', () => {
    expect(runOnsOf(project, PORCH).length).toBeGreaterThan(0)
  })

  it.each([
    { end: 'east end', axis: 'x' as const, coordinate: HOUSE_WIDTH_MM - INSET_OF_THE_BREAK_MM },
    { end: 'north end', axis: 'y' as const, coordinate: HOUSE_DEPTH_MM - INSET_OF_THE_BREAK_MM },
  ])('runs on past the wall along the $end', ({ axis, coordinate }) => {
    const roof = roofOfPorchBeside([HOUSE], PORCH)

    const covered = unionOf(breakLinesAt(roof, axis, coordinate))

    expect(covered).toHaveLength(1)
    expect(Math.abs((covered[0]?.from ?? NaN) - FIRST_BREAK_END_MM)).toBeLessThanOrEqual(
      LINE_TOLERANCE_MM,
    )
    expect(Math.abs((covered[0]?.to ?? NaN) - RUN_ON_PAST_THE_WALL_MM)).toBeLessThanOrEqual(
      LINE_TOLERANCE_MM,
    )
  })
})
