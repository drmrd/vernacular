import { describe, expect, it } from 'vitest'
import { LEGACY_JUNCTION_MERGE_MM } from '../../geometry/tolerance'
import {
  LENGTH_TOLERANCE_MM,
  buildWallGraph,
  colorFromHex,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  deriveRooms,
  distance,
  solidTreatment,
  surfaceKey,
} from '../../index'
import type { Project, ProjectShape, Wall } from '../../index'
import { exactJunctions } from './exact-junctions'
import { legacyWallGraph } from './legacy-wall-graph'

function projectWithWalls(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'Short Wall House',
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

describe('walls too short for the old graph to join', () => {
  it('sets the end of each wall of 1 mm or less to its start, keeps everything else, and counts it', () => {
    const half = createWall({ x: 0, y: 0 }, { x: 0.3, y: 0.4 }, { id: 'half', thickness: 150 })
    const limit = createWall({ x: 2000, y: 0 }, { x: 2001, y: 0 }, { id: 'limit' })
    const longer = createWall({ x: 4000, y: 0 }, { x: 4001.001, y: 0 }, { id: 'longer' })
    const original = projectWithWalls([half, limit, longer])
    const door = createOpening({
      id: 'door',
      type: 'single-swing-door',
      hostWallId: half.id,
      position: 0,
    })
    original.floors[0]!.openings.push(door)
    const face = surfaceKey({ kind: 'wall-face', wallId: half.id, side: 'left' })
    original.paint = { [face]: solidTreatment(colorFromHex('#aa3322'), 'matte') }

    const { project, report } = migrated(original)

    expect(project.floors[0]?.walls).toEqual([
      { ...half, end: half.start },
      { ...limit, end: limit.start },
      longer,
    ])
    expect(project.floors[0]?.openings).toEqual([door])
    expect(project.paint).toEqual(original.paint)
    expect(report.wallsSetToNoLength).toBe(2)
  })
})

// Each corner after the first pairs an exact end, seen first, with an end 0.4 mm off it.
function rectangleWithOpenCorners(): Wall[] {
  return [
    createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'a' }),
    createWall({ x: 4000.24, y: 0.32 }, { x: 4000, y: 3000 }, { id: 'b' }),
    createWall({ x: 3999.68, y: 3000.24 }, { x: 0, y: 3000 }, { id: 'c' }),
    createWall({ x: -0.32, y: 2999.76 }, { x: 0.4, y: 0 }, { id: 'd' }),
  ]
}

describe('wall ends the old graph joined into one junction', () => {
  it('keeps the rooms of a corner whose ends were 0.4 mm apart', () => {
    const before = rectangleWithOpenCorners()
    const [a, b, c, d] = before as [Wall, Wall, Wall, Wall]

    const after = migrated(projectWithWalls(before)).project.floors[0]!.walls

    expect(after).toEqual([
      a,
      { ...b, start: a.end },
      { ...c, start: b.end },
      { ...d, start: c.end, end: a.start },
    ])
    after.forEach((wall, index) => {
      expect(distance(wall.start, before[index]!.start)).toBeLessThanOrEqual(
        LEGACY_JUNCTION_MERGE_MM,
      )
      expect(distance(wall.end, before[index]!.end)).toBeLessThanOrEqual(LEGACY_JUNCTION_MERGE_MM)
    })
    expect(buildWallGraph(after, { tolerance: LENGTH_TOLERANCE_MM })).toEqual(
      legacyWallGraph(before),
    )
    expect(deriveRooms(after).map((room) => room.wallIds)).toEqual([['a', 'b', 'c', 'd']])
  })

  it('counts the ends it moved onto a junction and the largest move', () => {
    const { report } = migrated(projectWithWalls(rectangleWithOpenCorners()))

    expect(report.endsMoved).toBe(4)
    expect(report.largestMoveMm).toBeCloseTo(0.4, 9)
  })

  it('counts the end of a wall set to no length among the ends moved and in the largest move', () => {
    const short = createWall({ x: 8000, y: 0 }, { x: 8000.48, y: 0.64 }, { id: 'short' })

    const { report } = migrated(projectWithWalls([...rectangleWithOpenCorners(), short]))

    expect(report.endsMoved).toBe(5)
    expect(report.largestMoveMm).toBeCloseTo(0.8, 9)
  })

  it.each([
    ['x', { x: 4000.4, y: 0 }],
    ['y', { x: 4000, y: 0.4 }],
  ])(
    'moves an end that differs from its junction only in %s, and returns the wall with no moved end as it was',
    (_axis, nearEnd) => {
      const anchor = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'anchor' })
      const near = createWall({ x: 4000, y: 3000 }, nearEnd, { id: 'near' })

      const result = exactJunctions(projectWithWalls([anchor, near]) as unknown as ProjectShape)
      const walls = (result.project as unknown as Project).floors[0]!.walls

      expect(walls[0]).toBe(anchor)
      expect(walls[1]).toEqual({ ...near, end: anchor.end })
    },
  )

  it.each([
    ['a text coordinate', { x: 'nope', y: 0 }],
    ['a missing coordinate', { x: 9000 }],
  ])('leaves the end of a wall with %s out of the moves it reports', (_flaw, end) => {
    const malformed = {
      ...createWall({ x: 8000, y: 0 }, { x: 9000, y: 0 }, { id: 'malformed' }),
      end: end as unknown as Wall['end'],
    }

    const { report } = migrated(projectWithWalls([...rectangleWithOpenCorners(), malformed]))

    expect(report.endsMoved).toBe(4)
    expect(report.largestMoveMm).toBeCloseTo(0.4, 9)
  })
})

describe('a document the migration has nothing to change in', () => {
  it('leaves a wall that already has no length as it is and does not count it', () => {
    const point = createWall({ x: 500, y: 500 }, { x: 500, y: 500 }, { id: 'point' })

    const result = exactJunctions(projectWithWalls([point]) as unknown as ProjectShape)

    expect((result.project as unknown as Project).floors[0]?.walls[0]).toBe(point)
    expect(result.report.wallsSetToNoLength).toBe(0)
  })

  it('reports nothing on a second run over its own result', () => {
    const short = createWall({ x: 0, y: 0 }, { x: 0.5, y: 0 }, { id: 'short' })
    const first = migrated(projectWithWalls([short]))

    const second = migrated(first.project)

    expect(second.report.wallsSetToNoLength).toBe(0)
    expect(second.project).toStrictEqual(first.project)
  })

  it('reports no moved end on a second run over a result with moved ends', () => {
    const short = createWall({ x: 8000, y: 0 }, { x: 8000.5, y: 0 }, { id: 'short' })
    const first = migrated(projectWithWalls([...rectangleWithOpenCorners(), short]))

    const second = migrated(first.project)

    expect(second.report.endsMoved).toBe(0)
    expect(second.report.largestMoveMm).toBe(0)
  })

  it.each([
    ['floors is missing', {}],
    ['floors is not an array', { floors: 'nope' }],
    ['a floor has no walls', { floors: [{ id: 'ground' }] }],
    ['the walls of a floor are not an array', { floors: [{ id: 'ground', walls: 'nope' }] }],
  ])('passes an unvalidated document through when %s', (_gap, document: ProjectShape) => {
    const result = exactJunctions(structuredClone(document))

    expect(result.project).toStrictEqual(document)
    expect(result.report.wallsSetToNoLength).toBe(0)
  })
})

describe('the document handed to the migration', () => {
  it('is not mutated when a wall is set to no length', () => {
    const short = createWall({ x: 0, y: 0 }, { x: 0.5, y: 0 }, { id: 'short' })
    const input = projectWithWalls([short])
    const copy = structuredClone(input)

    const result = exactJunctions(input as unknown as ProjectShape)

    expect(result.report.wallsSetToNoLength).toBe(1)
    expect(input).toStrictEqual(copy)
  })
})
