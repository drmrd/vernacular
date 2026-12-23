import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  OPENING_NODE_PREFIX,
  WALL_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GROUND_FLOOR_ID, mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'
import { pressKey, settlePendingPaste } from './selection-keyboard-test-support'

afterEach(cleanup)

const WALL_ID = 'south'
const CROSSING = 'The opening would cross another opening on its wall'

const door = (id: string, position: number) =>
  createOpening({ id, type: 'single-swing-door', hostWallId: WALL_ID, position, width: 900 })

/** An invented plan whose one wall already holds two doors that cross, as an older file can. */
function planWithCrossingDoors(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: GROUND_FLOOR_ID, walls: [wall] })
  project.floors = [{ ...floor, openings: [door('door-a', 2000), door('door-b', 2400)] }]
  return project
}

/** Copies the wall with both of its doors, then pastes the copy, which the overlap rule refuses. */
async function pasteTheCrossingDoors() {
  const plan = mountRoofTool({ project: planWithCrossingDoors() })
  const copied = [
    `${WALL_NODE_PREFIX}${WALL_ID}`,
    `${OPENING_NODE_PREFIX}door-a`,
    `${OPENING_NODE_PREFIX}door-b`,
  ].map(elementRefOf)
  act(() => plan.selection.setSelection(copied))
  pressKey('c', { ctrlKey: true })

  pressKey('v', { ctrlKey: true })
  await act(() => settlePendingPaste())

  return { ...plan, copied }
}

describe('a paste that a rule refuses', () => {
  it('shows the sentence of the rule over the plan and adds no wall', async () => {
    const plan = await pasteTheCrossingDoors()

    expect(plan.session.getProject().floors[0]!.walls).toHaveLength(1)
    expect(planNotice()).toBe(CROSSING)
  })

  it('leaves the selection as it was', async () => {
    const plan = await pasteTheCrossingDoors()

    expect(plan.selection.getSelectedElements()).toEqual(plan.copied)
  })
})
