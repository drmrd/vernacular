import { describe, expect, it } from 'vitest'
import type { CommandHandler, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'

interface Room {
  name: string
  walls: readonly string[]
  paint?: string
}

interface RoomCommands {
  rename: { name: string }
  break: undefined
}

const RENAME: CommandHandler<Room, { name: string }> = {
  apply(room, { name }) {
    room.name = name
  },
}

/** Replaces one slice, adds another, and then fails. */
const BREAK: CommandHandler<Room, undefined> = {
  apply(room) {
    room.walls = [...room.walls, 'west']
    room.paint = 'sage'
    throw new Error('the handler failed')
  },
}

const BREAK_THE_ROOM: CommandOf<RoomCommands> = {
  type: 'break',
  params: undefined,
  description: 'Break the room',
}

function rename(name: string): CommandOf<RoomCommands> {
  return { type: 'rename', params: { name }, description: `Rename to ${name}` }
}

/** A room with one step that can be undone and one that can be redone. */
function roomInTheMiddleOfItsHistory() {
  const room: Room = { name: 'Parlor', walls: ['north'] }
  const registry = new CommandRegistry<Room, RoomCommands>()
    .register('rename', RENAME)
    .register('break', BREAK)
  const dispatcher = new Dispatcher(room, registry)
  dispatcher.dispatch(rename('Sitting room'))
  dispatcher.dispatch(rename('Library'))
  dispatcher.undo()
  return { room, dispatcher }
}

describe('a command whose handler fails', () => {
  it('leaves each slice of the document as the same value and adds no key', () => {
    const { room, dispatcher } = roomInTheMiddleOfItsHistory()
    const { walls } = room

    expect(() => dispatcher.dispatch(BREAK_THE_ROOM)).toThrow(
      'Command "break" failed and was rolled back',
    )

    expect(room.walls).toBe(walls)
    expect(Object.keys(room)).toEqual(['name', 'walls'])
  })

  it('leaves the steps that can be undone and redone as they were', () => {
    const { room, dispatcher } = roomInTheMiddleOfItsHistory()
    expect(() => dispatcher.dispatch(BREAK_THE_ROOM)).toThrow('rolled back')
    expect(dispatcher.history().map((entry) => entry.description)).toEqual([
      'Rename to Sitting room',
    ])

    dispatcher.redo()
    expect(room.name).toBe('Library')
    dispatcher.undo()
    dispatcher.undo()

    expect(room.name).toBe('Parlor')
    expect(dispatcher.canUndo()).toBe(false)
  })
})
