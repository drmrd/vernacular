import { describe, expect, it } from 'vitest'
import {
  HOUSE_CLEAR_AREA_MM2,
  SAMPLE_BAY_CENTER_CORNERS,
  expectPoint,
  houseFloor,
  houseProject,
  southBay,
} from '../bay/bay-house-test-support'
import { SAMPLE_WINDOW } from '../bay/bay-test-support'
import { pathEnd, pathStart } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import { createChimney, createFloor, createOpening, createWall } from '../model/factories'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const BAY_ELEMENT = { kind: 'bay', id: 'bay-1' }
/** The floor inside the facets of the sample bay: 600 deep, 2337.868 wide, and 1137.868 in front. */
const SAMPLE_BAY_GAIN_MM2 = 1_042_721

function graphWith(bays: readonly Bay[]) {
  return deriveSceneGraph(houseProject(houseFloor(bays)))
}

describe('the wall nodes of a floor with no bay', () => {
  it('are the same from a deriver that keeps its nodes', () => {
    const project = houseProject(houseFloor([]))

    expect(createSceneGraphDeriver()(project).walls).toEqual(deriveSceneGraph(project).walls)
  })
})

describe('the wall nodes of a floor with a bay', () => {
  it('are the drawn walls in their order, and then one node for each facet', () => {
    const graph = graphWith([southBay()])

    expect(graph.walls.map(({ id }) => id)).toEqual([
      'wall:south',
      'wall:east',
      'wall:north',
      'wall:west',
      'wall:bay:bay-1:facet:0',
      'wall:bay:bay-1:facet:1',
      'wall:bay:bay-1:facet:2',
    ])
    expect(graph.elements.wall).toBe(graph.walls)
  })

  it('carry the path of their facet, the height of the story, and the element of the bay', () => {
    const facets = graphWith([southBay()]).walls.slice(4)

    expect(facets).toHaveLength(3)
    facets.forEach((facet, index) => {
      expect(facet).toMatchObject({
        kind: 'wall',
        floorId: 'ground',
        element: BAY_ELEMENT,
        thickness: 150,
        height: 2700,
      })
      expectPoint(pathStart(facet.path), SAMPLE_BAY_CENTER_CORNERS[index]!)
      expectPoint(pathEnd(facet.path), SAMPLE_BAY_CENTER_CORNERS[index + 1]!)
    })
  })

  it('have the open stretch on the node of the host wall only', () => {
    const { walls } = graphWith([southBay()])

    expect(walls.find(({ id }) => id === 'wall:south')?.openStretches).toEqual([
      { from: 2800, to: 5200 },
    ])
    expect(walls.filter((wall) => 'openStretches' in wall).map(({ id }) => id)).toEqual([
      'wall:south',
    ])
  })

  it('stand on the floor of their bay when two floors have one', () => {
    const upperWalls = [createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'upper-south' })]
    const upper = {
      ...createFloor('Upper', { id: 'upper', elevation: 3000, walls: upperWalls }),
      bays: [southBay({ id: 'bay-2', hostWallId: 'upper-south' })],
    }

    const { walls } = deriveSceneGraph(houseProject(houseFloor([southBay()]), upper))

    expect(walls.map(({ floorId, element }) => `${floorId} ${element.kind}:${element.id}`)).toEqual(
      [
        'ground wall:south',
        'ground wall:east',
        'ground wall:north',
        'ground wall:west',
        ...Array<string>(3).fill('ground bay:bay-1'),
        'upper wall:upper-south',
        ...Array<string>(3).fill('upper bay:bay-2'),
      ],
    )
  })
})

describe('the opening nodes of a floor with a bay', () => {
  const door = createOpening({
    id: 'door',
    type: 'single-swing-door',
    hostWallId: 'south',
    position: 1500,
    width: 900,
  })

  it('are the openings of the floor, and then one node for each window of the bay', () => {
    const floor = houseFloor([southBay()], { openings: [door] })

    const { openings } = deriveSceneGraph(houseProject(floor))

    expect(openings.map(({ id, hostWallId }) => [id, hostWallId])).toEqual([
      ['opening:door', 'south'],
      ['opening:bay:bay-1:window:0', 'bay:bay-1:facet:0'],
      ['opening:bay:bay-1:window:1', 'bay:bay-1:facet:1'],
      ['opening:bay:bay-1:window:2', 'bay:bay-1:facet:2'],
    ])
  })

  it('stand in the middle of their facet, with the room on their inner side', () => {
    const windows = graphWith([southBay()]).openings

    // The middles of the facets, and the direction of each from the start of the wall.
    const places = [
      { center: { x: 3100, y: -300 }, along: { x: Math.SQRT1_2, y: -Math.SQRT1_2 } },
      { center: { x: 4000, y: -600 }, along: { x: 1, y: 0 } },
      { center: { x: 4900, y: -300 }, along: { x: Math.SQRT1_2, y: Math.SQRT1_2 } },
    ]
    expect(windows).toHaveLength(3)
    windows.forEach((window, index) => {
      expect(window).toMatchObject({
        ...SAMPLE_WINDOW,
        kind: 'opening',
        element: BAY_ELEMENT,
        hostThickness: 150,
        roomSide: 'positive',
      })
      expectPoint(window.center, places[index]!.center)
      expectPoint(window.along, places[index]!.along)
    })
    expect(windows[1]?.width).toBeCloseTo(900, 3)
  })
})

describe('the room node of a floor with a bay', () => {
  it('has the area of the bay, less the chimney stack that stands in it', () => {
    const project = houseProject(houseFloor([southBay()]))
    const stack = createChimney({
      id: 'stack',
      baseFloorId: 'ground',
      position: { x: 4000, y: -100 },
      width: 600,
      depth: 400,
    })

    const [whole] = deriveSceneGraph(project).rooms
    const [cut] = deriveSceneGraph({ ...project, chimneys: [stack] }).rooms

    expect(whole?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2 + SAMPLE_BAY_GAIN_MM2, -1)
    expect(cut?.area).toBeCloseTo(HOUSE_CLEAR_AREA_MM2 + SAMPLE_BAY_GAIN_MM2 - 600 * 400, -1)
  })
})

describe('a bay that does not fit on its wall', () => {
  it('leaves the scene of the drawn walls and is named in the plan geometry', () => {
    const graph = graphWith([southBay({ width: 7800 })])

    expect(graph.walls).toEqual(graphWith([]).walls)
    expect(graph.openings).toEqual([])
    expect(graph.planGeometry?.[0]?.setAside.bayIds).toEqual(['bay-1'])
  })
})
