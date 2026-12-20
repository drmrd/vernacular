import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { everyRoofProject } from '../../../bridge/react/every-roof-harness-fixtures'
import {
  deriveRoomNodesForFloor,
  edgeKindsForForm,
  pointInPolygon,
  roomTarget,
  setRoofEdgeKinds,
  setRoofParameters,
  addRoofs,
  BUILTIN_ELEMENT_KINDS,
  createRoof,
  deriveSceneGraph,
  setRoomPurpose,
  type Point,
  type Project,
  type Roof,
  type ProjectCommand,
} from '../../../core'
import { planHitTest } from '../../plan/plan-hit-test'
import { chooseShape } from './roof-tool-sides-test-support'
import {
  armRoofTool,
  coverStory,
  GROUND_FLOOR_ID,
  mountRoofTool,
  planNotice,
  UPPER_FLOOR_ID,
} from './roof-tool-test-support'

const BUILT_BY_TOOLS = ['main-hip', 'cross-gable', 'wing-roof', 'bay-roof', 'covered-roof']
const CROSS_GABLE_FRONT_LEFT: Point = { x: 3000, y: -1000 }
const CROSS_GABLE_BACK_RIGHT: Point = { x: 7000, y: 3500 }
const WING_FRONT_LEFT: Point = { x: 10_000, y: 0 }
const WING_BACK_RIGHT: Point = { x: 14_000, y: 5000 }
const BAY_CORNERS: readonly Point[] = [
  { x: 400, y: 0 },
  { x: 1000, y: -600 },
  { x: 2200, y: -600 },
  { x: 2800, y: 0 },
]
const BAY_PITCH = 0.5
const BAY_OVERHANG_MM = 300
const COURT_CENTER: Point = { x: 12_000, y: 7000 }
const MAIN_EAST_WALL_FACE_MM = 10_000
const BAY_ROOF_ID = 'bay-roof'
const WING_ROOF_ID = 'wing-roof'
const CROSS_GABLE_ID = 'cross-gable'
const MAIN_HIP_ID = 'main-hip'
const COVERED_ROOF_ID = 'covered-roof'
const PERIOD_PITCH = 0.75
const PERIOD_OVERHANG_MM = 400
const HIT_TOLERANCE_MM = 50

interface NormalRoof {
  readonly pitch: number
  readonly overhang: number
  readonly rakeOverhang: number
  readonly plateHeight: number | undefined
  readonly edges: readonly { readonly x: number; readonly y: number; readonly kind: string }[]
}

/** A roof with ids dropped, corners in whole millimeters, and the outline started at its southwest corner. */
function normalized(roof: Roof): NormalRoof {
  const edges = roof.outline.map((edge) => ({
    x: Math.round(edge.start.x) + 0,
    y: Math.round(edge.start.y) + 0,
    kind: edge.kind,
  }))
  const first = edges.reduce(
    (best, edge, index) =>
      edge.x < edges[best]!.x || (edge.x === edges[best]!.x && edge.y < edges[best]!.y)
        ? index
        : best,
    0,
  )
  return {
    pitch: roof.pitch,
    overhang: roof.overhang,
    rakeOverhang: roof.rakeOverhang,
    plateHeight: roof.plateHeight,
    edges: [...edges.slice(first), ...edges.slice(0, first)],
  }
}

function roofsOf(project: Project, floorId: string): readonly Roof[] {
  return project.floors.find((floor) => floor.id === floorId)?.roofs ?? []
}

function normalizedRoofs(roofs: readonly Roof[]): NormalRoof[] {
  return roofs
    .map(normalized)
    .sort((a, b) => a.edges[0]!.x - b.edges[0]!.x || a.edges[0]!.y - b.edges[0]!.y)
}

function fixtureRoof(roofId: string): Roof {
  const roof = [GROUND_FLOOR_ID, UPPER_FLOOR_ID]
    .flatMap((floorId) => roofsOf(everyRoofProject(), floorId))
    .find((candidate) => candidate.id === roofId)
  expect(roof, roofId).toBeDefined()
  return roof as Roof
}

type RoomRecord = NonNullable<Project['roomRecords']>[number]

function withoutPurpose(record: RoomRecord): RoomRecord {
  const copy = { ...record }
  delete copy.purpose
  return copy
}

/** The fixture without the roofs the tools build and without the court's purpose. */
function withoutToolBuiltRoofs(): Project {
  const project = everyRoofProject()
  return {
    ...project,
    floors: project.floors.map((floor) => ({
      ...floor,
      roofs: (floor.roofs ?? []).filter((roof) => !BUILT_BY_TOOLS.includes(roof.id)),
    })),
    roomRecords: (project.roomRecords ?? []).map((record) => withoutPurpose(record)),
  }
}

async function mountArmed() {
  const mounted = mountRoofTool({ project: withoutToolBuiltRoofs() })
  await armRoofTool()
  return mounted
}

type Mounted = Awaited<ReturnType<typeof mountArmed>>

function dispatch(mounted: Mounted, command: ProjectCommand): void {
  act(() => mounted.session.dispatch(command))
}

async function drawCrossGable(mounted: Mounted): Promise<void> {
  await chooseShape('Rectangle')
  mounted.changeActiveFloor(UPPER_FLOOR_ID)
  mounted.pressAt(CROSS_GABLE_FRONT_LEFT)
  mounted.pressAt(CROSS_GABLE_BACK_RIGHT)
  const [roof] = mounted.roofsOn(UPPER_FLOOR_ID).slice(-1)
  dispatch(
    mounted,
    setRoofEdgeKinds(UPPER_FLOOR_ID, roof!.id, edgeKindsForForm(roof!.outline, 'gable')),
  )
}

/**
 * The wing roof's west corners lie on the outer face of the upper wall, 100 mm east of the shared
 * wall center line the Roof tool would snap to, so snapping is off. Its west side goes against that
 * wall by itself.
 */
async function drawWingRoof(mounted: Mounted): Promise<void> {
  await chooseShape('Rectangle')
  mounted.changeActiveFloor(GROUND_FLOOR_ID)
  mounted.turnSnappingOff()
  mounted.pressAt(WING_FRONT_LEFT)
  mounted.pressAt(WING_BACK_RIGHT)
}

/**
 * The bay roof's back corners lie on the outer face of the upper wall in front of it, so snapping
 * is off, and its back side goes against that wall by itself. The tool places the period's pitch
 * and overhang, and the fixture's bay roof has its own, so the test sets those two.
 */
async function drawBayRoof(mounted: Mounted): Promise<void> {
  await chooseShape('Corners')
  mounted.changeActiveFloor(GROUND_FLOOR_ID)
  mounted.turnSnappingOff()
  for (const corner of [...BAY_CORNERS, BAY_CORNERS[0]!]) mounted.pressAt(corner)
  const [roof] = mounted.roofsOn(GROUND_FLOOR_ID).slice(-1)
  dispatch(
    mounted,
    setRoofParameters(GROUND_FLOOR_ID, roof!.id, {
      pitch: BAY_PITCH,
      overhang: BAY_OVERHANG_MM,
      rakeOverhang: BAY_OVERHANG_MM,
    }),
  )
}

/**
 * The Roof tool refuses a roof that another roof covers, so the covered roof arrives the way a
 * plan file would bring it: one add-roofs command with the fixture's corners.
 */
function addCoveredRoof(mounted: Mounted): Point {
  const fixture = fixtureRoof(COVERED_ROOF_ID)
  const roof = createRoof({
    id: COVERED_ROOF_ID,
    edges: fixture.outline.map(({ start }) => ({ start })),
    pitch: PERIOD_PITCH,
    overhang: PERIOD_OVERHANG_MM,
  })
  dispatch(mounted, addRoofs(UPPER_FLOOR_ID, [roof]))
  const corners = roof.outline.map((edge) => edge.start)
  return {
    x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
    y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length,
  }
}

function setCourtyardPurpose(mounted: Mounted): void {
  const project = mounted.session.getProject()
  const ground = project.floors.find((floor) => floor.id === GROUND_FLOOR_ID)!
  const court = deriveRoomNodesForFloor(ground, project.roomRecords).find((room) =>
    pointInPolygon(COURT_CENTER, room.polygon),
  )!
  dispatch(
    mounted,
    setRoomPurpose(
      roomTarget({ id: court.id, ...(court.recordId ? { recordId: court.recordId } : {}) }),
      'courtyard',
    ),
  )
}

function builtRoofs(mounted: Mounted, floorId: string): NormalRoof[] {
  return normalizedRoofs(mounted.roofsOn(floorId))
}

describe('the Roof tool, with edge kind and purpose commands, builds the roofs of the building with every roof shape', () => {
  it('covers the upper story with one hip equal to the main hip', async () => {
    const mounted = await mountArmed()
    mounted.changeActiveFloor(UPPER_FLOOR_ID)

    await coverStory()

    expect(builtRoofs(mounted, UPPER_FLOOR_ID)).toEqual([normalized(fixtureRoof(MAIN_HIP_ID))])
  })

  it('draws the cross gable with the Roof tool and gables it like the fixture', async () => {
    const mounted = await mountArmed()

    await drawCrossGable(mounted)

    expect(builtRoofs(mounted, UPPER_FLOOR_ID)).toEqual([normalized(fixtureRoof(CROSS_GABLE_ID))])
  })

  it('draws the wing roof with the Roof tool and abuts its west edge by itself like the fixture', async () => {
    const mounted = await mountArmed()

    await drawWingRoof(mounted)

    const wing = mounted.roofsOn(GROUND_FLOOR_ID).map(normalized)
    expect(wing).toEqual([normalized(fixtureRoof(WING_ROOF_ID))])
    const westCorners = wing[0]!.edges.filter((edge) => edge.x < WING_FRONT_LEFT.x + 1)
    expect(westCorners.map((edge) => edge.x)).toEqual([
      MAIN_EAST_WALL_FACE_MM,
      MAIN_EAST_WALL_FACE_MM,
    ])
  })

  it('draws the bay roof by its corners and abuts its back side by itself like the fixture', async () => {
    const mounted = await mountArmed()

    await drawBayRoof(mounted)

    expect(builtRoofs(mounted, GROUND_FLOOR_ID)).toEqual([normalized(fixtureRoof(BAY_ROOF_ID))])
  })

  it('builds roofs on every floor equal to the fixture roofs and refuses nothing', async () => {
    const mounted = await mountArmed()
    const fixture = everyRoofProject()

    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    await coverStory()
    await drawCrossGable(mounted)
    addCoveredRoof(mounted)
    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    setCourtyardPurpose(mounted)
    await drawWingRoof(mounted)
    await drawBayRoof(mounted)

    for (const floorId of [UPPER_FLOOR_ID, GROUND_FLOOR_ID]) {
      expect(builtRoofs(mounted, floorId), floorId).toEqual(
        normalizedRoofs(roofsOf(fixture, floorId)),
      )
    }
    expect(planNotice()).toBeNull()
    expect(mounted.session.getProject().roomRecords?.map((record) => record.purpose)).toContain(
      'courtyard',
    )
  })

  it('answers a click over the covered roof from the plan hit test without throwing', async () => {
    const mounted = await mountArmed()
    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    await coverStory()
    const center = addCoveredRoof(mounted)
    const graph = deriveSceneGraph(mounted.session.getProject(), BUILTIN_ELEMENT_KINDS)
    const selectables = { graph, kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set<string>() }

    expect(() => planHitTest(selectables, center, HIT_TOLERANCE_MM)).not.toThrow()
  })
})
