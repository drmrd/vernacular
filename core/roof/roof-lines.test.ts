import { describe, expect, it } from 'vitest'
import { roofBody } from './roof-body'
import { roofLines, type RoofLineKind } from './roof-lines'
import {
  GABLE_KINDS,
  isSameLineSet,
  SHED_KINDS,
  sampleRoof,
  type PlanLine,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

function linesOf(roof = sampleRoof()) {
  return roofLines(roofBody(roof, FLOOR))
}

function ofKind(lines: ReturnType<typeof linesOf>, kind: RoofLineKind): PlanLine[] {
  return lines.filter((line) => line.kind === kind)
}

function between(
  from: [x: number, y: number, height: number],
  to: [x: number, y: number, height: number],
): PlanLine {
  return {
    from: { x: from[0], y: from[1], height: from[2] },
    to: { x: to[0], y: to[1], height: to[2] },
  }
}

describe('roofLines', () => {
  it('runs the eaves of a hip roof around the footprint at the plate height less the drop', () => {
    const eaves = ofKind(linesOf(), 'eave')

    expect(
      isSameLineSet(eaves, [
        between([-400, -400, 2500], [10400, -400, 2500]),
        between([10400, -400, 2500], [10400, 6400, 2500]),
        between([10400, 6400, 2500], [-400, 6400, 2500]),
        between([-400, 6400, 2500], [-400, -400, 2500]),
      ]),
    ).toBe(true)
  })

  it('gives a hip roof one ridge as long as the length less the width', () => {
    const ridges = ofKind(linesOf(), 'ridge')

    expect(isSameLineSet(ridges, [between([3000, 3000, 4200], [7000, 3000, 4200])])).toBe(true)
  })

  it('runs a hip from each footprint corner of a hip roof to the end of the ridge', () => {
    const hips = ofKind(linesOf(), 'hip')

    expect(
      isSameLineSet(hips, [
        between([-400, -400, 2500], [3000, 3000, 4200]),
        between([10400, -400, 2500], [7000, 3000, 4200]),
        between([10400, 6400, 2500], [7000, 3000, 4200]),
        between([-400, 6400, 2500], [3000, 3000, 4200]),
      ]),
    ).toBe(true)
  })

  it('lists nine lines for a hip roof, each crease once', () => {
    expect(linesOf()).toHaveLength(9)
  })

  it('gives a gable roof two eaves, one ridge over the rake overhang, and four rakes', () => {
    const lines = linesOf(sampleRoof(GABLE_KINDS))

    expect(lines).toHaveLength(7)
    expect(ofKind(lines, 'eave')).toHaveLength(2)
    expect(
      isSameLineSet(ofKind(lines, 'ridge'), [between([-300, 3000, 4200], [10300, 3000, 4200])]),
    ).toBe(true)
    expect(ofKind(lines, 'rake')).toHaveLength(4)
    expect(
      isSameLineSet(ofKind(lines, 'rake'), [
        between([10300, -400, 2500], [10300, 3000, 4200]),
        between([10300, 3000, 4200], [10300, 6400, 2500]),
        between([-300, 6400, 2500], [-300, 3000, 4200]),
        between([-300, 3000, 4200], [-300, -400, 2500]),
      ]),
    ).toBe(true)
  })

  it('gives a shed roof against a wall an eave, two rakes, and an abutment with no crease', () => {
    const lines = linesOf(sampleRoof({ ...SHED_KINDS, north: 'abutting' }))

    expect(lines).toHaveLength(4)
    expect(
      isSameLineSet(ofKind(lines, 'eave'), [between([-300, -400, 2500], [10300, -400, 2500])]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'rake'), [
        between([10300, -400, 2500], [10300, 6000, 5700]),
        between([-300, 6000, 5700], [-300, -400, 2500]),
      ]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'abutment'), [between([-300, 6000, 5700], [10300, 6000, 5700])]),
    ).toBe(true)
  })

  it('gives a square roof four eaves and four hips meeting at a point, with no ridge', () => {
    const square = sampleRoof(undefined, {
      overhang: 0,
      outline: [
        { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
        { id: 'east', start: { x: 6000, y: 0 }, kind: 'eave' },
        { id: 'north', start: { x: 6000, y: 6000 }, kind: 'eave' },
        { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
      ],
    })

    const lines = linesOf(square)

    expect(ofKind(lines, 'eave')).toHaveLength(4)
    expect(ofKind(lines, 'ridge')).toHaveLength(0)
    expect(
      isSameLineSet(ofKind(lines, 'hip'), [
        between([0, 0, 2700], [3000, 3000, 4200]),
        between([6000, 0, 2700], [3000, 3000, 4200]),
        between([6000, 6000, 2700], [3000, 3000, 4200]),
        between([0, 6000, 2700], [3000, 3000, 4200]),
      ]),
    ).toBe(true)
  })

  it('finds no valley in a single roof body', () => {
    const samples = [
      sampleRoof(),
      sampleRoof(GABLE_KINDS),
      sampleRoof(SHED_KINDS),
      sampleRoof({ ...SHED_KINDS, north: 'abutting' }),
    ]

    for (const roof of samples) {
      expect(ofKind(linesOf(roof), 'valley')).toHaveLength(0)
    }
  })
})
