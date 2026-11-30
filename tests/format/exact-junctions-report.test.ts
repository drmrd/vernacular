import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { deriveRooms } from '../../core'
import type { Floor, ProjectShape } from '../../core'
import { migrateProject } from '../../core/migrations/migrate'
import { exactJunctions } from '../../core/migrations/schema/exact-junctions'

const FIXTURE_FOLDER = resolve('tests/fixtures/projects')
const VERSION_BEFORE_EXACT_JUNCTIONS = 17

// Spec 5.1, point 10: an end at a corner moves at most 1 mm, and an end at a tee on a wall
// whose own ends stay moves at most 2 mm (derived). Deeper chains of tees, and floors that do
// not settle in 8 passes, are expected in no fixture (not measured).
const LARGEST_MOVE_BOUND_MM = 2

type Report = ReturnType<typeof exactJunctions>['report']

interface FixtureRun {
  readonly name: string
  readonly before: ProjectShape
  readonly after: ProjectShape
  readonly report: Report
}

function versionOf(document: ProjectShape): number | undefined {
  return (document.meta as { schemaVersion?: number } | undefined)?.schemaVersion
}

/** The document as the chain hands it to the step from version 17. */
function atVersionBefore(document: ProjectShape): ProjectShape {
  const version = versionOf(document)
  if (version === undefined || version >= VERSION_BEFORE_EXACT_JUNCTIONS) return document
  const migrated = migrateProject(document, { targetVersion: VERSION_BEFORE_EXACT_JUNCTIONS })
  return migrated as unknown as ProjectShape
}

function fixtureRuns(): FixtureRun[] {
  return readdirSync(FIXTURE_FOLDER, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.vernacular.json'))
    .sort()
    .map((name) => {
      const stored = JSON.parse(readFileSync(resolve(FIXTURE_FOLDER, name), 'utf8')) as ProjectShape
      const before = atVersionBefore(stored)
      const { project, report } = exactJunctions(structuredClone(before))
      return { name, before, after: project, report }
    })
}

function roomsOfEachFloor(document: ProjectShape): string[][][] {
  const floors = (document.floors ?? []) as Floor[]
  return floors.map((floor) => deriveRooms(floor.walls).map((room) => [...room.wallIds]))
}

function countsLine({ name, report }: FixtureRun): string {
  return `${name}: ${JSON.stringify(report)}`
}

describe('the migration to exact junctions over every format and version fixture', () => {
  const runs = fixtureRuns()

  it('finds the format fixtures and the fixture of every version', () => {
    expect(runs.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['minimal.vernacular.json', 'versions/v17.vernacular.json']),
    )
  })

  it.each(runs)('moves no wall end of $name by more than 2 mm', ({ report }) => {
    expect(report.largestMoveMm).toBeLessThanOrEqual(LARGEST_MOVE_BOUND_MM)
  })

  it.each(runs)('settles every floor of $name before the pass limit', ({ report }) => {
    expect(report.floorsAtPassLimit).toEqual([])
  })

  it.each(runs)('keeps the rooms of every floor of $name', ({ before, after }) => {
    expect(roomsOfEachFloor(after)).toEqual(roomsOfEachFloor(before))
  })

  it.each(runs)('counts the walls of $name whose length label changes', ({ report }) => {
    expect(report.lengthLabelsChanged).toBeGreaterThanOrEqual(0)
  })

  it('prints the counts of every fixture for the pull request description', () => {
    const lines = runs.map(countsLine)
    // Written past the console, which the unit setup keeps quiet, so that every run shows it.
    process.stdout.write(['Exact junctions report', ...lines, ''].join('\n'))
    expect(lines).toHaveLength(runs.length)
  })
})
