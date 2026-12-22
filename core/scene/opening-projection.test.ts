import { describe, expect, it } from 'vitest'
import { HOUSE_CLEAR_AREA_MM2, houseFloor, houseProject } from '../bay/bay-house-test-support'
import { createOpening } from '../model/factories'
import type { Opening } from '../model/types'
import { deriveSceneGraph } from './scene-graph'

const DEEP_PROJECTION_MM = 500

function opening(type: string, projection?: number): Opening {
  return {
    ...createOpening({
      id: 'window-1',
      type,
      hostWallId: 'south',
      position: 4000,
      width: 900,
    }),
    ...(projection === undefined ? {} : { projection }),
  }
}

function roomsWith(window: Opening) {
  const project = houseProject(houseFloor([], { openings: [window] }))
  return deriveSceneGraph(project).rooms
}

describe('a garden window in the scene graph', () => {
  it('leaves the room and its area as they are, whatever its projection', () => {
    const [flush] = roomsWith(opening('double-hung-window'))
    const [garden] = roomsWith(opening('garden-window'))
    const [deep] = roomsWith(opening('garden-window', DEEP_PROJECTION_MM))

    expect(garden?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2, -1)
    expect(garden?.clearPolygon).toEqual(flush?.clearPolygon)
    expect(deep?.clearPolygon).toEqual(flush?.clearPolygon)
  })

  it('stays a single opening node of its own host wall', () => {
    const project = houseProject(houseFloor([], { openings: [opening('garden-window')] }))

    const nodes = deriveSceneGraph(project).openings

    expect(nodes.map(({ type, hostWallId }) => ({ type, hostWallId }))).toEqual([
      { type: 'garden-window', hostWallId: 'south' },
    ])
  })
})
