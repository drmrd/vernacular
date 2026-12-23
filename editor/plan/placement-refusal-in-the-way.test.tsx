import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Project,
} from '../../core'
import { sampleBay } from '../../core/bay/bay-test-support'
import { GROUND_FLOOR_ID, mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'
import { pressKey } from './selection-keyboard-test-support'

afterEach(cleanup)

const WALL_ID = 'south'
const DOOR_X_MM = -2500
// The sample bay takes up the wall from x = -1200 to 1200, around the keyboard's first candidate.
const IN_THE_BAY = { x: 0, y: 0 }

/** An invented plan: one wall with a door to the west of a bay window. */
function planWithDoorAndBay(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: -4000, y: 0 }, { x: 4000, y: 0 }, { id: WALL_ID })
  const door = createOpening({
    id: 'door-1',
    type: 'single-swing-door',
    hostWallId: WALL_ID,
    position: 1500,
    width: 900,
  })
  const floor = createFloor('Ground', { id: GROUND_FLOOR_ID, walls: [wall] })
  project.floors = [{ ...floor, openings: [door], bays: [sampleBay()] }]
  return project
}

function mountOpeningTool() {
  const plan = mountRoofTool({ project: planWithDoorAndBay() })
  plan.changeTool('place-opening')
  plan.turnSnappingOff()
  return { ...plan, openings: () => plan.session.getProject().floors[0]!.openings }
}

describe('a refused placement of an opening', () => {
  it('names the bay window when a press lands where a bay is', () => {
    const plan = mountOpeningTool()

    plan.pressAt(IN_THE_BAY)

    expect(plan.openings()).toHaveLength(1)
    expect(planNotice()).toContain('bay window')
  })

  it('names the bay window when Enter would place an opening where a bay is', () => {
    const plan = mountOpeningTool()

    act(() => void pressKey('Enter'))

    expect(plan.openings()).toHaveLength(1)
    expect(planNotice()).toContain('bay window')
  })

  it('names another opening when a press lands on one', () => {
    const plan = mountOpeningTool()

    plan.pressAt({ x: DOOR_X_MM, y: 0 })

    expect(plan.openings()).toHaveLength(1)
    expect(planNotice()).toBe('That would overlap an opening already in this wall')
  })
})
