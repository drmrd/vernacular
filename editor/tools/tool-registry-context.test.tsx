import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { BUILTIN_TOOLS } from './builtin-tools'
import { createToolRegistry } from './tool-entry'
import { ToolRegistryProvider, useToolRegistry } from './tool-registry-context'

describe('useToolRegistry', () => {
  it('returns the built-in registry when no provider is mounted', () => {
    const { result } = renderHook(() => useToolRegistry())

    expect(result.current).toBe(BUILTIN_TOOLS)
  })

  it('returns the registry given to the provider', () => {
    const registry = createToolRegistry([{ id: 'stamp', label: 'Stamp', cursor: 'crosshair' }])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ToolRegistryProvider registry={registry}>{children}</ToolRegistryProvider>
    )

    const { result } = renderHook(() => useToolRegistry(), { wrapper })

    expect(result.current).toBe(registry)
  })
})
