import { act, render } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { describe, expect, it } from 'vitest'
import { usePlanShown, useViewMode, ViewModeProvider } from '../viewport/view-mode'
import { useActiveTool } from './active-tool-context'
import { ActiveToolProvider } from './active-tool-provider'
import { ArmedToolSessionHost, useArmedToolSession } from './armed-tool-session'
import {
  createToolRegistry,
  type ToolEntry,
  type ToolPointerHandlers,
  type ToolSession,
} from './tool-entry'
import { ToolRegistryProvider } from './tool-registry-context'

interface Controls {
  setTool: (tool: string) => void
  setMode: (mode: 'plan' | 'split' | 'preview') => void
  session: ToolSession | undefined
  planShown: boolean
}

const SESSION: ToolSession = { plan: { onPointerDown: () => {} } }

function sessionTool(id: string, useSession: () => ToolSession): ToolEntry {
  return { id, label: id, cursor: 'crosshair', useSession }
}

/** Reads the armed tool's session, and hands the test the way to change the tool and the view. */
function Reader({ controls }: { readonly controls: Controls }) {
  controls.setTool = useActiveTool().setTool
  controls.setMode = useViewMode().setMode
  controls.session = useArmedToolSession()
  controls.planShown = usePlanShown()
  return null
}

function renderHosted(tools: readonly ToolEntry[], initialTool: string): Controls {
  const controls: Controls = {
    setTool: () => {},
    setMode: () => {},
    session: undefined,
    planShown: true,
  }
  render(
    <ToolRegistryProvider registry={createToolRegistry(tools)}>
      <ViewModeProvider>
        <ActiveToolProvider initialTool={initialTool}>
          <ArmedToolSessionHost>
            <Reader controls={controls} />
          </ArmedToolSessionHost>
        </ActiveToolProvider>
      </ViewModeProvider>
    </ToolRegistryProvider>,
  )
  return controls
}

describe('the session of the armed tool', () => {
  it('is what the useSession hook of the armed tool returns', () => {
    const controls = renderHosted([sessionTool('steps', () => SESSION)], 'steps')

    expect(controls.session).toBe(SESSION)
  })

  it('is nothing for a tool that has pointer handlers and no session', () => {
    const handlers: ToolPointerHandlers = { onPointerDown: () => {} }
    const stamp: ToolEntry = {
      id: 'stamp',
      label: 'Stamp',
      cursor: 'crosshair',
      usePointerHandlers: () => handlers,
    }

    const controls = renderHosted([stamp], 'stamp')

    expect(controls.session).toBeUndefined()
  })

  it('is nothing under Select', () => {
    const controls = renderHosted([sessionTool('steps', () => SESSION)], 'select')

    expect(controls.session).toBeUndefined()
  })

  it('ends with the tool: the session of the old tool unmounts and the new tool starts a fresh one', () => {
    const events: string[] = []
    let created = 0
    const useCountedSession = (): ToolSession => {
      const [instance] = useState(() => ++created)
      useEffect(() => {
        events.push(`mount ${instance}`)
        return () => {
          events.push(`unmount ${instance}`)
        }
      }, [instance])
      return { plan: { onPointerLeave: () => {} } }
    }
    const controls = renderHosted(
      [sessionTool('first', useCountedSession), sessionTool('second', useCountedSession)],
      'first',
    )
    expect(events).toEqual(['mount 1'])

    act(() => controls.setTool('second'))

    expect(events).toEqual(['mount 1', 'unmount 1', 'mount 2'])
  })

  it('hands nothing to a tool after Select is armed, and unmounts the session', () => {
    const events: string[] = []
    const useLoggedSession = (): ToolSession => {
      useEffect(() => {
        events.push('mount')
        return () => {
          events.push('unmount')
        }
      }, [])
      return SESSION
    }
    const controls = renderHosted([sessionTool('steps', useLoggedSession)], 'steps')

    act(() => controls.setTool('select'))

    expect(controls.session).toBeUndefined()
    expect(events).toEqual(['mount', 'unmount'])
  })

  it('stays mounted, and the same, while the plan is hidden and when the view mode changes', () => {
    const events: string[] = []
    const useLoggedSession = (): ToolSession => {
      useEffect(() => {
        events.push('mount')
        return () => {
          events.push('unmount')
        }
      }, [])
      return SESSION
    }
    const controls = renderHosted([sessionTool('steps', useLoggedSession)], 'steps')

    act(() => controls.setMode('preview'))
    expect(controls.planShown).toBe(false)
    expect(controls.session).toBe(SESSION)
    act(() => controls.setMode('split'))
    act(() => controls.setMode('plan'))

    expect(controls.session).toBe(SESSION)
    expect(events).toEqual(['mount'])
  })
})
