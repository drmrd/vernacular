import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ToolEntry, ToolSession } from '../tools/tool-entry'
import { mountShell } from './shell-tool-test-support'

afterEach(cleanup)

const SCENE_SESSION: ToolSession = {
  scene: { onAim: () => {}, onLeave: () => {}, onPlace: () => {} },
}

const PLAN_TOOL_ON_THE_SELECTION: ToolEntry = {
  id: 'edit-in-plan',
  label: 'Edit in plan',
  cursor: 'crosshair',
  keepsSelection: true,
  useSession: () => ({ plan: { onPointerLeave: () => {} } }),
}

const SCENE_TOOL_ON_THE_SELECTION: ToolEntry = {
  id: 'place-in-scene',
  label: 'Place in scene',
  cursor: 'crosshair',
  keepsSelection: true,
  placesInScene: true,
  useSession: () => SCENE_SESSION,
}

const TOOLS = [PLAN_TOOL_ON_THE_SELECTION, SCENE_TOOL_ON_THE_SELECTION]

describe('a tool that works on the selection when the 3D-only view hides the plan', () => {
  it('returns to Select when the tool takes its presses on the plan only', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: PLAN_TOOL_ON_THE_SELECTION.id })

    shell.setViewMode('preview')

    expect(shell.activeTool()).toBe('select')
  })

  it('stays armed when the tool places in the 3D pane, which is still shown', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL_ON_THE_SELECTION.id })

    shell.setViewMode('preview')

    expect(shell.activeTool()).toBe(SCENE_TOOL_ON_THE_SELECTION.id)
  })

  it('stays armed in the split view, where the plan and the 3D pane both show', () => {
    const shell = mountShell({ tools: TOOLS, initialTool: SCENE_TOOL_ON_THE_SELECTION.id })

    shell.setViewMode('split')

    expect(shell.activeTool()).toBe(SCENE_TOOL_ON_THE_SELECTION.id)
  })
})
