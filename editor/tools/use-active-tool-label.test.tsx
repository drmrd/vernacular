import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { ActiveToolProvider } from './active-tool-provider'
import { BUILTIN_TOOLS } from './builtin-tools'
import { createToolRegistry } from './tool-entry'
import { ToolRegistryProvider } from './tool-registry-context'
import { useActiveToolLabel } from './use-active-tool-label'

describe('useActiveToolLabel', () => {
  it('reads the label of the active tool from the provided registry', () => {
    const registry = createToolRegistry([
      ...BUILTIN_TOOLS.tools,
      { id: 'test-stamp', label: 'Stamp', cursor: 'crosshair' },
    ])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ToolRegistryProvider registry={registry}>
        <ActiveToolProvider initialTool="test-stamp">{children}</ActiveToolProvider>
      </ToolRegistryProvider>
    )

    const { result } = renderHook(() => useActiveToolLabel(), { wrapper })

    expect(result.current).toBe('Stamp')
  })
})
