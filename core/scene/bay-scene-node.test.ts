import { describe, expect, it } from 'vitest'
import {
  SAMPLE_BAY_CENTER_CORNERS,
  expectRing,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { sampleBay, sampleBoxBay } from '../bay/bay-test-support'
import { createFloor, createWall } from '../model/factories'
import { BAY_KIND_ID } from './bay-kind'
import { bayNodesOf, bayNodesOfHouse } from './bay-scene-node-test-support'
import { deriveSceneGraph } from './scene-graph'

const BAY_ELEMENT = { kind: 'bay', id: 'bay-1' }

describe('the node of a canted bay that fits', () => {
  const bay = southBay({ headHeight: 2200 })
  const [node] = bayNodesOfHouse(bay)

  it('is the one node of the graph, named by its bay, its floor, and its host wall', () => {
    expect(bayNodesOfHouse(bay)).toHaveLength(1)
    expect(node).toMatchObject({
      id: 'bay:bay-1',
      kind: BAY_KIND_ID,
      element: BAY_ELEMENT,
      floorId: 'ground',
      hostWallId: 'south',
      fits: true,
    })
  })

  it('has the corners of the projection at the centerlines, from the wall at its start', () => {
    // (2800, 0), (3400, -600), (4600, -600), (5200, 0): 600 deep at 45 degrees, on 2800 to 5200.
    expectRing(node?.outline ?? [], SAMPLE_BAY_CENTER_CORNERS)
  })

  it('has its span on the host wall as distances from the start of the wall', () => {
    expect(node?.span).toEqual({ from: 2800, to: 5200 })
  })

  it('has the values of the bay as they are stored', () => {
    expect(node?.values).toEqual(bay)
  })
})

describe('the node of a bay of another form or place', () => {
  it('follows a box bay, which stands square to its wall', () => {
    const [node] = bayNodesOfHouse(sampleBoxBay({ side: 'negative' }))

    // 1800 wide on 3100 to 4900, 450 deep.
    expectRing(node?.outline ?? [], [
      { x: 3100, y: 0 },
      { x: 3100, y: -450 },
      { x: 4900, y: -450 },
      { x: 4900, y: 0 },
    ])
    expect(node?.span).toEqual({ from: 3100, to: 4900 })
    expect(node?.fits).toBe(true)
  })

  it('stands where it is drawn when its wall is too short for its stored place', () => {
    const stored = southBay({ position: 7000 })

    const [node] = bayNodesOfHouse(stored)

    // The east end would be 8200, past the wall. The bay slides back to 8000 - 150 - 1200 = 6650,
    // so it stands on 5450 to 7850, and its corners are those of the sample bay moved 2650 east.
    expect(node?.span).toEqual({ from: 5450, to: 7850 })
    expectRing(node?.outline ?? [], [
      { x: 5450, y: 0 },
      { x: 6050, y: -600 },
      { x: 7250, y: -600 },
      { x: 7850, y: 0 },
    ])
    expect(node?.values).toEqual(stored)
    expect(node?.fits).toBe(true)
  })

  it.each([
    ['drawn from its start to its end', houseWalls()],
    [
      'drawn from its end to its start',
      houseWalls().map((wall) =>
        wall.id === 'south' ? houseWall('south', wall.end, wall.start) : wall,
      ),
    ],
  ])(
    'has the same outline on a wall %s, with the facets numbered from the wall start',
    (_, walls) => {
      // On the reversed wall the positive side is the south side, and the start is at x = 8000.
      // The bay is 2400 wide at 2500 from the start: 1300 to 3700, so x from 6700 to 4300.
      const reversed = walls.some((wall) => wall.id === 'south' && wall.start.x === 8000)
      const bay = sampleBay({
        side: reversed ? 'positive' : 'negative',
        position: reversed ? 2500 : 5500,
      })

      const [node] = bayNodesOf(houseProject(houseFloor([bay], { walls })))

      // Along the wall the corners are 600 apart on the sides, and the front is 1200 long.
      expect(node?.span).toEqual(reversed ? { from: 1300, to: 3700 } : { from: 4300, to: 6700 })
      expectRing(
        node?.outline ?? [],
        reversed
          ? [
              { x: 6700, y: 0 },
              { x: 6100, y: -600 },
              { x: 4900, y: -600 },
              { x: 4300, y: 0 },
            ]
          : [
              { x: 4300, y: 0 },
              { x: 4900, y: -600 },
              { x: 6100, y: -600 },
              { x: 6700, y: 0 },
            ],
      )
    },
  )
})

describe('the node of a bay that is set aside', () => {
  it('stays, with the span of its place, no facets, and the mark of that span on the wall', () => {
    const tooWide = southBay({ id: 'too-wide', width: 7800 })

    const [node] = bayNodesOfHouse(tooWide)

    // 7800 wide at 4000 is 100 to 7900, which leaves less than a wall thickness at each end.
    expect(node).toMatchObject({ id: 'bay:too-wide', hostWallId: 'south', fits: false })
    expect(node?.span).toEqual({ from: 100, to: 7900 })
    expectRing(node?.outline ?? [], [
      { x: 100, y: 0 },
      { x: 7900, y: 0 },
    ])
    expect(node?.values).toEqual(tooWide)
  })

  it('is no node at all when its host wall is not on the floor', () => {
    expect(bayNodesOfHouse(southBay({ hostWallId: 'gone' }))).toEqual([])
  })

  it('is no second node for a later bay that has the id of an earlier one', () => {
    const first = southBay({ id: 'twin', position: 1500 })
    const later = southBay({ id: 'twin', position: 6000 })

    const nodes = bayNodesOfHouse(first, later)

    expect(nodes.map(({ id }) => id)).toEqual(['bay:twin'])
    expect(nodes[0]?.span).toEqual({ from: 300, to: 2700 })
  })
})

describe('the nodes of a graph with several bays', () => {
  it('follow the record, so that a number among the bays means the same thing everywhere', () => {
    const nodes = bayNodesOfHouse(
      southBay({ id: 'first', position: 1500 }),
      southBay({ id: 'second', position: 6000 }),
    )

    expect(nodes.map(({ id, fits }) => [id, fits])).toEqual([
      ['bay:first', true],
      ['bay:second', true],
    ])
  })

  it('take the floor of each bay', () => {
    const upperWalls = [createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'upper-south' })]
    const upper = {
      ...createFloor('Upper', { id: 'upper', elevation: 3000, walls: upperWalls }),
      bays: [southBay({ id: 'bay-2', hostWallId: 'upper-south' })],
    }

    const nodes = bayNodesOf(houseProject(houseFloor([southBay()]), upper))

    expect(nodes.map(({ id, floorId }) => [id, floorId])).toEqual([
      ['bay:bay-1', 'ground'],
      ['bay:bay-2', 'upper'],
    ])
  })
})

describe('the graph of floors with no bay', () => {
  it('holds no bay nodes and no bay kind entry', () => {
    const graph = deriveSceneGraph(houseProject(houseFloor()))

    expect(BAY_KIND_ID in graph.elements).toBe(false)
  })
})
