import { describe, expect, it } from 'vitest'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  chimneyDispatcher,
  chimneyProject,
  originChimney,
} from '../commands/testing/chimney-fixture'
import { addChimney } from '../commands/handlers/chimney-commands'
import type { Chimney, Point } from '../model/types'
import { chimneyFootprintCorners } from './chimney-footprint'
import { chimneyPlacement, placedChimneyFootprint } from './chimney-placement'

const STACK_SIZE = 610
const STACK_HEIGHT_ABOVE_ROOF = 914
const NEAR_CENTER_OFFSET = 300
const EIGHTH_TURN = Math.PI / 4
const ALONG_AXIS_OFFSET = 400
const PLACE_AT: Point = { x: 2000, y: 3000 }

function placedStack(project = chimneyProject(), position: Point = PLACE_AT): Chimney {
  const placement = chimneyPlacement(project, GROUND_FLOOR_ID, position)
  if (!('chimney' in placement)) throw new Error(`expected a stack, got ${placement.refusal}`)
  return placement.chimney
}

function refusalAt(chimneys: Chimney[], position: Point): string | undefined {
  const placement = chimneyPlacement(chimneyProject(chimneys), GROUND_FLOOR_ID, position)
  return 'refusal' in placement ? placement.refusal : undefined
}

describe('chimneyPlacement', () => {
  it('builds the default stack centered on the point, based on the given floor', () => {
    const stack = placedStack()

    expect(stack).toMatchObject({
      position: PLACE_AT,
      width: STACK_SIZE,
      depth: STACK_SIZE,
      rotation: 0,
      baseFloorId: GROUND_FLOOR_ID,
      heightAboveRoof: STACK_HEIGHT_ABOVE_ROOF,
    })
    expect(stack.id).toBeTruthy()
  })

  it('gives stacks that differ only in their ids when called twice', () => {
    const project = chimneyProject()

    const first = placedStack(project)
    const second = placedStack(project)

    expect(second.id).not.toBe(first.id)
    expect({ ...second, id: first.id }).toEqual(first)
  })

  it('refuses a floor the project does not have', () => {
    const placement = chimneyPlacement(chimneyProject(), 'floor-missing', PLACE_AT)

    expect(placement).toEqual({ refusal: 'no-floor' })
  })

  it('refuses a point at the center of an existing stack', () => {
    expect(refusalAt([originChimney('c1')], { x: 0, y: 0 })).toBe('occupied')
  })

  it('refuses a point 300 mm from the center of an existing stack', () => {
    expect(refusalAt([originChimney('c1')], { x: NEAR_CENTER_OFFSET, y: 0 })).toBe('occupied')
  })

  it('refuses a point on the edge of an existing stack', () => {
    expect(refusalAt([originChimney('c1')], { x: STACK_SIZE / 2, y: 0 })).toBe('occupied')
  })

  it('refuses a point inside a stack whose base floor is another floor', () => {
    const upperStack = originChimney('c1', { baseFloorId: UPPER_FLOOR_ID })

    expect(refusalAt([upperStack], { x: 0, y: 0 })).toBe('occupied')
  })

  it('places a stack 610 mm from the center of a default stack, where the footprints touch', () => {
    expect(refusalAt([originChimney('c1')], { x: STACK_SIZE, y: 0 })).toBeUndefined()
  })

  it('tests the footprint of a turned stack, not its bounding box', () => {
    const turned = [originChimney('c1', { rotation: EIGHTH_TURN })]

    expect(refusalAt(turned, { x: ALONG_AXIS_OFFSET, y: 0 })).toBe('occupied')
    expect(refusalAt(turned, { x: ALONG_AXIS_OFFSET, y: ALONG_AXIS_OFFSET })).toBeUndefined()
  })

  it('places a stack in a project with no chimneys key', () => {
    const project = chimneyProject()

    expect('chimneys' in project).toBe(false)
    expect(chimneyPlacement(project, GROUND_FLOOR_ID, PLACE_AT)).toHaveProperty('chimney')
  })

  it('is accepted by the dispatcher, and one undo removes the stack and clears the key', () => {
    const project = chimneyProject()
    const dispatcher = chimneyDispatcher(project)
    const stack = placedStack(project)

    dispatcher.dispatch(addChimney(stack))
    expect(project.chimneys).toEqual([stack])
    dispatcher.undo()

    expect('chimneys' in project).toBe(false)
  })
})

describe('placedChimneyFootprint', () => {
  it('equals the footprint corners of the stack placed at that point', () => {
    expect(placedChimneyFootprint(PLACE_AT)).toEqual(chimneyFootprintCorners(placedStack()))
  })
})
