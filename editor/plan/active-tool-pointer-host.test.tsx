import { useMemo, useState } from 'react'
import { render, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ToolEntry, ToolPointerHandlers } from '../tools/tool-entry'
import { ActiveToolPointerHost } from './active-tool-pointer-host'

afterEach(cleanup)

const plainEntry: ToolEntry = { id: 'plain', label: 'Plain', cursor: 'default' }

function entryWith(id: string, usePointerHandlers: () => ToolPointerHandlers): ToolEntry {
  return { id, label: id, cursor: 'crosshair', usePointerHandlers }
}

function emptyRef() {
  return { current: {} as ToolPointerHandlers }
}

describe('ActiveToolPointerHost', () => {
  it("fills the handlers ref with the entry's pointer handlers", () => {
    const handlers = { onPointerDown: vi.fn(), onPointerMove: vi.fn() }
    const handlersRef = emptyRef()

    render(
      <ActiveToolPointerHost
        entry={entryWith('stamp', () => handlers)}
        handlersRef={handlersRef}
      />,
    )

    expect(handlersRef.current).toBe(handlers)
  })

  it('empties the handlers ref when the entry has no pointer handlers', () => {
    const handlersRef = emptyRef()
    const stamp = entryWith('stamp', () => ({ onPointerDown: vi.fn() }))
    const { rerender } = render(<ActiveToolPointerHost entry={stamp} handlersRef={handlersRef} />)

    rerender(<ActiveToolPointerHost entry={plainEntry} handlersRef={handlersRef} />)

    expect(handlersRef.current).toEqual({})
  })

  it('switches between entries whose hooks differ without a hook-order error', () => {
    const firstHandlers = { onPointerDown: vi.fn() }
    const secondHandlers = { onPointerUp: vi.fn() }
    const first = entryWith('first', () => {
      useState(0)
      return firstHandlers
    })
    const second = entryWith('second', () => {
      useState(0)
      useMemo(() => 1, [])
      return secondHandlers
    })
    const handlersRef = emptyRef()
    const host = (entry: ToolEntry) => (
      <ActiveToolPointerHost key={entry.id} entry={entry} handlersRef={handlersRef} />
    )
    const { rerender } = render(host(first))

    expect(() => rerender(host(second))).not.toThrow()
    expect(handlersRef.current).toBe(secondHandlers)
  })
})
