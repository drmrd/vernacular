import { describe, expect, it } from 'vitest'
import { houseProject } from '../bay/bay-house-test-support'
import { cutWallsOfFloor, openingSpansAlong } from '../index'
import { createFloor, createOpening, createWall } from '../model/factories'
import { deriveSceneGraph } from './scene-graph'

const WALL_MM = 4000

/** One wall with the id `south` and a door 900 wide, centered 1500 from its start. */
function sceneWithADoor() {
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_MM, y: 0 }, { id: 'south' })
  const door = createOpening({
    id: 'door',
    type: 'single-swing-door',
    hostWallId: 'south',
    position: 1500,
    width: 900,
  })
  const floor = { ...createFloor('Ground', { id: 'ground', walls: [wall] }), openings: [door] }
  return deriveSceneGraph(houseProject(floor))
}

const runOf = (wallId: string, from = 0, to = WALL_MM) => ({
  wallId,
  start: { x: from, y: 0 },
  end: { x: to, y: 0 },
})

describe('openingSpansAlong', () => {
  it('gives the clear span of an opening of the wall, measured from the start of the run', () => {
    const { openings } = sceneWithADoor()

    expect(openingSpansAlong(runOf('south'), openings)).toEqual([{ from: 1050, to: 1950 }])
  })

  it('gives no span for an opening of another wall', () => {
    const { openings } = sceneWithADoor()

    expect(openingSpansAlong(runOf('north'), openings)).toEqual([])
  })

  it('gives the span of an opening of a wall that the run covers', () => {
    const { openings } = sceneWithADoor()
    const run = { ...runOf('north'), covers: ['south'] }

    expect(openingSpansAlong(run, openings)).toEqual([{ from: 1050, to: 1950 }])
  })

  it('leaves a span that passes the start of the run unclamped', () => {
    const { openings } = sceneWithADoor()

    expect(openingSpansAlong(runOf('south', 1500), openings)).toEqual([{ from: -450, to: 450 }])
  })
})

describe('cutWallsOfFloor', () => {
  it('cuts a wall with a construction profile at the thickness of its layers', () => {
    const [node] = sceneWithADoor().walls
    const profiled = { ...node!, thickness: 114, constructionProfile: 'solid-masonry-brick' }

    const ys = cutWallsOfFloor([profiled], [])
      .solid.flat()
      .map((point) => point.y)

    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(231)
  })
})
