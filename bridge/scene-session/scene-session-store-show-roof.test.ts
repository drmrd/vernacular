import { createElement, type ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createEmptyProject } from '../../core'
import { createEditorSession } from '../../session/testing'
import { EditorSessionProvider, SceneSessionProvider } from '../index'
import { useBuildingViewState } from '../react/use-building-view-state'
import { createSceneSessionStore } from './scene-session-store'

function roofToggleOverSession() {
  const store = createSceneSessionStore()
  const session = createEditorSession(
    createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
  )
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(EditorSessionProvider, {
      session,
      children: createElement(SceneSessionProvider, { store, children }),
    })
  return { store, session, ...renderHook(() => useBuildingViewState(), { wrapper }) }
}

describe('the show roof setting of the 3D session', () => {
  it('starts with the roof shown', () => {
    expect(createSceneSessionStore().getSceneSession().showRoof).toBe(true)
  })

  it('flips when the roof is toggled, and flips back when it is toggled again', () => {
    const { store, result } = roofToggleOverSession()

    act(() => result.current.toggleRoof())
    expect(store.getSceneSession().showRoof).toBe(false)
    expect(result.current.showRoof).toBe(false)

    act(() => result.current.toggleRoof())
    expect(store.getSceneSession().showRoof).toBe(true)
  })

  it('leaves the document alone: no command is dispatched and undo has nothing to undo', () => {
    const { session, result } = roofToggleOverSession()
    const projectBefore = session.getProject()

    act(() => result.current.toggleRoof())

    expect(session.getProject()).toBe(projectBefore)
    expect(session.canUndo()).toBe(false)
  })
})
