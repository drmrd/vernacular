import { describe, expect, it } from 'vitest'

import { wallFaceOffsets, wallFootprints } from '../index'
import {
  ORIGIN,
  THICK,
  THIN,
  at,
  laidOut,
  linesBeside,
  polar,
  rounded,
  startOfWallAt,
} from './wall-face-offsets-test-support'

describe('wallFaceOffsets at the faces', () => {
  it('gives the footprint corners where every miter is inside the limit', () => {
    const { graph, thickness } = laidOut([
      { id: 'south', start: ORIGIN, end: at(4000, 0), thickness: 231 },
      { id: 'east', start: at(4000, 0), end: at(4000, 3000), thickness: THIN },
      { id: 'north', start: at(4000, 3000), end: at(0, 3000), thickness: 231 },
      { id: 'west', start: at(0, 3000), end: ORIGIN, thickness: THIN },
      { id: 'middle', start: at(2000, 0), end: at(2000, 3000), thickness: THIN },
    ])

    expect(wallFaceOffsets(graph, thickness, 0).map(rounded)).toEqual(
      wallFootprints(graph, thickness).map(rounded),
    )
  })
})

describe('wallFaceOffsets at a right angle', () => {
  it.each([
    { distanceMm: 0, half: 57 },
    { distanceMm: 53, half: 110 },
  ])('miters both lines of a corner $distanceMm mm out', ({ distanceMm, half }) => {
    const lines = linesBeside(
      [
        { id: 'east', start: ORIGIN, end: at(1000, 0), thickness: THIN },
        { id: 'north', start: ORIGIN, end: at(0, 1000), thickness: THIN },
      ],
      distanceMm,
    )

    expect(lines('east', at(1000, 0))).toEqual({
      aPlus: at(half, half),
      aMinus: at(-half, -half),
      bPlus: at(1000, half),
      bMinus: at(1000, -half),
    })
    expect(lines('north', at(0, 1000))).toEqual({
      aPlus: at(-half, -half),
      aMinus: at(half, half),
      bPlus: at(-half, 1000),
      bMinus: at(half, 1000),
    })
  })
})

describe('wallFaceOffsets at an acute corner of unequal walls', () => {
  it.each([
    { distanceMm: 0, half: 57, deep: 115.5, inside: 166.3, outside: 100.5, deepAlong: 132.5 },
    { distanceMm: 53, half: 110, deep: 168.5, inside: 258.1, outside: 131.1, deepAlong: 224.3 },
  ])(
    'ends both lines of the thin wall on the near face of the thick one, $distanceMm mm out',
    ({ distanceMm, half, deep, inside, outside, deepAlong }) => {
      const start = startOfWallAt(
        [
          { id: 'level', start: ORIGIN, end: polar(0), thickness: THIN },
          { id: 'raised', start: ORIGIN, end: polar(60), thickness: 231 },
        ],
        distanceMm,
      )

      expect(start('level', 0)).toEqual({
        left: { along: inside, across: half },
        right: { along: outside, across: -half },
      })
      expect(start('raised', 60)).toEqual({
        left: { along: 0, across: deep },
        right: { along: deepAlong, across: -deep },
      })
    },
  )
})

describe('wallFaceOffsets beside a thick wall', () => {
  const partition = { id: 'partition', start: ORIGIN, end: at(1000, 0), thickness: THIN }
  const distances = [
    { distanceMm: 0, thick: 250, thin: 57 },
    { distanceMm: 53, thick: 303, thin: 110 },
  ]

  it.each(distances)(
    'starts a partition on the face of the wall it tees into, $distanceMm mm out',
    ({ distanceMm, thick, thin }) => {
      const through = { id: 'through', start: at(0, -1000), end: at(0, 1000), thickness: THICK }
      const lines = linesBeside([through, partition], distanceMm)

      expect(lines('partition', at(1000, 0))).toEqual({
        aPlus: at(thick, thin),
        aMinus: at(thick, -thin),
        bPlus: at(1000, thin),
        bMinus: at(1000, -thin),
      })
      expect(lines('through', at(0, 1000))).toEqual({
        aPlus: at(-thick, 0),
        aMinus: at(thick, thin),
        bPlus: at(-thick, 1000),
        bMinus: at(thick, 1000),
      })
      expect(lines('through', at(0, -1000))).toEqual({
        aPlus: at(-thick, -1000),
        aMinus: at(thick, -1000),
        bPlus: at(-thick, 0),
        bMinus: at(thick, -thin),
      })
    },
  )

  it.each(distances)(
    'miters both lines of a corner with a thin wall, $distanceMm mm out',
    ({ distanceMm, thick, thin }) => {
      const side = { id: 'side', start: at(0, -1000), end: ORIGIN, thickness: THICK }
      const lines = linesBeside([side, partition], distanceMm)

      expect(lines('partition', at(1000, 0))).toEqual({
        aPlus: at(-thick, thin),
        aMinus: at(thick, -thin),
        bPlus: at(1000, thin),
        bMinus: at(1000, -thin),
      })
      expect(lines('side', at(0, -1000))).toEqual({
        aPlus: at(-thick, -1000),
        aMinus: at(thick, -1000),
        bPlus: at(-thick, thin),
        bMinus: at(thick, -thin),
      })
    },
  )
})

describe('wallFaceOffsets at an obtuse corner of a thin wall on a thick one', () => {
  it.each([
    { distanceMm: 0, deep: 250, half: 57, along: 244.3, deepAlong: -21.3 },
    { distanceMm: 53, deep: 303, half: 110, along: 282.9, deepAlong: 17.2 },
  ])(
    'miters both lines of walls 108 degrees apart, $distanceMm mm out',
    ({ distanceMm, deep, half, along, deepAlong }) => {
      const thick = { id: 'deep', start: ORIGIN, end: polar(0), thickness: THICK }
      const thin = { id: 'slight', start: ORIGIN, end: polar(108), thickness: THIN }
      const start = startOfWallAt([thick, thin], distanceMm)

      expect(start('deep', 0)).toEqual({
        left: { along: deepAlong, across: deep },
        right: { along: -deepAlong, across: -deep },
      })
      expect(start('slight', 108)).toEqual({
        left: { along: -along, across: half },
        right: { along, across: -half },
      })
    },
  )
})

describe('wallFaceOffsets in a wedge past the miter limit', () => {
  it.each([
    { distanceMm: 0, half: 57, crossing: 323.3 },
    { distanceMm: 53, half: 110, crossing: 623.8 },
  ])(
    'starts two walls 20 degrees apart at the crossing inside, $distanceMm mm out',
    ({ distanceMm, half, crossing }) => {
      const start = startOfWallAt(
        [
          { id: 'level', start: ORIGIN, end: polar(0), thickness: THIN },
          { id: 'raised', start: ORIGIN, end: polar(20), thickness: THIN },
        ],
        distanceMm,
      )

      expect(start('level', 0)).toEqual({
        left: { along: crossing, across: half },
        right: { along: 0, across: -half },
      })
      expect(start('raised', 20)).toEqual({
        left: { along: 0, across: half },
        right: { along: crossing, across: -half },
      })
    },
  )

  it.each([
    {
      thickness: THICK,
      degrees: 150,
      distanceMm: 0,
      deep: 250,
      half: 57,
      outer: 32.9,
      inner: 32.9,
    },
    {
      thickness: THICK,
      degrees: 150,
      distanceMm: 53,
      deep: 303,
      half: 110,
      outer: 32.9,
      inner: 63.5,
    },
    { thickness: 231, degrees: 175, distanceMm: 0, deep: 115.5, half: 57, outer: 5, inner: 5 },
    { thickness: 231, degrees: 175, distanceMm: 53, deep: 168.5, half: 110, outer: 5, inner: 9.6 },
  ])(
    'starts a thin wall $degrees degrees from a $thickness mm wall on the end of that wall, $distanceMm mm out',
    ({ thickness, degrees, distanceMm, deep, half, outer, inner }) => {
      const thick = { id: 'deep', start: ORIGIN, end: polar(0), thickness }
      const thin = { id: 'slight', start: ORIGIN, end: polar(degrees), thickness: THIN }
      const start = startOfWallAt([thick, thin], distanceMm)

      expect(start('deep', 0)).toEqual({
        left: { along: 0, across: deep },
        right: { along: 0, across: -deep },
      })
      expect(start('slight', degrees)).toEqual({
        left: { along: -outer, across: half },
        right: { along: inner, across: -half },
      })
    },
  )

  it.each([
    { distanceMm: 0, deep: 250, half: 57, outer: 32.9, inner: 32.9 },
    { distanceMm: 53, deep: 303, half: 110, outer: 32.9, inner: 63.5 },
  ])(
    'starts a thin wall on the end of the thick wall counterclockwise of it, $distanceMm mm out',
    ({ distanceMm, deep, half, outer, inner }) => {
      const thin = { id: 'slight', start: ORIGIN, end: polar(0), thickness: THIN }
      const thick = { id: 'deep', start: ORIGIN, end: polar(150), thickness: THICK }
      const start = startOfWallAt([thin, thick], distanceMm)

      expect(start('slight', 0)).toEqual({
        left: { along: inner, across: half },
        right: { along: -outer, across: -half },
      })
      expect(start('deep', 150)).toEqual({
        left: { along: 0, across: deep },
        right: { along: 0, across: -deep },
      })
    },
  )
})

describe('wallFaceOffsets where no miter applies', () => {
  it('squares a free end and two walls in line', () => {
    const lines = linesBeside(
      [
        { id: 'west', start: ORIGIN, end: at(1000, 0), thickness: THIN },
        { id: 'east', start: at(1000, 0), end: at(2000, 0), thickness: THIN },
      ],
      53,
    )

    expect(lines('west', ORIGIN)).toEqual({
      aPlus: at(0, 110),
      aMinus: at(0, -110),
      bPlus: at(1000, 110),
      bMinus: at(1000, -110),
    })
    expect(lines('east', at(2000, 0))).toEqual({
      aPlus: at(1000, 110),
      aMinus: at(1000, -110),
      bPlus: at(2000, 110),
      bMinus: at(2000, -110),
    })
  })

  it('leaves an edge from a junction to itself at the junction', () => {
    const graph = {
      vertices: [ORIGIN, at(1000, 0)],
      edges: [
        { a: 0, b: 0, wallId: 'loop' },
        { a: 0, b: 1, wallId: 'wall' },
      ],
    }

    const [loop] = wallFaceOffsets(graph, [THIN, THIN], 53)

    expect(loop).toEqual({ aPlus: ORIGIN, aMinus: ORIGIN, bPlus: ORIGIN, bMinus: ORIGIN })
  })
})
