import { describe, expect, it } from 'vitest'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  createEmptyProject,
  createFloor,
  createWall,
} from '../../index'
import type { Project, ProjectShape, Wall } from '../../index'
import { migrateProject } from '../migrate'
import { exactJunctions, exactJunctionsMigration } from './exact-junctions'

const VERSION_BEFORE_EXACT_JUNCTIONS = 17

function versionSeventeenDocument(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'Open Corner House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    meta: { ...project.meta, schemaVersion: VERSION_BEFORE_EXACT_JUNCTIONS },
    floors: [createFloor('Ground', { id: 'ground', walls })],
  }
}

// The second wall starts 0.4 mm off the end of the first, a corner the old rule joined.
function openCorner(): Wall[] {
  return [
    createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'a' }),
    createWall({ x: 4000.24, y: 0.32 }, { x: 4000, y: 3000 }, { id: 'b' }),
  ]
}

describe('the step to exact junctions in the migration chain', () => {
  it('starts from version 17 and leads to the current version, whose revision count starts at 0', () => {
    expect(exactJunctionsMigration.from).toBe(VERSION_BEFORE_EXACT_JUNCTIONS)
    expect(CURRENT_SCHEMA_VERSION).toBe(VERSION_BEFORE_EXACT_JUNCTIONS + 1)
    expect(CURRENT_SCHEMA_REVISION).toBe(0)
  })

  it('writes the project of the exact junctions migration and leaves the version to the chain', () => {
    const document = versionSeventeenDocument(openCorner()) as unknown as ProjectShape

    const migrated = exactJunctionsMigration.migrate(structuredClone(document))

    expect(migrated).toEqual(exactJunctions(structuredClone(document)).project)
  })

  it('joins the ends of a version 17 document when the default chain opens it', () => {
    const document = versionSeventeenDocument(openCorner())
    const [a, b] = openCorner() as [Wall, Wall]

    const migrated = migrateProject(structuredClone(document) as unknown as ProjectShape)

    expect(migrated.meta.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(migrated.floors[0]?.walls).toEqual([a, { ...b, start: a.end }])
  })
})

function metricProjectWithWalls(walls: Wall[]): ProjectShape {
  const project = versionSeventeenDocument(walls)
  return structuredClone(project) as unknown as ProjectShape
}

describe('the walls whose length label the migration changes', () => {
  it('counts a wall whose length shown at the default precision changes, and not a wall that keeps it', () => {
    const steady = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'steady' })
    const short = createWall({ x: 6000, y: 0 }, { x: 6001, y: 0 }, { id: 'short' })

    const { report } = exactJunctions(metricProjectWithWalls([steady, short]))

    expect(report.wallsSetToNoLength).toBe(1)
    expect(report.lengthLabelsChanged).toBe(1)
  })

  it('counts no wall when nothing moves', () => {
    const steady = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'steady' })

    const { report } = exactJunctions(metricProjectWithWalls([steady]))

    expect(report.lengthLabelsChanged).toBe(0)
  })
})
