import { act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GhostPrism, SceneAim } from '../../core'
import type { ToolEntry, ToolSession } from '../tools/tool-entry'
import type { ToolGhost } from '../tools/tool-feedback-context'
import { mountShell, stubGhostColorToken } from './shell-tool-test-support'

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const GHOST_COLOR = '#336699'
const DARK_GHOST_COLOR = '#c8b78f'

const SCENE_HANDLERS = { onAim: vi.fn(), onLeave: vi.fn(), onPlace: vi.fn() }
const SCENE_SESSION: ToolSession = { scene: SCENE_HANDLERS }
const PLAN_ONLY_SESSION: ToolSession = { plan: { onPointerLeave: () => {} } }

const SCENE_TOOL: ToolEntry = {
  id: 'place-in-scene',
  label: 'Place in scene',
  cursor: 'crosshair',
  useSession: () => SCENE_SESSION,
}
const PLAN_ONLY_TOOL: ToolEntry = {
  id: 'place-in-plan',
  label: 'Place in plan',
  cursor: 'crosshair',
  useSession: () => PLAN_ONLY_SESSION,
}
const TOOLS = [SCENE_TOOL, PLAN_ONLY_TOOL]

const PRISM: GhostPrism = {
  footprint: [
    { x: 900, y: 0 },
    { x: 2100, y: 0 },
    { x: 2100, y: -280 },
    { x: 900, y: -280 },
  ],
  bottom: 0,
  top: 150,
}
const GHOST: ToolGhost = { shapes: [], prisms: [PRISM], snapped: true }

const AIM: SceneAim = {
  origin: { x: 0, y: 1600, z: 5000 },
  direction: { x: 0, y: 0, z: -1 },
  pixelSpread: 0.001,
}

describe('the placement the shell hands the 3D pane', () => {
  it('holds the scene handlers of the armed tool, which the 3D pane calls', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })

    const placement = shell.store().get()
    placement?.onAim(AIM)
    placement?.onLeave()
    placement?.onPlace(AIM)

    expect(placement).not.toBeNull()
    expect(SCENE_HANDLERS.onAim).toHaveBeenCalledWith(AIM)
    expect(SCENE_HANDLERS.onLeave).toHaveBeenCalledTimes(1)
    expect(SCENE_HANDLERS.onPlace).toHaveBeenCalledWith(AIM)
  })

  it('has no ghost until the tool shows one, and still holds the handlers', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })

    expect(shell.store().get()?.ghost).toBeNull()
  })

  it('draws the prisms of the ghost in the tool feedback, snapped, in the ghost color of the theme', () => {
    stubGhostColorToken(GHOST_COLOR)
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })

    act(() => shell.feedback().moveGhost(GHOST))

    expect(shell.store().get()?.ghost).toEqual({
      prisms: [PRISM],
      color: GHOST_COLOR,
      snapped: true,
    })
  })

  it('draws the ghost in the ghost color of the new theme after the theme changes', () => {
    stubGhostColorToken(GHOST_COLOR)
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })
    shell.setTheme('light')
    act(() => shell.feedback().moveGhost(GHOST))

    vi.restoreAllMocks()
    stubGhostColorToken(DARK_GHOST_COLOR)
    shell.setTheme('dark')

    expect(shell.store().get()?.ghost?.color).toBe(DARK_GHOST_COLOR)
  })

  it('draws a ghost that floats as not snapped', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })

    act(() => shell.feedback().moveGhost({ ...GHOST, snapped: false }))

    expect(shell.store().get()?.ghost?.snapped).toBe(false)
  })

  it('follows the ghost as the tool moves it, and takes it away when the tool removes it, keeping the handlers', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })
    act(() => shell.feedback().moveGhost(GHOST))
    const moved: GhostPrism = { ...PRISM, top: 450 }

    act(() => shell.feedback().moveGhost({ ...GHOST, prisms: [moved] }))
    expect(shell.store().get()?.ghost?.prisms).toEqual([moved])
    act(() => shell.feedback().moveGhost(undefined))

    expect(shell.store().get()?.ghost).toBeNull()
    shell.store().get()?.onLeave()
    expect(SCENE_HANDLERS.onLeave).toHaveBeenCalled()
  })

  it('holds nothing under Select', () => {
    const shell = mountShell({ tools: TOOLS })

    expect(shell.store().get()).toBeNull()
  })

  it('holds nothing for an armed tool whose session has no scene handlers', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: PLAN_ONLY_TOOL.id })

    expect(shell.store().get()).toBeNull()
  })

  it('takes the placement back when the tool returns to Select', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })
    expect(shell.store().get()).not.toBeNull()

    shell.setTool('select')

    expect(shell.store().get()).toBeNull()
  })

  it('takes the placement back when the shell goes away', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL.id })
    const store = shell.store()

    shell.unmount()

    expect(store.get()).toBeNull()
  })
})
