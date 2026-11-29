import { describe, expect, it } from 'vitest'
import {
  createDimension,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  distance,
} from '../../index'
import type { Project, ProjectShape, Wall } from '../../index'
import { exactJunctions } from './exact-junctions'

type Point = Wall['start']

function projectWithWalls(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'Crossing House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [createFloor('Ground', { id: 'ground', walls })] }
}

function migrated(project: Project) {
  const result = exactJunctions(structuredClone(project) as unknown as ProjectShape)
  return { project: result.project as unknown as Project, report: result.report }
}

describe('walls that cross each other in nearly one point', () => {
  it('leaves three walls whose crossings lie within 1 mm of each other as they are and counts the cluster', () => {
    // The crossings are (6000, 4000), (6000.1, 4000), and (6000, 3999.9); no end is near another wall.
    const across = createWall({ x: 4000, y: 4000 }, { x: 8000, y: 4000 }, { id: 'across' })
    const upright = createWall({ x: 6000, y: 2000 }, { x: 6000, y: 6000 }, { id: 'upright' })
    const slanted = createWall({ x: 4500, y: 2499.9 }, { x: 7500, y: 5499.9 }, { id: 'slanted' })
    const before = [across, upright, slanted]

    const { project, report } = migrated(projectWithWalls(before))

    expect(project.floors[0]!.walls).toEqual(before)
    expect(report.endsMoved).toBe(0)
    expect(report.nearCrossingClusters).toBe(1)
  })

  it('does not count three walls whose crossings lie more than 1 mm apart', () => {
    const across = createWall({ x: 4000, y: 4000 }, { x: 8000, y: 4000 }, { id: 'across' })
    const upright = createWall({ x: 6000, y: 2000 }, { x: 6000, y: 6000 }, { id: 'upright' })
    const slanted = createWall({ x: 4500, y: 2495 }, { x: 7500, y: 5495 }, { id: 'slanted' })

    const { report } = migrated(projectWithWalls([across, upright, slanted]))

    expect(report.nearCrossingClusters).toBe(0)
  })
})

function unitAlong(wall: Wall): Point {
  const length = distance(wall.start, wall.end)
  return { x: (wall.end.x - wall.start.x) / length, y: (wall.end.y - wall.start.y) / length }
}

function pointAt(wall: Wall, position: number): Point {
  const unit = unitAlong(wall)
  return { x: wall.start.x + position * unit.x, y: wall.start.y + position * unit.y }
}

function positionOf(point: Point, wall: Wall): number {
  const unit = unitAlong(wall)
  return (point.x - wall.start.x) * unit.x + (point.y - wall.start.y) * unit.y
}

// The anchor comes first, so the old merge put the junction on its end at (9000, 3000).
const anchor = createWall({ x: 5000, y: 3000 }, { x: 9000, y: 3000 }, { id: 'anchor' })

function projectWithOpening(host: Wall, position: number) {
  const original = projectWithWalls([anchor, host])
  const window = createOpening({
    id: 'window',
    type: 'double-hung-window',
    hostWallId: host.id,
    position,
    width: 900,
  })
  original.floors[0]!.openings.push(window)
  return { original, window }
}

describe('openings on a wall whose end moved', () => {
  it('keeps the plan point of the center of an opening on a wall whose start moved', () => {
    const host = createWall({ x: 9000.3, y: 3000.4 }, { x: 9000, y: 6000 }, { id: 'host' })
    const { original, window } = projectWithOpening(host, 1500)

    const { project, report } = migrated(original)
    const movedHost = project.floors[0]!.walls[1]!
    const movedWindow = project.floors[0]!.openings[0]!

    expect(movedHost.start).toEqual(anchor.end)
    expect(movedWindow.position).toBeCloseTo(positionOf(pointAt(host, 1500), movedHost), 6)
    expect(movedWindow.position).not.toBeCloseTo(window.position, 1)
    expect(report.openingsClamped).toBe(0)
  })

  it.each([
    {
      // The start moves 0.4 mm toward the end, so the kept center would put the window past it.
      end: 'start',
      host: createWall({ x: 9000, y: 2999.6 }, { x: 9000, y: 6000 }, { id: 'host' }),
      position: 450,
      clamped: 450,
    },
    {
      // The end moves 0.4 mm toward the start, so the kept center would put the window past it.
      end: 'end',
      host: createWall({ x: 9000, y: 6000 }, { x: 9000, y: 2999.6 }, { id: 'host' }),
      position: 2550.4,
      clamped: 2550,
    },
  ])(
    'clamps an opening that would reach past the moved $end so that it ends there, and counts it',
    ({ host, position, clamped }) => {
      const { original, window } = projectWithOpening(host, position)

      const { project, report } = migrated(original)

      expect(project.floors[0]!.openings).toEqual([{ ...window, position: clamped }])
      expect(report.openingsClamped).toBe(1)
    },
  )
})

describe('dimensions measured to a wall end that moved', () => {
  it('moves a dimension point that sat exactly on the moved end and leaves every other point', () => {
    const host = createWall({ x: 9000.3, y: 3000.4 }, { x: 9000, y: 6000 }, { id: 'host' })
    const original = projectWithWalls([anchor, host])
    const onEnd = createDimension({ id: 'on-end', start: host.start, end: host.end, offset: 300 })
    const nearEnd = createDimension({
      id: 'near-end',
      start: { x: 9000.3, y: 3000.5 },
      end: { x: 7000, y: 3000 },
      offset: -300,
    })
    original.floors[0]!.dimensions.push(onEnd, nearEnd)

    const { project } = migrated(original)

    expect(project.floors[0]!.dimensions).toEqual([{ ...onEnd, start: anchor.end }, nearEnd])
  })
})

describe('openings that cannot be clamped inside the wall they sit on', () => {
  it.each([
    {
      // 900.3 mm long; the start moves 0.4 mm toward the end, leaving 899.9 mm for a 900 mm window.
      end: 'start',
      host: createWall({ x: 9000, y: 2999.6 }, { x: 9000, y: 3899.9 }, { id: 'host' }),
    },
    {
      end: 'end',
      host: createWall({ x: 9000, y: 3899.9 }, { x: 9000, y: 2999.6 }, { id: 'host' }),
    },
  ])(
    'centers an opening that fit its wall on the wall once the moved $end leaves it too short, and counts it',
    ({ host }) => {
      const { original } = projectWithOpening(host, 450.15)

      const { project, report } = migrated(original)
      const movedHost = project.floors[0]!.walls[1]!
      const movedLength = distance(movedHost.start, movedHost.end)
      const movedWindow = project.floors[0]!.openings[0]!

      expect(movedLength).toBeLessThan(900)
      expect(movedWindow.position).toBeCloseTo(movedLength / 2, 6)
      expect(movedWindow.position).toBeGreaterThanOrEqual(0)
      expect(report.openingsClamped).toBe(1)
    },
  )

  it.each([
    {
      // The window reaches 150 mm past the start before the start moves.
      end: 'start',
      host: createWall({ x: 9000, y: 2999.6 }, { x: 9000, y: 6000 }, { id: 'host' }),
      position: 300,
    },
    {
      // The window reaches 250 mm past the end before the end moves.
      end: 'end',
      host: createWall({ x: 9000, y: 6000 }, { x: 9000, y: 2999.6 }, { id: 'host' }),
      position: 2800.4,
    },
  ])(
    'keeps the plan center of an opening that already reached past the $end before it moved, uncounted',
    ({ host, position }) => {
      const { original } = projectWithOpening(host, position)

      const { project, report } = migrated(original)
      const movedHost = project.floors[0]!.walls[1]!

      expect(project.floors[0]!.openings[0]!.position).toBeCloseTo(
        positionOf(pointAt(host, position), movedHost),
        6,
      )
      expect(report.openingsClamped).toBe(0)
    },
  )

  const hostWithMovingStart = createWall(
    { x: 9000, y: 2999.6 },
    { x: 9000, y: 6000 },
    { id: 'host' },
  )

  it.each([
    { kind: 'a position that is not a number', position: Number.NaN, width: 900 },
    { kind: 'an infinite position', position: Number.POSITIVE_INFINITY, width: 900 },
    { kind: 'a width that is not a number', position: 450, width: Number.NaN },
    { kind: 'an infinite width', position: 450, width: Number.POSITIVE_INFINITY },
    {
      kind: 'a host wall with an infinite end',
      position: 450,
      width: 900,
      host: { ...hostWithMovingStart, end: { x: 9000, y: Number.POSITIVE_INFINITY } },
    },
  ])('leaves an opening with $kind as it is and does not count it', ({ position, width, host }) => {
    const wall = host ?? hostWithMovingStart
    const original = projectWithWalls([anchor, wall])
    const window = {
      ...createOpening({
        id: 'window',
        type: 'double-hung-window',
        hostWallId: wall.id,
        position: 450,
        width: 900,
      }),
      position,
      width,
    }
    original.floors[0]!.openings.push(window)

    const { project, report } = migrated(original)

    expect(project.floors[0]!.openings).toEqual([window])
    expect(report.openingsClamped).toBe(0)
  })
})

describe('openings whose position would be negative', () => {
  it.each([
    // The start moves 0.4 mm toward the end, which is more than the position.
    { kind: 'already reaches past a start that moves inward by more than its position', at: 0.2 },
    { kind: 'is stored with a negative position', at: -50 },
  ])('puts an opening that $kind at position 0, and counts it', ({ at }) => {
    const host = createWall({ x: 9000, y: 2999.6 }, { x: 9000, y: 6000 }, { id: 'host' })
    const { original, window } = projectWithOpening(host, 450)
    original.floors[0]!.openings = [{ ...window, position: at }]

    const { project, report } = migrated(original)

    expect(project.floors[0]!.openings).toEqual([{ ...window, position: 0 }])
    expect(report.openingsClamped).toBe(1)
  })
})

describe('dimensions on a moved end that another wall also touches', () => {
  // The host's start, 0.5 mm from the anchor's end, moves onto it.
  const oldPoint = { x: 9000.3, y: 3000.4 }
  const host = createWall(oldPoint, { x: 9000, y: 6000 }, { id: 'host' })
  const onEnd = createDimension({ id: 'on-end', start: oldPoint, end: host.end, offset: 300 })

  function dimensionsAfter(walls: Wall[]) {
    const original = projectWithWalls(walls)
    original.floors[0]!.dimensions.push(onEnd)
    return migrated(original).project.floors[0]!.dimensions
  }

  it.each([
    { kind: 'a wall of no length', other: createWall(oldPoint, oldPoint, { id: 'stub' }) },
    {
      kind: 'a short wall that starts there',
      other: createWall(oldPoint, { x: 9000.9, y: 3000.4 }, { id: 'stub' }),
    },
    {
      kind: 'a short wall that ends there',
      other: createWall({ x: 9000.9, y: 3000.4 }, oldPoint, { id: 'stub' }),
    },
  ])(
    'moves the dimension point with the junction move when $kind also has an end there, in any wall order',
    ({ other }) => {
      const expected = [{ ...onEnd, start: anchor.end }]

      expect(dimensionsAfter([other, anchor, host])).toEqual(expected)
      expect(dimensionsAfter([anchor, host, other])).toEqual(expected)
    },
  )
})
