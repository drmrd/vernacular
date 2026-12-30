import { describe, expect, it } from 'vitest'

import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import { addWall, registerWallCommands, setWallThickness } from '../commands/handlers/wall-commands'
import type { ProjectCommandMap } from '../commands/project-command-map'
import type { Project } from '../model/types'
import {
  BENT_FACE_MM,
  STEP_CORNERS,
  inARow,
  stepThickness,
} from '../topology/room-at-a-wall-step-test-support'
import { faceRuns, houseUnder, upperRoomAt, type UpperLine } from './outer-wall-faces-test-support'
import { GROUND, floorWithWalls, projectOf } from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'

const STEP_AREA_MM2 = 20_659_006
const AREA_TOLERANCE_MM2 = 10
const INSIDE = { x: 1500, y: 1500 }

const nextCorner = (side: number) => STEP_CORNERS[(side + 1) % STEP_CORNERS.length]!

function stepRoomNode() {
  const lines: UpperLine[] = STEP_CORNERS.map((from, side) => {
    const to = nextCorner(side)
    return [from.x, from.y, to.x, to.y, stepThickness(side)]
  })
  return upperRoomAt(deriveSceneGraph(houseUnder(lines)), INSIDE)
}

describe('the outer outline of a room at a step between two walls', () => {
  it('steps along the end of the thick wall', () => {
    const step = [
      { x: 3000, y: -305 },
      { x: 3000, y: -BENT_FACE_MM },
    ] as const

    expect(inARow(stepRoomNode().outerPolygon ?? [], step)).toBe(true)
  })

  it('has the face of each wall behind it along that face', () => {
    expect(faceRuns(stepRoomNode())).toEqual([
      'upper-0 right: -57,-305 to 3000,-305',
      'upper-1 right: 3000,-59 to 5955,733',
      'upper-2 right: 5955,733 to 5955,4057',
      'upper-3 right: -57,4057 to 5955,4057',
      'upper-4 right: -57,-305 to -57,4057',
    ])
  })
})

describe('the area of a room with a step that commands draw', () => {
  it('ends at the drawn faces of its walls', () => {
    const registry = new CommandRegistry<Project, ProjectCommandMap>()
    registerWallCommands(registry)
    const dispatcher = new Dispatcher(projectOf([floorWithWalls(GROUND, 0, [])]), registry)

    STEP_CORNERS.forEach((start, side) => {
      dispatcher.dispatch(addWall(GROUND, start, nextCorner(side)))
    })
    const [first] = dispatcher.committed().floors[0]!.walls
    dispatcher.dispatch(setWallThickness(GROUND, first!.id, stepThickness(0)))

    const [room] = deriveSceneGraph(dispatcher.committed()).rooms
    expect(Math.abs((room?.area ?? 0) - STEP_AREA_MM2)).toBeLessThan(AREA_TOLERANCE_MM2)
  })
})
