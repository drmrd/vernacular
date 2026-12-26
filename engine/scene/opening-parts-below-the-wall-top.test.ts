import { describe, expect, it } from 'vitest'

import {
  createEmptyProject,
  createFloor,
  createOpening,
  createSceneGraphDeriver,
  createWall,
  deriveSceneGraph,
  openingPartMotion,
  setFloorCeilingHeight,
  type OpeningSceneNode,
  type Project,
} from '../../core'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildOpeningFill, openingFillSashOf } from './opening-fill-builder'
import { applyOpeningMotion } from './opening-motion'
import { meshesOf, PRECISION, worldBoxOf } from './opening-motion-test-support'

const WALL_TOP = 2438

/** A project with one wall of 4000, `wallTop` high, and one opening in the middle of it. */
function houseWith(
  wallTop: number,
  opening: { type: string; height: number; sillHeight: number },
): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'w', thickness: 114 })
  const floor = createFloor('Ground', { id: 'g', walls: [wall], defaultCeilingHeight: wallTop })
  const openings = [createOpening({ ...opening, width: 900, hostWallId: 'w', position: 2000 })]
  project.floors = [{ ...floor, openings }]
  return project
}

const fillOf = (node: OpeningSceneNode) => buildOpeningFill(node, new NeutralMaterialProvider())

describe('the built leaf of a door on a floor whose ceiling is lowered below its head', () => {
  it('ends at the top of the wall, and is whole again after an undo', () => {
    const door = { type: 'single-swing-door', height: 2032, sillHeight: 0 }
    const project = houseWith(WALL_TOP, door)
    const dispatcher = projectDispatcher(project)
    const derive = createSceneGraphDeriver()
    const highestPoint = () => worldBoxOf(fillOf(derive(project).openings[0]!)).max.y
    const before = highestPoint()

    dispatcher.dispatch(setFloorCeilingHeight('g', 2000))
    const lowered = highestPoint()
    dispatcher.undo()
    const undone = highestPoint()

    expect({ before, lowered, undone }).toEqual({
      before: expect.closeTo(2022, PRECISION) as number,
      lowered: expect.closeTo(2000, PRECISION) as number,
      undone: expect.closeTo(2022, PRECISION) as number,
    })
  })
})

describe('the raised lower sash of a hung window whose head is above the top of its wall', () => {
  it('stops at the top of the wall', () => {
    const type = 'double-hung-window'
    const project = houseWith(WALL_TOP, { type, height: 1800, sillHeight: 900 })
    const node = deriveSceneGraph(project).openings[0]!
    const fill = fillOf(node)

    applyOpeningMotion(fill, openingPartMotion(type, node, 'lower'), 1)

    const lowerSash = meshesOf(fill).filter((mesh) => openingFillSashOf(mesh) === 'lower')
    const highest = Math.max(...lowerSash.map((mesh) => worldBoxOf(mesh).max.y))
    expect(highest).toBeCloseTo(WALL_TOP, PRECISION)
  })
})

describe('the open sash of an awning window whose head is above the top of its wall', () => {
  it('hangs level with the top of the wall', () => {
    const type = 'awning-window'
    const wallTop = 2000
    const project = houseWith(wallTop, { type, height: 600, sillHeight: 1500 })
    const node = deriveSceneGraph(project).openings[0]!
    const fill = fillOf(node)

    applyOpeningMotion(fill, openingPartMotion(type, node, 'primary'), 1)

    const { min, max } = worldBoxOf(fill)
    expect((min.y + max.y) / 2).toBeCloseTo(wallTop, PRECISION)
  })
})
