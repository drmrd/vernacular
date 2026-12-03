import { describe, it, expect, vi } from 'vitest'
import type { EditorSession } from '../../bridge'
import { createSelectionStore } from '../../bridge'
import { wasKeystrokeClaimed } from './keyboard-guard'
import { handleWallKey, type WallKeyContext } from './wall-key-handler'
import type { WallRun } from './use-wall-run'
import { IDLE_WALL_TOOL } from './wall-tool'

function wallRunWhoseCancelReturns(wasOpen: boolean): WallRun {
  return {
    state: IDLE_WALL_TOOL,
    placeCorner: vi.fn(),
    finish: vi.fn(),
    stepBack: vi.fn(),
    cancel: vi.fn(() => wasOpen),
  }
}

function escapeContext(wallRun: WallRun): WallKeyContext {
  return {
    session: {} as EditorSession,
    selection: createSelectionStore(),
    activeFloorId: 'g',
    candidate: { x: 0, y: 0 },
    setCandidate: vi.fn(),
    setAnnouncement: vi.fn(),
    event: new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }),
    wallRun,
  }
}

describe('handleWallKey on Escape', () => {
  it('claims the Escape that cancelled an open run', () => {
    const context = escapeContext(wallRunWhoseCancelReturns(true))

    handleWallKey(context)

    expect(wasKeystrokeClaimed(context.event)).toBe(true)
  })

  it('leaves an idle wall run to the Escape ladder', () => {
    const context = escapeContext(wallRunWhoseCancelReturns(false))

    handleWallKey(context)

    expect(wasKeystrokeClaimed(context.event)).toBe(false)
  })
})
