import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import { createEmptyProject, createFloor, createOpening, createWall } from './factories'
import { ruleBreaksOf } from './rule-breaks-of'
import type { Opening, Project } from './types'

const WALL = 'host'

const windowAt = (id: string, position: number) =>
  createOpening({ id, type: 'double-hung-window', hostWallId: WALL, position, width: 900 })

/** An invented house with one wall that hosts the openings. */
function house(wallLengthMm: number, openings: Opening[]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: wallLengthMm, y: 0 }, { id: WALL })
  project.floors = [{ ...createFloor('Ground', { walls: [wall] }), openings }]
  return project
}

const breaksOfRule = (project: Project, rule: string) =>
  ruleBreaksOf(project).filter((found) => found.rule === rule)

const opening = (id: string) => ({ kind: 'opening', id })

describe('the project check for openings that a short wall draws in one place', () => {
  const windows = [windowAt('west-window', 3000), windowAt('east-window', 4300)]

  it('names both windows, beside the report that each reaches past the wall', () => {
    const project = house(2500, windows)

    expect(breaksOfRule(project, 'opening/no-overlap').map((found) => found.elements)).toEqual([
      [opening('west-window'), opening('east-window')],
    ])
    expect(breaksOfRule(project, 'opening/within-wall')).toHaveLength(2)
    expect(ruleBreaksOf(project)).toHaveLength(3)
  })

  it('finds nothing on a wall long enough for both', () => {
    expect(ruleBreaksOf(house(6000, windows))).toEqual([])
  })

  it('names a window that the wall draws on a bay, though its stored place is clear', () => {
    // The wall draws the window from 4100 to 5000, and the sample bay ends at 4700.
    const project = house(5000, [windowAt('window', 6000)])
    project.floors[0]!.bays = [sampleBay({ hostWallId: WALL, position: 3500 })]

    expect(breaksOfRule(project, 'opening/no-overlap').map((found) => found.elements)).toEqual([
      [opening('window'), { kind: 'bay', id: 'bay-1' }],
    ])
  })
})
