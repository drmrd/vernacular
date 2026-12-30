import { describe, expect, it } from 'vitest'
import {
  HOUSE_CEILING_HEIGHT_MM,
  HOUSE_FLOOR_ID,
  houseProject,
  houseWall,
} from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import { roofParametersOf, setRoofForm } from '../commands/handlers/roof-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { createChimney, createFloor } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import { startingPorch } from '../porch/starting-porch'
import { twoPlaneRoofPresetFor } from '../registries/two-plane-roof-presets'
import { gableSidesOfEach, hip, withSides } from '../roof/ends-joining-another-roof-test-support'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { coverFaultOf, roofsOf } from './roof-cover-from-above-test-support'
import type { WallSceneNode } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const HALF_WALL_MM = 75
const OVERHANG_MM = 300
const HEIGHT_ABOVE_ROOF_MM = 900
/** The steep lower slope of the mansard is 2400 high, so its deck lies at 2700 + 2400. */
const MANSARD_DECK_MM = 5100
const ALL_EAVES = { south: 'eave', east: 'eave', north: 'eave', west: 'eave' } as const

const mainRoof = (): Roof => ({
  ...hip('main', [-HALF_WALL_MM, -HALF_WALL_MM, 12000 + HALF_WALL_MM, 6000 + HALF_WALL_MM]),
  overhang: OVERHANG_MM,
  rakeOverhang: OVERHANG_MM,
})

/** A wing whose inner end lies in the far slope of the main roof, 675 mm from its north eave. */
const wing = (): Roof => ({
  ...withSides(hip('wing', [4000, -3000, 8000, 5400]), { south: 'gable' }),
  overhang: OVERHANG_MM,
  rakeOverhang: OVERHANG_MM,
})

const mansardParameters = () => ({
  ...roofParametersOf(mainRoof()),
  ...twoPlaneRoofPresetFor('victorian', 'mansard'),
})

function wallsOfTheHouse() {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: 12000, y: 0 },
    { x: 12000, y: 6000 },
    { x: 0, y: 6000 },
  ]
  return ['south', 'east', 'north', 'west'].map((id, index) =>
    houseWall(id, corners[index]!, corners[(index + 1) % corners.length]!),
  )
}

/**
 * An invented house with a roofed porch along its north wall, a box bay on that wall under the
 * porch roof, and two chimneys: one on the inner end of the wing and one beside it.
 */
function houseWithAWing(): Project {
  const walls = wallsOfTheHouse()
  const porch = startingPorch({
    id: 'north-porch',
    corners: [
      { x: 5000, y: 6000 + HALF_WALL_MM },
      { x: 11000, y: 6000 + HALF_WALL_MM },
      { x: 11000, y: 8000 + HALF_WALL_MM },
      { x: 5000, y: 8000 + HALF_WALL_MM },
    ],
    walls,
    period: 'victorian',
  })
  const bay = sampleBoxBay({ hostWallId: 'north', side: 'negative', position: 4500 })
  const floor = createFloor('Ground', {
    id: HOUSE_FLOOR_ID,
    walls,
    defaultCeilingHeight: HOUSE_CEILING_HEIGHT_MM,
  })
  const chimneys = [
    { id: 'on-the-end', position: { x: 6000, y: 5100 } },
    { id: 'beside-the-end', position: { x: 3000, y: 5100 } },
  ].map(({ id, position }) =>
    createChimney({
      id,
      position,
      width: 600,
      depth: 600,
      baseFloorId: HOUSE_FLOOR_ID,
      heightAboveRoof: HEIGHT_ABOVE_ROOF_MM,
    }),
  )
  const roofs = [mainRoof(), wing()]
  return { ...houseProject({ ...floor, roofs, porches: [porch], bays: [bay] }), chimneys }
}

/** What each roof covers in plan with its overhangs: the main roof, the wing, and the porch. */
function outlinesWithOverhangs(project: Project) {
  const porchOverhang = project.floors[0]!.porches![0]!.roof!.overhang
  return [
    { west: -375, east: 12375, south: -375, north: 6375 },
    { west: 3700, east: 8300, south: -3300, north: 0 },
    {
      west: 5000 - porchOverhang,
      east: 11000 + porchOverhang,
      south: 6000,
      north: 8075 + porchOverhang,
    },
  ]
}

/** The house on a live document, with a scene that is derived again after each press. */
function pressedHouse() {
  const project = houseWithAWing()
  const dispatcher = dispatcherFor(project)
  const derive = createSceneGraphDeriver()
  derive(project)
  const press = (parameters: ReturnType<typeof roofParametersOf>) => {
    const command = setRoofForm(HOUSE_FLOOR_ID, 'main', { kinds: ALL_EAVES, parameters })
    expect(dispatcher.dispatch(command).status).toBe('applied')
  }
  return { dispatcher, press, sceneNow: () => derive(project), project }
}

const topsOf = (scene: ReturnType<ReturnType<typeof createSceneGraphDeriver>>) =>
  nodesOf(scene, chimneyKind).map(({ top }) => top)

/** The walls without the roofs that pass below their tops, which change with each form of a roof. */
const plain = (walls: readonly WallSceneNode[]) =>
  walls.map((wall) => ({ ...wall, roofBelowTop: undefined }))

describe('the inner end of a wing that a press on the main roof changes', () => {
  it('keeps the porch, the bay, and the chimneys in line with the roofs around it', () => {
    const { dispatcher, press, sceneNow, project } = pressedHouse()
    const before = structuredClone(project)
    const outlines = outlinesWithOverhangs(project)
    const { walls, rooms, openings } = sceneNow()
    const plainTops = topsOf(sceneNow())

    const presses = [
      { parameters: mansardParameters(), gables: ['south', 'north'], isMansard: true },
      { parameters: roofParametersOf(mainRoof()), gables: ['south'], isMansard: false },
    ]
    for (const { parameters, gables, isMansard } of presses) {
      press(parameters)

      const scene = sceneNow()
      const mansardTop = MANSARD_DECK_MM + HEIGHT_ABOVE_ROOF_MM
      expect(gableSidesOfEach(project.floors[0]!.roofs!)).toEqual([
        ['main', []],
        ['wing', gables],
      ])
      expect(coverFaultOf(roofsOf(project), outlines)).toEqual({ missing: 0, twice: 0, outside: 0 })
      expect(roofsOf(project).map((roof) => roof.edgesAboveAnotherRoof)).toEqual([[], [], []])
      expect(topsOf(scene)).toEqual(isMansard ? [mansardTop, mansardTop] : plainTops)
      expect(scene).toEqual(createSceneGraphDeriver()(project))
      expect(plain(scene.walls)).toEqual(plain(walls))
      expect({ rooms: scene.rooms, openings: scene.openings }).toEqual({ rooms, openings })
      expect(project.floors[0]!.porches).toEqual(before.floors[0]!.porches)
      expect(nodesOf(scene, porchKind)).toHaveLength(1)
    }

    dispatcher.undo()
    dispatcher.undo()
    expect(project).toEqual(before)
  })
})
