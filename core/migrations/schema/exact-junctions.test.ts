import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  solidTreatment,
  surfaceKey,
} from '../../index'
import type { Project, ProjectShape, Wall } from '../../index'
import { exactJunctions } from './exact-junctions'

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
