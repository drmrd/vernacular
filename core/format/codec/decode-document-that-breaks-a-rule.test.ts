// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  decodeDocument,
  encodeDocument,
} from '../../index'
import type { Floor, Opening } from '../../index'

const WALL_LENGTH_MM = 4000

const door = (id: string, position: number, width: number): Opening =>
  createOpening({ id, type: 'single-swing-door', hostWallId: 'south', position, width })

function storyWith(changes: Partial<Floor>): Floor {
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: 'south' })
  return { ...createFloor('Ground', { id: 'ground', walls: [wall] }), ...changes }
}

function storedPlan(floor: Floor): Uint8Array {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  return encodeDocument({ ...project, floors: [floor] }, undefined).bytes
}

// The rules hold for edits. A file from an earlier build can break them, and it opens as it is.
describe('opening a stored plan that breaks a rule for edits', () => {
  it.each<[string, Partial<Floor>]>([
    ['two doors that overlap', { openings: [door('west', 1000, 900), door('east', 1400, 900)] }],
    ['a door past the end of its wall', { openings: [door('past', WALL_LENGTH_MM, 900)] }],
    ['a door narrower than any new one', { openings: [door('slit', 1000, 30)] }],
    ['a blank floor name', { name: '   ' }],
    ['a ceiling height of 0', { defaultCeilingHeight: 0 }],
  ])('gives back %s as stored', (_break, changes) => {
    const floor = storyWith(changes)

    const result = decodeDocument(storedPlan(floor))

    expect(result.ok && result.value.project.floors).toEqual([floor])
  })
})
