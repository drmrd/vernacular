import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'

import { BUILTIN_ELEMENT_KINDS, createElementKindRegistry } from '../../core'
import { testElementKind } from '../../core/elements/element-kind-test-support'
import { ElementKindsProvider, useElementKinds } from './element-kinds-context'

afterEach(cleanup)

describe('useElementKinds', () => {
  it('gives the built-in registry when no provider is mounted', () => {
    const { result } = renderHook(() => useElementKinds())

    expect(result.current).toBe(BUILTIN_ELEMENT_KINDS)
  })

  it('gives the registry of the nearest provider', () => {
    const registry = createElementKindRegistry([testElementKind({ id: 'extra' })])
    const wrapper = ({ children }: { children: ReactNode }): ReactNode => (
      <ElementKindsProvider value={registry}>{children}</ElementKindsProvider>
    )

    const { result } = renderHook(() => useElementKinds(), { wrapper })

    expect(result.current).toBe(registry)
  })
})
