import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LEGACY_JUNCTION_MERGE_MM } from '../../geometry/tolerance'
import { CURRENT_SCHEMA_VERSION, createEmptyProject, createFloor, deriveRooms } from '../../index'
import type { Point, Project, ProjectShape, Wall } from '../../index'
import { PROPERTY_RUNS, planArbitrary } from '../../topology/plan-arbitraries-test-support'
import { migrateProject } from '../migrate'

const VERSION_BEFORE_EXACT_JUNCTIONS = 17
const MAX_WALLS = 24
// Each end moves by less than half the old merge distance, so all ends at one joint stay
// within the merge distance of each other and of the joint, and the old rule still joins them.
const LARGEST_END_OFFSET_MM = 0.45 * LEGACY_JUNCTION_MERGE_MM

const endOffset = fc.record({
  distance: fc.double({ min: 0, max: LARGEST_END_OFFSET_MM, noNaN: true }),
  angle: fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
})

function offsetPoint(point: Point, offset: { distance: number; angle: number }): Point {
  return {
    x: point.x + offset.distance * Math.cos(offset.angle),
    y: point.y + offset.distance * Math.sin(offset.angle),
  }
}

/** The walls of an exact plan with each end moved off its joint as the old 1 mm rule allowed. */
const looselyJoinedPlan = fc
  .record({
    plan: planArbitrary({ maxWalls: MAX_WALLS }),
    offsets: fc.array(endOffset, { minLength: 2 * MAX_WALLS, maxLength: 2 * MAX_WALLS }),
  })
  .map(({ plan, offsets }) => ({
    exact: plan.walls,
    loose: plan.walls.map((wall, k) => ({
      ...wall,
      start: offsetPoint(wall.start, offsets[2 * k]!),
      end: offsetPoint(wall.end, offsets[2 * k + 1]!),
    })),
    label: plan.label,
  }))

function versionSeventeenDocument(walls: readonly Wall[]): Project {
  const project = createEmptyProject({
    name: 'Generated House',
    units: 'imperial',
    period: 'craftsman',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    meta: { ...project.meta, schemaVersion: VERSION_BEFORE_EXACT_JUNCTIONS },
    floors: [createFloor('Ground', { id: 'ground', walls: [...walls] })],
  }
}

// A room's id is built from the ids of its walls. Its area may change by the small moves of the
// ends, so the rooms are compared by their walls.
function roomIds(walls: readonly Wall[]): string[] {
  return deriveRooms(walls)
    .map((room) => room.id)
    .sort()
}

/** The document without the fields the migration may change: wall ends and the schema version. */
function userFields(project: Project) {
  return {
    ...project,
    meta: { ...project.meta, schemaVersion: undefined, schemaRevision: undefined },
    floors: project.floors.map((floor) => ({
      ...floor,
      walls: floor.walls.map((wall) => ({ ...wall, start: undefined, end: undefined })),
    })),
  }
}

describe('the migration of generated version 17 documents to exact junctions', () => {
  it('keeps the rooms and every user field of a generated version 17 document', () => {
    fc.assert(
      fc.property(looselyJoinedPlan, ({ exact, loose, label }) => {
        const before = versionSeventeenDocument(loose)

        const after = migrateProject(structuredClone(before) as unknown as ProjectShape)

        expect(after.meta.schemaVersion, label).toBe(CURRENT_SCHEMA_VERSION)
        expect(userFields(after), label).toEqual(userFields(before))
        expect(roomIds(after.floors[0]!.walls), label).toEqual(roomIds(exact))
      }),
      { numRuns: PROPERTY_RUNS },
    )
  })
})
