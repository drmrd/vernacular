import { describe, expect, it } from 'vitest'

import { ORIGIN, THICK, THIN, at, polar, startOfWallAt } from './wall-face-offsets-test-support'
import type { DrawnWall } from './wall-face-offsets-test-support'

const through = { id: 'through', start: at(-1000, 0), end: at(1000, 0), thickness: THICK }
const thick = { id: 'deep', start: ORIGIN, end: polar(0), thickness: THICK }
const thinAt = (degrees: number) => ({
  id: 'slight',
  start: ORIGIN,
  end: polar(degrees),
  thickness: THIN,
})

describe('wallFaceOffsets beside a partition that tees into a thick wall at a slant', () => {
  it.each([
    { degrees: 45, distanceMm: 0, half: 57, left: 296.6, right: 410.6 },
    { degrees: 45, distanceMm: 53, half: 110, left: 318.5, right: 538.5 },
    { degrees: 135, distanceMm: 0, half: 57, left: 410.6, right: 296.6 },
    { degrees: 135, distanceMm: 53, half: 110, left: 538.5, right: 318.5 },
  ])(
    'starts both lines of a partition at $degrees degrees outside the through wall, $distanceMm mm out',
    ({ degrees, distanceMm, half, left, right }) => {
      const start = startOfWallAt([through, thinAt(degrees)], distanceMm)

      expect(start('slight', degrees)).toEqual({
        left: { along: left, across: half },
        right: { along: right, across: -half },
      })
    },
  )
})

describe('wallFaceOffsets at an acute corner of a thin wall on a thick one', () => {
  it.each([
    { distanceMm: 0, half: 57, outside: 296.6, inside: 410.6, deep: 250, deepInside: 330.6 },
    { distanceMm: 53, half: 110, outside: 318.5, inside: 538.5, deep: 303, deepInside: 458.6 },
  ])(
    'starts both lines of the thin wall on the near face of the thick one, $distanceMm mm out',
    ({ distanceMm, half, outside, inside, deep, deepInside }) => {
      const start = startOfWallAt([thick, thinAt(45)], distanceMm)
      const mirrored = startOfWallAt([thick, thinAt(-45)], distanceMm)

      expect(start('slight', 45)).toEqual({
        left: { along: outside, across: half },
        right: { along: inside, across: -half },
      })
      expect(start('deep', 0)).toEqual({
        left: { along: deepInside, across: deep },
        right: { along: 0, across: -deep },
      })
      expect(mirrored('slight', -45)).toEqual({
        left: { along: inside, across: half },
        right: { along: outside, across: -half },
      })
      expect(mirrored('deep', 0)).toEqual({
        left: { along: 0, across: deep },
        right: { along: deepInside, across: -deep },
      })
    },
  )
})

describe('wallFaceOffsets where no thick wall covers a line', () => {
  it.each([
    { distanceMm: 0, half: 57, inside: 263.9 },
    { distanceMm: 53, half: 110, inside: 327.1 },
  ])(
    'miters both lines of a thin wall 80 degrees from a thick wall, $distanceMm mm out',
    ({ distanceMm, half, inside }) => {
      const start = startOfWallAt([thick, thinAt(80)], distanceMm)

      expect(start('slight', 80)).toEqual({
        left: { along: -inside, across: half },
        right: { along: inside, across: -half },
      })
    },
  )

  it.each([
    { distanceMm: 0, half: 57, cut: 7 },
    { distanceMm: 53, half: 110, cut: 46.2 },
  ])(
    'starts on the end of the thick wall where a third wall leaves that ground open, $distanceMm mm out',
    ({ distanceMm, half, cut }) => {
      const third = { id: 'third', start: ORIGIN, end: polar(270), thickness: THIN }
      const start = startOfWallAt([thick, thinAt(150), third], distanceMm)

      expect(start('slight', 150).right).toEqual({ along: cut, across: -half })
    },
  )
})

describe('wallFaceOffsets where two partitions miter beside a through wall', () => {
  const partition = (degrees: number) => ({
    id: `partition-${degrees}`,
    start: ORIGIN,
    end: polar(degrees),
    thickness: THIN,
  })
  const facingLines = (walls: DrawnWall[], second: number, distanceMm: number) => {
    const start = startOfWallAt(walls, distanceMm)
    return [start('partition-45', 45).left, start(`partition-${second}`, second).right]
  }

  it.each([
    { second: 135, distanceMm: 0, half: 57, along: 57 },
    { second: 135, distanceMm: 53, half: 110, along: 110 },
    { second: 90, distanceMm: 0, half: 57, along: 137.6 },
    { second: 90, distanceMm: 53, half: 110, along: 265.6 },
  ])(
    'keeps the miter of the facing lines of partitions at 45 and $second degrees, $distanceMm mm out',
    ({ second, distanceMm, half, along }) => {
      const walls = [through, partition(45), partition(second)]

      expect(facingLines(walls, second, distanceMm)).toEqual([
        { along, across: half },
        { along, across: -half },
      ])
    },
  )

  it.each([
    { distanceMm: 0, half: 57 },
    { distanceMm: 53, half: 110 },
  ])(
    'keeps the miter of the facing lines where a thin through wall ends short of it, $distanceMm mm out',
    ({ distanceMm, half }) => {
      const walls = [{ ...through, thickness: THIN }, partition(45), partition(135)]

      expect(facingLines(walls, 135, distanceMm)).toEqual([
        { along: half, across: half },
        { along: half, across: -half },
      ])
    },
  )
})

const wallAt = (degrees: number, thickness: number) => ({
  id: `wall-${degrees}`,
  start: ORIGIN,
  end: polar(degrees),
  thickness,
})

describe('wallFaceOffsets at a mitered corner with a thinner wall that ends inside it', () => {
  it.each([
    { distanceMm: 0, half: 115.5, inner: 196.1 },
    { distanceMm: 53, half: 168.5, inner: 324.1 },
  ])(
    'keeps the miter outside the corner of the thick walls, $distanceMm mm out',
    ({ distanceMm, half, inner }) => {
      const walls = [wallAt(0, 231), wallAt(45, THIN), wallAt(90, 231)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-0', 0)).toEqual({
        left: { along: inner, across: half },
        right: { along: -half, across: -half },
      })
      expect(start('wall-90', 90)).toEqual({
        left: { along: -half, across: half },
        right: { along: inner, across: -half },
      })
    },
  )
})

describe('wallFaceOffsets of a thin wall that ends on thicker walls', () => {
  it.each([
    { distanceMm: 0, half: 57, inner: 220.3, outer: 106.3 },
    { distanceMm: 53, half: 110, inner: 348.3, outer: 128.3 },
  ])(
    'starts on both faces of a thick wall between two thin ones, $distanceMm mm out',
    ({ distanceMm, half, inner, outer }) => {
      const walls = [wallAt(0, THIN), wallAt(45, 231), wallAt(90, THIN)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-0', 0)).toEqual({
        left: { along: inner, across: half },
        right: { along: outer, across: -half },
      })
      expect(start('wall-90', 90)).toEqual({
        left: { along: outer, across: half },
        right: { along: inner, across: -half },
      })
    },
  )

  it.each([
    { near: 45, far: 90, distanceMm: 0, half: 57, level: 106.3, along: -278.8, across: 115.5 },
    { near: 45, far: 90, distanceMm: 53, half: 110, level: 128.3, along: -406.8, across: 168.5 },
    { near: 60, far: 150, distanceMm: 0, half: 57, level: 100.5, along: -115.5, across: 115.5 },
    { near: 60, far: 150, distanceMm: 53, half: 110, level: 131.1, along: -168.5, across: 168.5 },
  ])(
    'starts on the near one of thick walls at $near and $far degrees, which keep their miter, $distanceMm mm out',
    ({ near, far, distanceMm, half, level, along, across }) => {
      const walls = [wallAt(0, THIN), wallAt(near, 231), wallAt(far, 231)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-0', 0).right).toEqual({ along: level, across: -half })
      expect(start(`wall-${far}`, far).left).toEqual({ along, across })
    },
  )

  it.each([
    { distanceMm: 0, half: 57, along: 100.5 },
    { distanceMm: 53, half: 110, along: 131.1 },
  ])(
    'starts on the thick wall and not on a thin neighbor, $distanceMm mm out',
    ({ distanceMm, half, along }) => {
      const walls = [wallAt(0, 231), wallAt(10, THIN), wallAt(60, THIN)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-60', 60).left).toEqual({ along, across: half })
    },
  )

  it.each([
    { thick: 90, distanceMm: 0, half: 57, along: 250 },
    { thick: 90, distanceMm: 53, half: 110, along: 303 },
    { thick: -20, distanceMm: 0, half: 57, along: 574.3 },
    { thick: -20, distanceMm: 53, half: 110, along: 583.7 },
  ])(
    'starts on a thick wall at $thick degrees beside a thin one at 45, $distanceMm mm out',
    ({ thick: degrees, distanceMm, half, along }) => {
      const walls = [wallAt(0, THIN), wallAt(45, THIN), wallAt(degrees, THICK)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-0', 0).left).toEqual({ along, across: half })
    },
  )

  it.each([
    { distanceMm: 0, half: 57, along: 164.5 },
    { distanceMm: 53, half: 110, along: 256.3 },
  ])(
    'miters with the thickest wall past two walls that are no thicker, $distanceMm mm out',
    ({ distanceMm, half, along }) => {
      const walls = [wallAt(0, THIN), wallAt(30, 57), wallAt(60, 228), wallAt(90, THIN)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-0', 0)).toEqual({
        left: { along, across: half },
        right: { along: -along, across: -half },
      })
    },
  )
})

describe('wallFaceOffsets where a third wall passes a mitered line', () => {
  it.each([
    { distanceMm: 0, half: 115.5, exit: 238.1 },
    { distanceMm: 53, half: 168.5, exit: 260 },
  ])(
    'moves on past a wall that covers the face ahead of its corner, $distanceMm mm out',
    ({ distanceMm, half, exit }) => {
      const walls = [wallAt(0, THIN), wallAt(90, THICK), wallAt(180, THICK), wallAt(225, 231)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-225', 225).left).toEqual({ along: exit, across: half })
    },
  )
})

describe('wallFaceOffsets where a face starts at the free end of a short wall', () => {
  it.each([
    { offLineMm: 0, distanceMm: 0, across: 225 },
    { offLineMm: 0, distanceMm: 53, across: 278 },
    { offLineMm: 0.0005, distanceMm: 0, across: 225 },
    { offLineMm: 0.0005, distanceMm: 53, across: 278 },
  ])(
    'starts there beside a wall that goes on $offLineMm mm off its line, $distanceMm mm out',
    ({ offLineMm, distanceMm, across }) => {
      const stubEnd = polar(70)
      const walls = [
        wallAt(0, 450),
        { id: 'onward', start: ORIGIN, end: at(-1000, offLineMm), thickness: 450 },
        { id: 'stub', start: ORIGIN, end: at(stubEnd.x * 0.3, stubEnd.y * 0.3), thickness: 450 },
      ]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-0', 0).left).toEqual({ along: 259, across })
    },
  )
})

describe('wallFaceOffsets beside the core of a junction that the plan paints', () => {
  it.each([
    { distanceMm: 0, half: 57, exit: 51.4 },
    { distanceMm: 53, half: 110, exit: 70.6 },
  ])(
    'starts a line where it comes out of the core, $distanceMm mm out',
    ({ distanceMm, half, exit }) => {
      const walls = [wallAt(145, 450), wallAt(200, THIN), wallAt(350, 330)]
      const start = startOfWallAt(walls, distanceMm)

      expect(start('wall-200', 200).left).toEqual({ along: exit, across: half })
    },
  )
})
