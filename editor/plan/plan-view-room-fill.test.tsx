import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { assignSurfaceTreatment, colorFromHex, roomSurfaceRef, solidTreatment } from '../../core'
import { recordingContext } from './draw-plan-test-fixtures'
import { mountStory } from './selection-turn-test-support'

const HEX = '#3f6f9f'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The styles of the fills in the last drawing of the plan, which starts at the last clearRect. */
function fillsOfLastDraw(recorder: ReturnType<typeof recordingContext>): string[] {
  const fills: string[] = []
  let fillIndex = 0
  for (const op of recorder.ops) {
    if (op === 'clearRect') fills.length = 0
    if (op === 'fill') {
      fills.push(recorder.fills[fillIndex]!)
      fillIndex += 1
    }
  }
  return fills
}

function mountPlanOverOneRoom() {
  const recorder = recordingContext()
  // The recorder stands in for the 2D context jsdom lacks; getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  const { session } = mountStory({ stacks: [] })
  const roomFills = () => fillsOfLastDraw(recorder).filter((style) => style === HEX)
  return { session, roomFills }
}

describe('the plan view fills a room with the floor finish it shows', () => {
  it('fills the room with its own first floor color and stops after the undo', () => {
    const { session, roomFills } = mountPlanOverOneRoom()
    const room = session.getSceneGraph().rooms[0]!
    const paintRoomFloor = assignSurfaceTreatment(
      roomSurfaceRef('room-floor', room),
      solidTreatment(colorFromHex(HEX), 'matte'),
    )
    expect(roomFills()).toHaveLength(0)

    act(() => {
      session.dispatch(paintRoomFloor)
    })

    expect(session.getSceneGraph().rooms[0]!.id).not.toBe(room.id)
    expect(roomFills()).toHaveLength(1)

    act(() => {
      session.undo()
    })

    expect(roomFills()).toHaveLength(0)
  })
})
