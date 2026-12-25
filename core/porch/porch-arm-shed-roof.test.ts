import { describe, expect, it } from 'vitest'
import { setPorchOutline, setPorchOutlineAndSteps } from '../commands/handlers/porch-commands'
import {
  porchDispatcher,
  projectWithPorches,
} from '../commands/handlers/porch-commands-test-support'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { createWall } from '../model/factories'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Point, Project, Wall } from '../model/types'
import { porchArmPlacement, type PorchArmPlacement } from './porch-arm'
import { startingPorch } from './starting-porch'

const PORCH_ID = 'porch-front'
const WALL_THICKNESS_MM = 200

/** The roof edge kind of each open edge, under the rounded corner where the edge starts. */
type OpenKinds = ReadonlyMap<string, RoofEdgeKind>
type KindEntries = [string, RoofEdgeKind][]

function kindsOf(...entries: KindEntries): OpenKinds {
  return new Map(entries)
}

function rectangle([west, south]: [number, number], [east, north]: [number, number]): Point[] {
  return [
    { x: west, y: south },
    { x: east, y: south },
    { x: east, y: north },
    { x: west, y: north },
  ]
}

/** Walls on the center lines of an 8000 by 6000 house, their outer faces 100 mm outside them. */
function houseWalls(): Wall[] {
  const corners = rectangle([0, 0], [8000, 6000])
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function drawnPorch(corners: readonly Point[]): Porch {
  return startingPorch({ id: PORCH_ID, corners, walls: houseWalls(), period: 'contemporary' })
}

/** A shed porch along the whole south face, its eave on the front and a gable at each end. */
const SHED = drawnPorch(rectangle([-100, -2100], [8100, -100]))

const FRONT = '-100,-2100'
const EAST_END = '8100,-2100'
const WEST_END = '-100,-100'

const EAST_ARM = rectangle([8100, -2100], [10100, 4000])
const WEST_ARM = rectangle([-2100, -2100], [-100, 4000])

const SHED_WITH_EAST_ARM = kindsOf(
  [FRONT, 'eave'],
  ['10100,-2100', 'eave'],
  ['10100,4000', 'gable'],
  [WEST_END, 'gable'],
)

function cornerKey({ x, y }: Point): string {
  return `${Math.round(x)},${Math.round(y)}`
}

function openKinds(outline: readonly PorchEdge[]): OpenKinds {
  return new Map(
    outline
      .filter((edge) => edge.kind === 'open')
      .map((edge) => [cornerKey(edge.start), edge.roofEdge ?? 'eave']),
  )
}

function withOpenKinds(porch: Porch, kinds: OpenKinds): PorchEdge[] {
  return porch.outline.map((edge) => {
    const kind = kinds.get(cornerKey(edge.start))
    return kind === undefined ? edge : { ...edge, roofEdge: kind }
  })
}

function projectWithShed(): Project {
  const project = projectWithPorches({ ground: [SHED] })
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a ground floor')
  floor.walls = houseWalls()
  return project
}

function joined(placement: PorchArmPlacement): { outline: PorchEdge[]; steps: Porch['steps'] } {
  if (!('outline' in placement)) throw new Error(`Expected an outline, got ${placement.refusal}`)
  return placement
}

function addArm(project: Project, arm: readonly Point[]) {
  return joined(porchArmPlacement(project, { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }, arm))
}

/** The arm added after the roof edges of the shed were set as the roof side buttons set them. */
function addEastArmAfterSetting(kinds: OpenKinds) {
  const project = projectWithShed()
  const { status } = porchDispatcher(project).dispatch(
    setPorchOutline(GROUND_FLOOR_ID, PORCH_ID, withOpenKinds(SHED, kinds)),
  )
  if (status !== 'applied') throw new Error(`Expected the roof edges to be set, got ${status}`)
  return addArm(project, EAST_ARM)
}

describe('porchArmPlacement on a shed porch', () => {
  it('starts from a porch with its eave on the front and a gable at each end', () => {
    expect(openKinds(SHED.outline)).toStrictEqual(
      kindsOf([FRONT, 'eave'], [EAST_END, 'gable'], [WEST_END, 'gable']),
    )
  })

  it.each<[string, Point[], OpenKinds]>([
    ['an arm along the east face', EAST_ARM, SHED_WITH_EAST_ARM],
    [
      'an east arm that leaves part of the old end',
      rectangle([8100, -1500], [10100, 4000]),
      kindsOf(
        [FRONT, 'eave'],
        [EAST_END, 'eave'],
        ['8100,-1500', 'eave'],
        ['10100,-1500', 'eave'],
        ['10100,4000', 'gable'],
        [WEST_END, 'gable'],
      ),
    ],
    [
      'an arm along the west face',
      WEST_ARM,
      kindsOf(
        ['-2100,-2100', 'eave'],
        [EAST_END, 'gable'],
        ['-100,4000', 'gable'],
        ['-2100,4000', 'eave'],
      ),
    ],
    [
      'a bay on the front',
      rectangle([3000, -3600], [5000, -2100]),
      kindsOf(
        [FRONT, 'eave'],
        ['3000,-2100', 'eave'],
        ['3000,-3600', 'eave'],
        ['5000,-3600', 'eave'],
        ['5000,-2100', 'eave'],
        [EAST_END, 'gable'],
        [WEST_END, 'gable'],
      ),
    ],
  ])('gives %s the roof edges of a porch drawn that way', (_arm, arm, expected) => {
    const { outline } = addArm(projectWithShed(), arm)

    expect(openKinds(outline)).toStrictEqual(expected)
    expect(openKinds(drawnPorch(outline.map((edge) => edge.start)).outline)).toStrictEqual(expected)
  })

  it('gives a longer front the roof edges of a porch drawn that way', () => {
    const { outline } = addArm(projectWithShed(), rectangle([8100, -2100], [10100, -100]))

    const drawn = drawnPorch(outline.map((edge) => edge.start))

    expect(openKinds(outline)).toStrictEqual(openKinds(drawn.outline))
  })

  // A roof needs an eave, so the front can only be a gable when the eave is on another edge.
  it('keeps a gable that was set on the front, with the eave set on the east end', () => {
    const { outline } = addEastArmAfterSetting(kindsOf([FRONT, 'gable'], [EAST_END, 'eave']))

    expect(openKinds(outline)).toStrictEqual(new Map([...SHED_WITH_EAST_ARM, [FRONT, 'gable']]))
  })

  it('keeps an eave that was set on an end which the arm does not touch', () => {
    const { outline } = addEastArmAfterSetting(kindsOf([WEST_END, 'eave']))

    expect(openKinds(outline)).toStrictEqual(new Map([...SHED_WITH_EAST_ARM, [WEST_END, 'eave']]))
  })

  it('gives a second arm the roof edges of a porch drawn with both arms', () => {
    const project = projectWithShed()
    const first = setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, addArm(project, EAST_ARM))
    expect(porchDispatcher(project).dispatch(first).status).toBe('applied')

    const { outline } = addArm(project, WEST_ARM)

    const expected = kindsOf(
      ['-2100,-2100', 'eave'],
      ['10100,-2100', 'eave'],
      ['10100,4000', 'gable'],
      ['-100,4000', 'gable'],
      ['-2100,4000', 'eave'],
    )
    expect(openKinds(outline)).toStrictEqual(expected)
    expect(openKinds(drawnPorch(outline.map((edge) => edge.start)).outline)).toStrictEqual(expected)
  })

  it('leaves a hip porch with an eave on every open edge', () => {
    const { outline } = addEastArmAfterSetting(kindsOf([EAST_END, 'eave'], [WEST_END, 'eave']))

    expect(openKinds(outline)).toStrictEqual(
      kindsOf([FRONT, 'eave'], ['10100,-2100', 'eave'], ['10100,4000', 'eave'], [WEST_END, 'eave']),
    )
  })

  it('leaves a porch whose only gable is the front with that one gable', () => {
    const { outline } = addEastArmAfterSetting(
      kindsOf([FRONT, 'gable'], [EAST_END, 'eave'], [WEST_END, 'eave']),
    )

    expect(openKinds(outline)).toStrictEqual(
      kindsOf(
        [FRONT, 'gable'],
        ['10100,-2100', 'eave'],
        ['10100,4000', 'eave'],
        [WEST_END, 'eave'],
      ),
    )
  })

  it('stores the shed edges of the arm in one command, which one undo takes back', () => {
    const project = projectWithShed()
    const result = addArm(project, EAST_ARM)
    const dispatcher = porchDispatcher(project)

    dispatcher.dispatch(setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, result))
    expect(openKinds(project.floors[0]?.porches?.[0]?.outline ?? [])).toStrictEqual(
      SHED_WITH_EAST_ARM,
    )

    dispatcher.undo()
    expect(project.floors[0]?.porches).toStrictEqual([SHED])
  })
})
