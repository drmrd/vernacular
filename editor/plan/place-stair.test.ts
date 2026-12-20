import { describe, it, expect, expectTypeOf } from 'vitest'
import {
  ADD_STAIR,
  createFloor,
  type AddStairParams,
  type Command,
  type Floor,
  type ProjectCommand,
} from '../../core'
import { hasFloorAbove, stairPlacementCommand } from './place-stair'

const GROUND_ELEVATION_MM = 0
const UPPER_ELEVATION_MM = 2700
const TOP_ELEVATION_MM = 5400
const WORLD = { x: 1000, y: 2000 }

function floor(id: string, elevation: number): Floor {
  return createFloor(id, { id, elevation })
}

function paramsOf(command: Command | null): AddStairParams {
  return command?.params as AddStairParams
}

describe('stairPlacementCommand', () => {
  it('gives a command whose type and parameters belong together', () => {
    expectTypeOf(stairPlacementCommand).returns.toEqualTypeOf<ProjectCommand<
      typeof ADD_STAIR
    > | null>()
  })

  it('adds a stair connecting the active floor to the floor directly above it', () => {
    const floors = [floor('ground', GROUND_ELEVATION_MM), floor('upper', UPPER_ELEVATION_MM)]

    const command = stairPlacementCommand(floors, 'ground', WORLD)

    expect(command?.type).toBe(ADD_STAIR)
    const { stair } = paramsOf(command)
    expect(stair.connection).toEqual({ fromFloorId: 'ground', toFloorId: 'upper' })
    expect(stair.position).toEqual(WORLD)
  })

  it('connects to the nearest floor above when several floors are higher', () => {
    const floors = [
      floor('ground', GROUND_ELEVATION_MM),
      floor('top', TOP_ELEVATION_MM),
      floor('upper', UPPER_ELEVATION_MM),
    ]

    const command = stairPlacementCommand(floors, 'ground', WORLD)

    expect(paramsOf(command).stair.connection.toFloorId).toBe('upper')
  })

  it('returns null when the active floor is already the topmost floor', () => {
    const floors = [floor('ground', GROUND_ELEVATION_MM), floor('upper', UPPER_ELEVATION_MM)]

    expect(stairPlacementCommand(floors, 'upper', WORLD)).toBeNull()
  })

  it('returns null when no floor is active', () => {
    const floors = [floor('ground', GROUND_ELEVATION_MM)]

    expect(stairPlacementCommand(floors, null, WORLD)).toBeNull()
  })
})

// The tool rack asks the same question before it offers the stair tool at all, so
// a project with nowhere for a stair to rise says so on the chip rather than
// leaving it to a click that quietly does nothing.
describe('hasFloorAbove', () => {
  it('is true when a floor sits above the active one', () => {
    const floors = [floor('ground', GROUND_ELEVATION_MM), floor('upper', UPPER_ELEVATION_MM)]

    expect(hasFloorAbove(floors, 'ground')).toBe(true)
  })

  it('is false on the topmost floor', () => {
    const floors = [floor('ground', GROUND_ELEVATION_MM), floor('upper', UPPER_ELEVATION_MM)]

    expect(hasFloorAbove(floors, 'upper')).toBe(false)
  })

  it('is false for the single floor a new project seeds', () => {
    expect(hasFloorAbove([floor('ground', GROUND_ELEVATION_MM)], 'ground')).toBe(false)
  })

  it('is false when no floor is active', () => {
    const floors = [floor('ground', GROUND_ELEVATION_MM), floor('upper', UPPER_ELEVATION_MM)]

    expect(hasFloorAbove(floors, null)).toBe(false)
  })
})
