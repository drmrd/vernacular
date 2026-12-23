import { describe, it, expect, expectTypeOf } from 'vitest'
import { MOVE_UNDERLAY, type ProjectCommand } from '../../core'
import { underlayMoveCommand, type UnderlayMoveDrag } from './underlay-move-drag'

const ORIGIN = { x: 100, y: 100 }
const FLOOR_ID = 'floor-1'
const DRAG: UnderlayMoveDrag = { origin: ORIGIN, underlayId: 'u1' }

describe('underlayMoveCommand', () => {
  it('gives a command whose type and parameters belong together', () => {
    expectTypeOf<NonNullable<ReturnType<typeof underlayMoveCommand>>>().toEqualTypeOf<
      ProjectCommand<typeof MOVE_UNDERLAY>
    >()
  })

  it('gives a move command for the pointer delta from the press', () => {
    const command = underlayMoveCommand(DRAG, { x: 130, y: 70 }, FLOOR_ID)

    expect(command?.type).toBe(MOVE_UNDERLAY)
    expect(command?.params).toEqual({
      floorId: 'floor-1',
      underlayId: 'u1',
      delta: { x: 30, y: -30 },
    })
  })

  it('gives no command when the pointer is back at the press', () => {
    expect(underlayMoveCommand(DRAG, ORIGIN, FLOOR_ID)).toBeUndefined()
  })
})
