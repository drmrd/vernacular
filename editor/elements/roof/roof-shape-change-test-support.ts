import { expect } from 'vitest'
import {
  edgeKindsWithRidgeTurned,
  endsJoiningAnotherRoof,
  setRoofEdgeKinds,
  twoPlaneRoofPresetFor,
  type Floor,
  type Project,
  type ProjectCommand,
  type Roof,
} from '../../../core'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  roofDispatcher,
} from '../../../core/commands/handlers/roof-commands-test-support'
import { hip } from '../../../core/roof/ends-joining-another-roof-test-support'
import { roofInShape, roofShapeChangeCommand, type RoofShapeChoice } from './roof-shape-change'

const PERIOD = 'victorian'

type TwoPlaneShape = 'mansard' | 'gambrel'
export type Press = [roofId: string, shape: RoofShapeChoice]

export function inTwoPlanes(roof: Roof, shape: TwoPlaneShape): Roof {
  return { ...roof, ...twoPlaneRoofPresetFor(PERIOD, shape) }
}

const MAIN_WIDTH_MM = 12000
const MAIN_DEPTH_MM = 6000

export const mainRoof = (): Roof => hip('main', [0, 0, MAIN_WIDTH_MM, MAIN_DEPTH_MM])
export const mansardMain = (): Roof => inTwoPlanes(mainRoof(), 'mansard')

function standingIn(project: Project, roofId: string): { floor: Floor; roof: Roof } {
  const floor = project.floors[0]
  const roof = floor?.roofs?.find(({ id }) => id === roofId)
  if (floor === undefined || roof === undefined) throw new Error(`There is no roof ${roofId}`)
  return { floor, roof }
}

function sidesOf(roof: Roof, matches: (edge: Roof['outline'][number]) => boolean): string[] {
  return roof.outline.filter(matches).map(({ id }) => id)
}

/** A floor of roofs whose Form picker and "Turn ridge" are pressed the way the inspector does it. */
export function houseOf(roofs: Roof[]) {
  const project = projectWithRoofs(roofs)
  const dispatcher = roofDispatcher(project)
  const roofOf = (roofId: string): Roof => standingIn(project, roofId).roof
  const send = (command: ProjectCommand): void =>
    expect(dispatcher.dispatch(command).status).not.toBe('rejected')
  const press = (...[roofId, shape]: Press): void => {
    const { floor, roof } = standingIn(project, roofId)
    const joinedEnds = endsJoiningAnotherRoof(roofInShape(roof, PERIOD, shape), floor)
    const host = { floor, floorId: GROUND_FLOOR_ID, roof, period: PERIOD, joinedEnds } as const
    send(roofShapeChangeCommand(host, shape))
  }
  const turnRidge = (roofId: string): void => {
    const { floor, roof } = standingIn(project, roofId)
    const turned = edgeKindsWithRidgeTurned(roof.outline, endsJoiningAnotherRoof(roof, floor))
    send(setRoofEdgeKinds(GROUND_FLOOR_ID, roofId, turned))
  }
  return {
    dispatcher,
    standing: (): Roof[] => project.floors[0]?.roofs ?? [],
    roofOf,
    press,
    turnRidge,
    gablesOf: (roofId: string) => sidesOf(roofOf(roofId), ({ kind }) => kind === 'gable'),
    guttersOf: (roofId: string) => sidesOf(roofOf(roofId), ({ gutter }) => gutter !== undefined),
  }
}

export function pressedIn(roofs: Roof[], presses: Press[]): Roof[] {
  const { press, standing } = houseOf(roofs)
  presses.forEach((each) => press(...each))
  return standing()
}
