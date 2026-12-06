import { describe, it, expect, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, cleanup } from '@testing-library/react'

import { DEFAULT_ENVIRONMENT_STATE, type EnvironmentState } from '../../core'
import {
  createEnvironmentSessionStore,
  createSceneSessionStore,
  EnvironmentSessionProvider,
  SceneSessionProvider,
  type EnvironmentSessionStore,
  type SceneSessionStore,
} from '../index'
import { useSceneEnvironment } from './use-scene-environment'

afterEach(cleanup)

const realisticEnvironment: EnvironmentState = { ...DEFAULT_ENVIRONMENT_STATE, style: 'daylight' }

function bothSessionsAround(
  environmentStore: EnvironmentSessionStore,
  sceneStore: SceneSessionStore,
) {
  return function SessionsWrapper({ children }: { children: ReactNode }) {
    return (
      <EnvironmentSessionProvider store={environmentStore}>
        <SceneSessionProvider store={sceneStore}>{children}</SceneSessionProvider>
      </EnvironmentSessionProvider>
    )
  }
}

function renderSceneEnvironmentOn(
  sceneStore: SceneSessionStore,
  environmentStore: EnvironmentSessionStore = createEnvironmentSessionStore(),
) {
  return renderHook(() => useSceneEnvironment(), {
    wrapper: bothSessionsAround(environmentStore, sceneStore),
  })
}

describe('useSceneEnvironment inside a scene session provider', () => {
  it('still reads the environment from the environment session', () => {
    const environmentStore = createEnvironmentSessionStore()
    environmentStore.setEnvironment(realisticEnvironment)

    const { result } = renderSceneEnvironmentOn(createSceneSessionStore(), environmentStore)

    expect(result.current.environment).toEqual(realisticEnvironment)
  })
})
