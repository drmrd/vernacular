import { describe, expect, it } from 'vitest'
import { createStair } from '../model/factories'
import type { Project } from '../model/types'
import { DEFAULT_MAX_HISTORY } from './dispatcher'
import { renameProject } from './handlers/project-commands'
import { moveStair } from './handlers/stair-commands'
import type { HistoryEntry } from './history-entry'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  twoLoopsWithOneRecord,
  UPPER_FLOOR_ID,
} from './testing/room-record-fixtures'

const STAIR_ID = 'stair'
const SHORT_DRAG_STEPS = 2
const LONG_DRAG_STEPS = 500

function projectWithStair(): Project {
  const connection = { fromFloorId: GROUND_FLOOR_ID, toFloorId: UPPER_FLOOR_ID }
  return { ...twoLoopsWithOneRecord(), stairs: [createStair({ connection, id: STAIR_ID })] }
}

/** A drag as the editor runs it: one transaction whose content is replaced at each stop. */
function dragStair(dispatcher: ReturnType<typeof dispatcherFor>, steps: number): void {
  const drag = dispatcher.begin('Move stair')
  for (let step = 1; step <= steps; step += 1) {
    drag.replace([moveStair(STAIR_ID, { x: step, y: 0 })])
  }
  drag.commit()
}

function renameTimes(dispatcher: ReturnType<typeof dispatcherFor>, times: number): void {
  for (let index = 1; index <= times; index += 1) {
    dispatcher.dispatch(renameProject(`House ${String(index)}`))
  }
}

/** Every object that the value keeps alive, itself included. */
function objectsKeptBy(value: unknown, found = new Set<object>()): Set<object> {
  if (typeof value !== 'object' || value === null || found.has(value)) return found
  found.add(value)
  for (const part of Object.values(value)) objectsKeptBy(part, found)
  return found
}

function historyAfterDrag(steps: number): readonly HistoryEntry[] {
  const dispatcher = dispatcherFor(projectWithStair())
  dragStair(dispatcher, steps)
  return dispatcher.history()
}

describe('the history of a long drag', () => {
  it('is one entry that replaces one slice', () => {
    const entries = historyAfterDrag(LONG_DRAG_STEPS)

    expect(entries).toHaveLength(1)
    expect(entries[0]?.patch.map((change) => change.key)).toEqual(['stairs'])
    expect(entries[0]?.commands).toHaveLength(1)
  })

  it('keeps as many objects as the history of a drag of two steps', () => {
    const afterShortDrag = objectsKeptBy(historyAfterDrag(SHORT_DRAG_STEPS)).size
    const afterLongDrag = objectsKeptBy(historyAfterDrag(LONG_DRAG_STEPS)).size

    expect(afterLongDrag).toBe(afterShortDrag)
  })

  it('pushes no earlier step out of a full history', () => {
    const dispatcher = dispatcherFor(projectWithStair())
    renameTimes(dispatcher, DEFAULT_MAX_HISTORY - 1)
    dragStair(dispatcher, LONG_DRAG_STEPS)

    expect(dispatcher.history()).toHaveLength(DEFAULT_MAX_HISTORY)
    expect(dispatcher.history()[0]?.description).toBe(renameProject('House 1').description)
  })
})

describe('the limit of the history', () => {
  it('is 200 entries', () => {
    expect(DEFAULT_MAX_HISTORY).toBe(200)
  })

  it('drops the oldest entry for each one past it', () => {
    const dispatcher = dispatcherFor(projectWithStair())
    renameTimes(dispatcher, DEFAULT_MAX_HISTORY + 1)

    const entries = dispatcher.history()
    expect(entries).toHaveLength(DEFAULT_MAX_HISTORY)
    expect(entries[0]?.description).toBe(renameProject('House 2').description)
  })
})
