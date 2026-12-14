import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { createElementEditorRegistry } from '../elements/element-editor'
import { testElementEditor } from '../elements/element-editor-test-support'
import { ElementEditorsProvider } from '../elements/element-editors-context'
import { stackNode } from './overlay-element-fixtures-test-support'
import { useOverlayEntities } from './use-overlay-entities'

describe('useOverlayEntities', () => {
  it('reads the measure of an entry from the editor registry the provider supplies', () => {
    const graph = sceneGraph({ elements: { chimney: [stackNode('stack', 'f1')] } })
    const editors = createElementEditorRegistry([
      testElementEditor({ kind: 'chimney', measure: () => ', provided marker' }),
    ])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ElementEditorsProvider value={editors}>{children}</ElementEditorsProvider>
    )

    const { result } = renderHook(
      () =>
        useOverlayEntities({
          graph,
          buildingGraph: graph,
          hiddenNodeIds: new Set<string>(),
          layer: 'all',
          selectedIds: new Set<string>(),
          preferences: DEFAULT_METRIC_PREFERENCES,
        }),
      { wrapper },
    )

    expect(result.current[0]?.label).toBe('Chimney 1, provided marker')
  })
})
