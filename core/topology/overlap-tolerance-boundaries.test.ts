import fc from 'fast-check'
import { expect, it } from 'vitest'
import { createWall, drawnWallNote, uncoveredParts, type WallPart } from '../index'

// One percent either side of the 0.001 mm length tolerance.
const justInside = 0.00099
const justOutside = 0.00101

interface Drawing {
  label: string
  existing: readonly WallPart[]
  drawn: WallPart
  exposed: readonly WallPart[]
  note?: string
}

function horizontal(from: number, to: number): WallPart {
  return { start: { x: from, y: 0 }, end: { x: to, y: 0 } }
}

function reversed({ start, end }: WallPart): WallPart {
  return { start: end, end: start }
}

/** The stretch from 0.3 to 0.4 of the wall's length, moved a distance to its left. */
function besideWall({ start, end }: WallPart, offset: number): WallPart {
  const [dx, dy] = [end.x - start.x, end.y - start.y]
  const side = offset / Math.hypot(dx, dy)
  const at = (t: number) => ({ x: start.x + dx * t - dy * side, y: start.y + dy * t + dx * side })
  return { start: at(0.3), end: at(0.4) }
}

it('honors the same overlap boundaries in either direction and drops gaps within tolerance', () => {
  const diagonal = { start: { x: 0, y: 0 }, end: { x: 0.04, y: 0.03 } }
  const [inside, outside] = [besideWall(diagonal, justInside), besideWall(diagonal, justOutside)]
  const existing = horizontal(0.0991, 0.2)
  const sharesLess = horizontal(0, 0.0991 + justInside)
  const sharesMore = horizontal(0, 0.0991 + justOutside)
  const level = horizontal(0, 2.5 / 1024)
  const tilted = { start: { x: 1 / 1024, y: -0.75 / 1024 }, end: { x: 3 / 1024, y: 0.75 / 1024 } }
  const narrowGap = [horizontal(0, 0.064), horizontal(0.0645, 0.128)]
  const openGap = [horizontal(0, 0.064), horizontal(0.0655, 0.128)]
  const cases: Drawing[] = [
    {
      label: 'just inside the tolerance across an enclosing diagonal',
      existing: [diagonal],
      drawn: inside,
      exposed: [],
      note: 'This wall was already there.',
    },
    { label: 'just outside it', existing: [diagonal], drawn: outside, exposed: [outside] },
    { label: 'shared under it', existing: [existing], drawn: sharesLess, exposed: [sharesLess] },
    {
      label: 'shared over it',
      existing: [existing],
      drawn: sharesMore,
      exposed: [horizontal(0, 0.0991)],
      note: 'Part of this wall was already there.',
    },
    {
      label: 'equal lengths with the tilted segment drawn second',
      existing: [level],
      drawn: tilted,
      exposed: [tilted],
    },
    {
      label: 'equal lengths with the level segment drawn second',
      existing: [tilted],
      drawn: level,
      exposed: [level],
    },
    {
      label: 'a gap of half the tolerance between two covering walls',
      existing: narrowGap,
      drawn: horizontal(0, 0.128),
      exposed: [],
      note: 'This wall was already there.',
    },
    {
      label: 'an open gap longer than the tolerance between two covering walls',
      existing: openGap,
      drawn: horizontal(0, 0.128),
      exposed: [horizontal(0.064, 0.0655)],
      note: 'Part of this wall was already there.',
    },
  ]

  for (const { label, existing, drawn, exposed, note } of cases) {
    const walls = existing.map(({ start, end }, index) =>
      createWall(start, end, { id: `wall-${index}` }),
    )

    for (const [direction, draw, parts] of [
      ['forward', drawn, exposed],
      ['reverse', reversed(drawn), [...exposed].reverse().map(reversed)],
    ] as const) {
      expect.soft(uncoveredParts(walls, draw), `${label}, ${direction}`).toEqual(parts)
      expect.soft(drawnWallNote(walls, draw), `${label}, ${direction}`).toBe(note)
    }
  }
})

it('preserves physical wall coverage across drawing order and direction at numeric boundaries', () => {
  const level = horizontal(0, 1.625 / 1024)
  const tilted = { start: { x: 5 / 8192, y: -2 / 8192 }, end: { x: 17 / 8192, y: 3 / 8192 } }

  for (const { existing, drawn, label } of [
    { existing: level, drawn: tilted, label: 'tilted wall drawn second' },
    { existing: tilted, drawn: level, label: 'level wall drawn second' },
  ]) {
    const walls = [createWall(existing.start, existing.end, { id: 'existing' })]

    expect.soft(uncoveredParts(walls, drawn), label).toEqual([drawn])
    expect.soft(drawnWallNote(walls, drawn), label).toBeUndefined()
  }

  const diagonal = createWall({ x: 0, y: 0 }, { x: 0.099, y: 0.02 }, { id: 'diagonal' })
  const [inside, outside] = [besideWall(diagonal, -justInside), besideWall(diagonal, -justOutside)]

  expect.soft(uncoveredParts([diagonal], inside)).toEqual([])
  expect.soft(drawnWallNote([diagonal], inside)).toBe('This wall was already there.')
  expect.soft(uncoveredParts([diagonal], outside)).toEqual([outside])
  expect.soft(drawnWallNote([diagonal], outside)).toBeUndefined()

  const nextCoordinate = 1 + Number.EPSILON
  const covering = horizontal(100, nextCoordinate)
  const walls = [createWall(covering.start, covering.end, { id: 'covering' })]

  for (const { drawn, label } of [
    { drawn: horizontal(100, 1), label: 'tail within the tolerance' },
    { drawn: horizontal(1, 100), label: 'head within the tolerance' },
  ]) {
    expect.soft(uncoveredParts(walls, drawn), label).toEqual([])
    expect.soft(drawnWallNote(walls, drawn), label).toBe('This wall was already there.')
  }
})

it('fully covers an offset draw across the shared endpoint of adjacent walls', () => {
  const cases = [
    {
      label: 'equal wall lengths',
      left: -0.0102,
      junction: -0.0002,
      right: 0.0098,
      drawStart: -0.0013,
      drawEnd: 0.0009,
    },
    {
      label: 'unequal wall lengths',
      left: -0.001,
      junction: 0.0021,
      right: 0.0341,
      drawStart: -0.0005,
      drawEnd: 0.01,
    },
  ]

  for (const { label, left, junction, right, drawStart, drawEnd } of cases) {
    const sharedEnd = { x: junction, y: 0 }
    const walls = [
      createWall({ x: left, y: 0 }, sharedEnd, { id: 'left-wall' }),
      createWall(sharedEnd, { x: right, y: 0 }, { id: 'right-wall' }),
    ]
    const start = { x: drawStart, y: 0.0005 }
    const end = { x: drawEnd, y: 0.0005 }

    for (const { direction, draw } of [
      { direction: 'left to right', draw: { start, end } },
      { direction: 'right to left', draw: { start: end, end: start } },
    ]) {
      const description = `${label}, ${direction}`
      expect.soft(uncoveredParts(walls, draw), description).toEqual([])
      expect.soft(drawnWallNote(walls, draw), description).toBe('This wall was already there.')
    }
  }
})

it('preserves full coverage when a wall is split into collinear pieces', () => {
  const geometry = fc.record({
    leftLength: fc.integer({ min: 64, max: 512 }),
    rightLength: fc.integer({ min: 64, max: 512 }),
    splitNumerator: fc.integer({ min: -(2 ** 50), max: 2 ** 50 }),
    extraSplit: fc.boolean(),
    startTrim: fc.integer({ min: 2, max: 7 }),
    endTrim: fc.integer({ min: 2, max: 7 }),
    offset: fc.integer({ min: -6, max: 6 }),
    tilt: fc.constantFrom(-3, -1, 1, 3),
  })

  fc.assert(
    fc.property(
      geometry,
      ({
        leftLength,
        rightLength,
        splitNumerator,
        extraSplit,
        startTrim,
        endTrim,
        offset,
        tilt,
      }) => {
        const first = -leftLength / 8
        const last = rightLength / 8
        // A fine dyadic cut remains exactly collinear even when the run ends are much farther away.
        const splitAt = splitNumerator / 2 ** 52
        const stops = extraSplit ? [splitAt, 3.25, last] : [splitAt, last]

        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
          [4, 3],
        ] as const) {
          // A power-of-two scale keeps every coordinate exact at the length tolerance.
          const at = (station: number, across = 0) => ({
            x: (dx * station - (dy * across) / 64) / 1024,
            y: (dy * station + (dx * across) / 64) / 1024,
          })
          const whole = createWall(at(first), at(last), { id: 'whole' })
          let previous = first
          const pieces = stops.map((station) => {
            const piece = { start: at(previous), end: at(station) }
            previous = station
            return piece
          })
          const split = pieces.map(({ start, end }, index) =>
            createWall(start, end, { id: `piece-${index}` }),
          )
          const reversed = [...pieces]
            .reverse()
            .map(({ start, end }, index) => createWall(end, start, { id: `piece-${index}` }))
          const coverings = [
            { label: 'whole wall', walls: [whole] },
            { label: 'split wall', walls: split },
            { label: 'reversed split wall', walls: reversed },
          ]

          const draws = [offset, offset + tilt].flatMap((endOffset) => {
            const start = at(first + startTrim / 8, offset)
            const end = at(last - endTrim / 8, endOffset)
            return [
              { start, end },
              { start: end, end: start },
            ]
          })

          for (const draw of draws) {
            for (const { label, walls } of coverings) {
              expect(
                { parts: uncoveredParts(walls, draw), note: drawnWallNote(walls, draw) },
                `${label} along (${dx}, ${dy}) with draw ${JSON.stringify(draw)}`,
              ).toEqual({ parts: [], note: 'This wall was already there.' })
            }
          }
        }
      },
    ),
    { seed: 284531, numRuns: 48 },
  )
})

it('fully covers an offset draw across a shared endpoint of near-collinear walls', () => {
  const junction = { x: 0, y: 0 }
  const left = createWall({ x: -0.1, y: 0 }, junction, { id: 'left-wall' })
  const shallow = createWall(junction, { x: 0.1, y: 0.001 }, { id: 'shallow-wall' })
  const steep = createWall(junction, { x: 0.1, y: 0.016 }, { id: 'steep-wall' })
  const start = { x: -0.01, y: -0.0005 }
  const end = { x: 0.01, y: -0.0005 }
  const seam = { x: 0, y: -0.0005 }

  for (const { label, draw, uncovered } of [
    {
      label: 'left to right',
      draw: { start, end },
      uncovered: { start: seam, end },
    },
    {
      label: 'right to left',
      draw: { start: end, end: start },
      uncovered: { start: end, end: seam },
    },
  ]) {
    expect.soft(uncoveredParts([left, shallow], draw), label).toEqual([])
    expect.soft(drawnWallNote([left, shallow], draw), label).toBe('This wall was already there.')
    expect.soft(uncoveredParts([left, steep], draw), label).toEqual([uncovered])
    expect
      .soft(drawnWallNote([left, steep], draw), label)
      .toBe('Part of this wall was already there.')
  }
})

it('keeps a draw fully covered when another nearby wall overlaps it', () => {
  const junction = { x: 0, y: 0 }
  const left = createWall({ x: -0.1, y: 0 }, junction, { id: 'left-wall' })
  const right = createWall(junction, { x: 0.1, y: 0.001 }, { id: 'right-wall' })
  const nearby = createWall(
    { x: -0.005, y: -0.0014 },
    { x: 0.000002, y: -0.0014 },
    { id: 'nearby-wall' },
  )
  const start = { x: -0.01, y: -0.0005 }
  const end = { x: 0.01, y: -0.0005 }

  for (const draw of [
    { start, end },
    { start: end, end: start },
  ]) {
    const direction = `from x=${draw.start.x} to x=${draw.end.x}`
    expect
      .soft(drawnWallNote([nearby], draw), direction)
      .toBe('Part of this wall was already there.')

    for (const pair of [
      [left, right],
      [right, left],
    ]) {
      for (const index of [0, 1, 2]) {
        const walls = [...pair.slice(0, index), nearby, ...pair.slice(index)]
        const label = `${direction} with ${walls.map(({ id }) => id).join(', ')}`
        expect
          .soft({ parts: uncoveredParts(walls, draw), note: drawnWallNote(walls, draw) }, label)
          .toEqual({ parts: [], note: 'This wall was already there.' })
      }
    }
  }
})
