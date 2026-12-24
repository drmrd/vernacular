import { describe, expect, it } from 'vitest'
import {
  HARNESS_GEOMETRY_SCENE_KEYS,
  harnessEnvironmentState,
  resolveHarnessScene,
} from './harness-environment'

const GHOST_SCENES = ['porch-steps-ghost', 'porch-steps-ghost-floating']
const REALISTIC_GHOST = 'porch-steps-ghost-realistic'

describe('the porch steps ghost scenes of the harness', () => {
  it('are geometry scenes, so the scene parameter names each of them directly', () => {
    for (const scene of GHOST_SCENES) {
      expect((HARNESS_GEOMETRY_SCENE_KEYS as readonly string[]).includes(scene)).toBe(true)
      expect(resolveHarnessScene(scene)).toBe(scene)
    }
  })
})

describe('harnessEnvironmentState porch-steps-ghost-realistic', () => {
  const state = harnessEnvironmentState(REALISTIC_GHOST)

  it('pairs the snapped ghost scene with the realistic light of the ambient-occlusion state', () => {
    const reference = harnessEnvironmentState('ambient-occlusion')

    expect(state?.scene).toBe('porch-steps-ghost')
    expect(state?.realistic).toBe(true)
    expect(state?.site).toEqual(reference?.site)
    expect(state?.observedAt).toEqual(reference?.observedAt)
    expect(resolveHarnessScene(REALISTIC_GHOST)).toBe('porch-steps-ghost')
  })
})
