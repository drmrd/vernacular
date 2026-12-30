import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import {
  WALL_NODE_PREFIX,
  distanceAlongWall,
  openingStoneStates,
  openingStoneStatesOfGraph,
  outdoorFaces,
} from '../index'
import type { OpeningSceneNode } from './scene-graph'
import {
  PLAIN,
  stoneStory,
  doorWith,
  expectedState,
  graphOf,
  projectOf,
  stateOf,
  statesOf,
  storyInputOf,
  windowWith,
} from './opening-stones-test-support'
import { HOUSE_WALLS, roomRecord, wall } from './outdoor-faces-test-support'

/** A room against the east wall of the house, from 1000 to 3000 along it. */
const HOUSE_AND_NEIGHBOR = [
  ...HOUSE_WALLS,
  wall('neighbor-south', { x: 6000, y: 1000 }, { x: 8000, y: 1000 }),
  wall('neighbor-east', { x: 8000, y: 1000 }, { x: 8000, y: 3000 }),
  wall('neighbor-north', { x: 8000, y: 3000 }, { x: 6000, y: 3000 }),
]

describe('the stones of an opening at the ends of its outdoor face', () => {
  it('are none where a neighbor room covers the face, and stop where the face ends', () => {
    const openings = [
      windowWith({ id: 'covered', hostWallId: 'east', position: 2000, width: 900 }),
      windowWith({ hostWallId: 'east', position: 500, width: 900 }),
    ]

    const states = statesOf({ openings, walls: HOUSE_AND_NEIGHBOR, paint: stoneStory() })

    expect([...states.keys()]).toEqual(['opening:w'])
    expect(stateOf(states)).toEqual(expectedState({ sill: [-500, 500], lintel: [-500, 500] }))
  })

  it.each([
    ['50 from the corner', 550, { sill: [-550, 550], lintel: [-550, 600] }],
    ['stored past the end of the wall', 7000, { sill: [-550, 500], lintel: [-600, 500] }],
    ['stored before the start of the wall', -500, { sill: [-500, 550], lintel: [-500, 600] }],
  ] as const)('stop at the corner for a window %s', (_, position, expected) => {
    const states = statesOf({ openings: [windowWith({ position })], paint: stoneStory() })

    expect(stateOf(states)).toEqual(expectedState(expected))
  })
})

const SIDE_BY_SIDE = [
  windowWith({ id: 'first', position: 2470 }),
  windowWith({ id: 'second', position: 3530 }),
]

describe('the stones of openings that share a wall', () => {
  it('end at the middle of the gap between two windows', () => {
    const states = statesOf({ openings: SIDE_BY_SIDE, paint: stoneStory() })

    expect(stateOf(states, 'first')).toEqual(
      expectedState({ sill: [-550, 530], lintel: [-600, 530] }),
    )
    expect(stateOf(states, 'second')).toEqual(
      expectedState({ sill: [-530, 550], lintel: [-530, 600] }),
    )
  })

  it('end at one point between a door and a small high window', () => {
    const openings = [
      doorWith({ position: 2000 }),
      windowWith({ position: 2810, width: 600, sillHeight: 2250, height: 150 }),
    ]

    const states = statesOf({ openings, paint: stoneStory() })

    expect(stateOf(states, 'door')).toEqual(
      expectedState({
        type: 'single-swing-door',
        lintel: [-550, 480],
        up: { lintel: [2032, 2235] },
      }),
    )
    expect(stateOf(states)).toEqual(
      expectedState({ sill: [-330, 350], up: { sill: [2115, 2250] } }),
    )
  })

  it('are both kept by each of two windows drawn at one place', () => {
    const openings = [windowWith({ id: 'first' }), windowWith({ id: 'second' })]

    const states = statesOf({ openings, paint: stoneStory() })

    for (const id of ['first', 'second']) {
      expect(stateOf(states, id).stones.map((stone) => stone.part)).toEqual(['sill', 'lintel'])
    }
  })

  it('take no notice of an opening in another wall', () => {
    const across = windowWith({ id: 'across', hostWallId: 'north', position: 1940 })

    const states = statesOf({ openings: [windowWith(), across], paint: stoneStory() })

    for (const id of ['w', 'across']) {
      expect(stateOf(states, id)).toEqual(expectedState(PLAIN))
    }
  })

  it('are the same in any order of the openings', () => {
    const input = storyInputOf(projectOf({ openings: SIDE_BY_SIDE, paint: stoneStory() }))
    const statesInOrder = (openings: readonly OpeningSceneNode[]) =>
      openingStoneStates({ ...input, openings })

    const states = statesInOrder(input.openings)

    expect(states.size).toBe(2)
    expect(statesInOrder([...input.openings].reverse())).toEqual(states)
  })
})

describe('the stones of an opening under the top of its wall', () => {
  it.each([
    ['1200', 1200, { sill: [-550, 550], up: { sill: [1065, 1200] } }],
    ['1500, so that the top cuts it', 1500, { sill: [-550, 550], up: { sill: [1365, 1500] } }],
    ['the height of the wall', 2438, {}],
  ] as const)('have no lintel for a window with its bottom at %s', (_, sillHeight, expected) => {
    const states = statesOf({ openings: [windowWith({ sillHeight })], paint: stoneStory() })

    expect(stateOf(states)).toEqual(expectedState(expected))
  })

  it('are not shortened by an opening that lies wholly above the wall', () => {
    const above = windowWith({
      id: 'above',
      position: 4060,
      sillHeight: 2438,
      sill: { kind: 'stone', height: 250 },
    })

    const states = statesOf({ openings: [windowWith(), above], paint: stoneStory() })

    expect(stateOf(states)).toEqual(expectedState(PLAIN))
  })
})

describe('the stones of an opening in a wall that stands free', () => {
  const yardWall = wall('garden', { x: 1000, y: 9000 }, { x: 5000, y: 9000 })
  const project = () =>
    projectOf({
      openings: [windowWith({ hostWallId: 'garden', position: 2000 })],
      walls: [...HOUSE_WALLS, yardWall],
    })

  it.each([
    ['positive', 'right'],
    ['negative', 'left'],
  ] as const)('go on the side away from a %s facing', (facing, side) => {
    const openings = [
      windowWith({
        hostWallId: 'garden',
        position: 2000,
        orientation: { hinge: 'start', facing },
      }),
    ]

    const states = statesOf({ openings, walls: [...HOUSE_WALLS, yardWall] })

    expect(stateOf(states).side).toBe(side)
  })

  it('go on the side away from the room side, whatever the facing is', () => {
    const input = storyInputOf(project())

    const states = openingStoneStates({
      ...input,
      openings: input.openings.map((node) => ({
        ...node,
        roomSide: 'positive',
        orientation: { hinge: 'start', facing: 'negative' },
      })),
    })

    expect(stateOf(states).side).toBe('right')
  })
})

const HALVES = [...HOUSE_WALLS, wall('partition', { x: 3000, y: 0 }, { x: 3000, y: 4000 })]

const WEST_HALF = ['south', 'partition', 'north', 'west']
const EAST_HALF = ['south', 'east', 'north', 'partition']

describe('the stones of a window between a roofed room and a courtyard', () => {
  it.each([
    ['west', 'positive', { side: 'left', boundary: WEST_HALF }],
    ['west', 'negative', { side: 'left', boundary: WEST_HALF }],
    ['east', 'positive', { side: 'right', boundary: EAST_HALF }],
    ['east', 'negative', { side: 'right', boundary: EAST_HALF }],
  ] as const)(
    'go into a courtyard in the %s half for a window with a %s facing',
    (_, facing, { side, boundary }) => {
      const openings = [
        windowWith({
          hostWallId: 'partition',
          position: 2000,
          orientation: { hinge: 'start', facing },
        }),
      ]
      const roomRecords = [roomRecord(boundary, { purpose: 'courtyard' })]

      const states = statesOf({ openings, walls: HALVES, paint: stoneStory(), roomRecords })

      expect(stateOf(states)).toEqual(expectedState({ side, ...PLAIN }))
    },
  )
})

describe('the stones of the facet windows of a bay', () => {
  it('lie on the right side of each facet, within the ends of its face', () => {
    const house = { ...houseProject(houseFloor([southBay()])), paint: stoneStory() }
    const graph = graphOf(house)
    const faces = (graph.planGeometry ?? []).flatMap(outdoorFaces)

    const states = openingStoneStatesOfGraph(graph, house.paint)

    expect(states.size).toBe(3)
    for (const node of graph.openings) {
      const host = graph.walls.find(({ id }) => id === `${WALL_NODE_PREFIX}${node.hostWallId}`)
      const face = faces.find(({ wallId }) => wallId === node.hostWallId)
      if (!host || !face) throw new Error(`No facet for the window ${node.id}`)
      const center = distanceAlongWall(host, node.center)
      const state = states.get(node.id)
      expect(state?.side).toBe('right')
      expect(state?.stones).toHaveLength(2)
      for (const { along } of state?.stones ?? []) {
        expect(along.min).toBeGreaterThanOrEqual(face.fromMm - center - 0.001)
        expect(along.max).toBeLessThanOrEqual(face.toMm - center + 0.001)
      }
    }
  })
})

describe('a scene graph with no plan geometry', () => {
  it('has no stone states', () => {
    const project = projectOf({ paint: stoneStory() })
    const bare = { ...graphOf(project) }
    delete bare.planGeometry

    const states = openingStoneStatesOfGraph(bare, project.paint)

    expect(states.size).toBe(0)
  })
})
