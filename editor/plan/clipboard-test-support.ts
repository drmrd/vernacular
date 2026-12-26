import { createSelectionStore } from '../../bridge'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createStair,
  createWall,
  type Floor,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import type { Editor } from './selection-keyboard-test-support'

export const SEVERAL_STORIES_NOTICE =
  'Copy and cut take the walls and dimensions of one story at a time.'
export const NOTHING_TO_PASTE_NOTICE = 'There is nothing to paste. Copy walls or dimensions first.'
export const NOTHING_TO_COPY_NOTICE =
  'Only walls and dimensions can be copied, with the openings and bays of the walls.'

/** The wall of the upper floor, which carries the door. */
export const UPPER_WALL_AND_DOOR = ['wall:upper-wall', 'opening:upper-door']

function groundFloor(): Floor {
  const wall = createWall({ x: 0, y: 0 }, { x: 6000, y: 0 }, { id: 'ground-wall' })
  const chair = createFurnitureInstance({
    id: 'chair',
    assetRef: { scope: 'project', contentHash: 'deadbeef' },
    position: { x: 4000, y: 2000 },
    footprint: { width: 800, depth: 800 },
  })
  return { ...createFloor('Ground', { id: 'ground', walls: [wall] }), furniture: [chair] }
}

function upperFloor(): Floor {
  const wall = createWall({ x: 0, y: 1000 }, { x: 6000, y: 1000 }, { id: 'upper-wall' })
  const door = createOpening({
    id: 'upper-door',
    type: 'single-swing-door',
    hostWallId: wall.id,
    position: 2000,
    width: 900,
  })
  const floor = createFloor('Upper', { id: 'upper', elevation: 2700, walls: [wall] })
  return { ...floor, openings: [door] }
}

/**
 * An invented cottage of two stories: a wall and a chair on the ground floor, a wall with a door on
 * the upper floor, and a stair between them.
 */
export function cottageOfTwoStories(): Project {
  const project = createEmptyProject({
    name: 'Cottage',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const stair = createStair({
    id: 'stair',
    position: { x: 1500, y: 3000 },
    connection: { fromFloorId: 'ground', toFloorId: 'upper' },
  })
  return { ...project, floors: [groundFloor(), upperFloor()], stairs: [stair] }
}

/** An editor over the cottage with the ground floor active and these elements selected. */
export function buildEditorOfTwoStories(...keys: string[]): Editor {
  const session = createEditorSession(cottageOfTwoStories())
  const selection = createSelectionStore()
  selection.setSelection(keys.map(elementRefOf))
  return { session, selection, floorId: 'ground' }
}
