import { render } from '@testing-library/react'
import type { RefObject } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { ArmedToolSessionHost } from '../tools/armed-tool-session'
import {
  createToolRegistry,
  type ToolEntry,
  type ToolPointerHandlers,
  type ToolSession,
} from '../tools/tool-entry'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import { ActiveToolPointerHost } from './active-tool-pointer-host'

function renderPlanHost(entry: ToolEntry, handlersRef: RefObject<ToolPointerHandlers>): void {
  render(
    <ToolRegistryProvider registry={createToolRegistry([entry])}>
      <ActiveToolProvider initialTool={entry.id}>
        <ArmedToolSessionHost>
          <ActiveToolPointerHost key={entry.id} entry={entry} handlersRef={handlersRef} />
        </ArmedToolSessionHost>
      </ActiveToolProvider>
    </ToolRegistryProvider>,
  )
}

function emptyRef(): { current: ToolPointerHandlers } {
  return { current: {} }
}

describe('ActiveToolPointerHost for a tool with a session', () => {
  it('fills the handlers ref with the plan handlers of the session', () => {
    const plan = { onPointerDown: vi.fn(), onPointerMove: vi.fn() }
    const session: ToolSession = { plan }
    const entry: ToolEntry = {
      id: 'steps',
      label: 'Steps',
      cursor: 'crosshair',
      useSession: () => session,
    }
    const handlersRef = emptyRef()

    renderPlanHost(entry, handlersRef)

    expect(handlersRef.current).toBe(plan)
  })

  it('leaves the handlers ref empty when the session has no plan handlers', () => {
    const entry: ToolEntry = {
      id: 'steps',
      label: 'Steps',
      cursor: 'crosshair',
      useSession: () => ({ scene: { onAim: vi.fn(), onLeave: vi.fn(), onPlace: vi.fn() } }),
    }
    const handlersRef = emptyRef()
    handlersRef.current = { onPointerDown: vi.fn() }

    renderPlanHost(entry, handlersRef)

    expect(handlersRef.current).toEqual({})
  })

  it('still fills the handlers ref from usePointerHandlers for a tool with no session', () => {
    const handlers = { onPointerDown: vi.fn() }
    const entry: ToolEntry = {
      id: 'stamp',
      label: 'Stamp',
      cursor: 'crosshair',
      usePointerHandlers: () => handlers,
    }
    const handlersRef = emptyRef()

    renderPlanHost(entry, handlersRef)

    expect(handlersRef.current).toBe(handlers)
  })
})
