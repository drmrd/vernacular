import { describe, it, expect } from 'vitest'
import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import type { CameraPose, WalkState } from '../../core'
import { createSceneSessionStore, SceneSessionProvider, type SceneSessionStore } from '../index'
import { openPartsWith } from '../open-parts-test-support'
import { useSceneNavigation } from './use-scene-navigation'

const SOME_POSE: CameraPose = {
  position: { x: 1, y: 2, z: 3 },
  target: { x: 0, y: 0, z: 0 },
  near: 0.1,
  far: 100,
}

const SAMPLE_WALK_POSE: WalkState = {
  position: { x: 1200, y: 4700, z: -800 },
  yaw: 1.25,
  pitch: -0.4,
}

const FRONT_DOOR_ID = 'opening:front-door'
const SAMPLE_OPEN_DOORS = openPartsWith({ [FRONT_DOOR_ID]: ['primary'] })

function providerAround(store: SceneSessionStore) {
  return function SceneSessionWrapper({ children }: { children: ReactNode }) {
    return <SceneSessionProvider store={store}>{children}</SceneSessionProvider>
  }
}

function renderNavigationOn(store: SceneSessionStore) {
  return renderHook(() => useSceneNavigation(), { wrapper: providerAround(store) })
}

describe('useSceneNavigation', () => {
  it('reports no applied preset pose for a fresh navigation, so the camera pivots on the model framing', () => {
    const { result } = renderHook(() => useSceneNavigation())

    expect(result.current.presetPose).toBeNull()
  })

  it('exposes a noted preset pose as the pose the camera now pivots on', () => {
    const { result } = renderHook(() => useSceneNavigation())

    act(() => {
      result.current.notePresetApplied(SOME_POSE)
    })

    expect(result.current.presetPose).toEqual(SOME_POSE)
  })

  it('clears the recorded preset pose on reset, so the pivot returns to the model framing', () => {
    const { result } = renderHook(() => useSceneNavigation())

    act(() => {
      result.current.notePresetApplied(SOME_POSE)
    })
    act(() => {
      result.current.resetView()
    })

    expect(result.current.presetPose).toBeNull()
  })

  it('requests the named preset and leaves the camera to the framing until a pose lands', () => {
    const { result } = renderHook(() => useSceneNavigation())

    act(() => {
      result.current.applyPreset('north')
    })

    expect(result.current.userControlled).toBe(false)
    expect(result.current.presetRequest?.preset).toBe('north')
  })

  it('takes camera control when the pose of a preset is applied', () => {
    const { result } = renderHook(() => useSceneNavigation())

    act(() => {
      result.current.notePresetApplied(SOME_POSE)
    })

    expect(result.current.userControlled).toBe(true)
  })

  it('issues a fresh request nonce when the same preset is re-picked, so the camera snaps again', () => {
    const { result } = renderHook(() => useSceneNavigation())

    act(() => {
      result.current.applyPreset('north')
    })
    const firstNonce = result.current.presetRequest?.nonce

    act(() => {
      result.current.applyPreset('north')
    })

    expect(result.current.presetRequest?.preset).toBe('north')
    expect(result.current.presetRequest?.nonce).not.toBe(firstNonce)
  })

  it('enables click selection for a freshly mounted navigation, so a first click can select something', () => {
    const { result } = renderHook(() => useSceneNavigation())

    expect(result.current.selectionEnabled).toBe(true)
  })

  it('starts with the aim guide on', () => {
    const { result } = renderHook(() => useSceneNavigation())

    expect(result.current.aimGuide).toBe(true)
  })
})

describe('useSceneNavigation inside a scene session provider', () => {
  it('starts with the aim guide on when a session provider holds the default', () => {
    const { result } = renderNavigationOn(createSceneSessionStore())

    expect(result.current.aimGuide).toBe(true)
  })

  it('records an aim guide toggle in the session', () => {
    const store = createSceneSessionStore()
    const { result } = renderNavigationOn(store)

    act(() => {
      result.current.toggleAimGuide()
    })
    expect(result.current.aimGuide).toBe(false)
    expect(store.getSceneSession().aimGuide).toBe(false)

    act(() => {
      result.current.toggleAimGuide()
    })
    expect(result.current.aimGuide).toBe(true)
    expect(store.getSceneSession().aimGuide).toBe(true)
  })

  it('hands a remounted navigation the aim guide the earlier mount turned off', () => {
    const store = createSceneSessionStore()
    const firstMount = renderNavigationOn(store)

    act(() => {
      firstMount.result.current.toggleAimGuide()
    })
    firstMount.unmount()

    const secondMount = renderNavigationOn(store)

    expect(secondMount.result.current.aimGuide).toBe(false)
  })

  it('keeps the aim guide off through a view reset', () => {
    const store = createSceneSessionStore({ aimGuide: false })
    const { result } = renderNavigationOn(store)

    act(() => {
      result.current.resetView()
    })

    expect(result.current.aimGuide).toBe(false)
    expect(store.getSceneSession().aimGuide).toBe(false)
  })

  it('starts from the camera mode, the toggles, and the preset pose the session already holds', () => {
    const store = createSceneSessionStore({
      cameraMode: 'walk',
      selectionEnabled: false,
      revealInterior: 'always',
      presetPose: SOME_POSE,
    })

    const { result } = renderNavigationOn(store)

    expect(result.current.mode).toBe('walk')
    expect(result.current.selectionEnabled).toBe(false)
    expect(result.current.revealInterior).toBe('always')
    expect(result.current.presetPose).toEqual(SOME_POSE)
  })

  it('records a mode switch, both toggles, and an applied preset in the session', () => {
    const store = createSceneSessionStore()
    const { result } = renderNavigationOn(store)

    act(() => {
      result.current.setMode('walk')
    })
    act(() => {
      result.current.toggleSelection()
    })
    act(() => {
      result.current.setRevealInterior('off')
    })
    act(() => {
      result.current.notePresetApplied(SOME_POSE)
    })

    expect(store.getSceneSession()).toMatchObject({
      cameraMode: 'walk',
      selectionEnabled: false,
      revealInterior: 'off',
      presetPose: SOME_POSE,
    })
  })

  it('clears the stored preset pose on reset, so a later mount pivots on the model framing', () => {
    const store = createSceneSessionStore({ presetPose: SOME_POSE })
    const { result } = renderNavigationOn(store)

    act(() => {
      result.current.resetView()
    })

    expect(store.getSceneSession().presetPose).toBeNull()
  })

  it('hands a remounted navigation the camera mode and toggles the earlier mount left behind', () => {
    const store = createSceneSessionStore()
    const firstMount = renderNavigationOn(store)

    act(() => {
      firstMount.result.current.setMode('walk')
    })
    act(() => {
      firstMount.result.current.toggleSelection()
    })
    act(() => {
      firstMount.result.current.setRevealInterior('off')
    })
    firstMount.unmount()

    const secondMount = renderNavigationOn(store)

    expect(secondMount.result.current.mode).toBe('walk')
    expect(secondMount.result.current.selectionEnabled).toBe(false)
    expect(secondMount.result.current.revealInterior).toBe('off')
  })

  it('offers no walk pose for a fresh session and the saved one once the session holds it', () => {
    const freshStore = createSceneSessionStore()
    const touredStore = createSceneSessionStore({ walkPose: SAMPLE_WALK_POSE })

    const fresh = renderNavigationOn(freshStore)
    const toured = renderNavigationOn(touredStore)

    expect(fresh.result.current.walkPose).toBeNull()
    expect(toured.result.current.walkPose).toEqual(SAMPLE_WALK_POSE)
  })

  it('hands a remounted navigation the walk pose the departing walker noted', () => {
    const store = createSceneSessionStore()
    const firstMount = renderNavigationOn(store)

    act(() => {
      firstMount.result.current.noteWalkPose(SAMPLE_WALK_POSE)
    })
    firstMount.unmount()

    const secondMount = renderNavigationOn(store)

    expect(store.getSceneSession().walkPose).toEqual(SAMPLE_WALK_POSE)
    expect(secondMount.result.current.walkPose).toEqual(SAMPLE_WALK_POSE)
  })
})

describe('useSceneNavigation reveal-interior state', () => {
  it('starts the reveal-interior state at when close', () => {
    const { result } = renderHook(() => useSceneNavigation())

    expect(result.current.revealInterior).toBe('when-close')
  })

  it('records each of the three reveal-interior states in the session', () => {
    const store = createSceneSessionStore()
    const { result } = renderNavigationOn(store)

    for (const state of ['off', 'always', 'when-close'] as const) {
      act(() => {
        result.current.setRevealInterior(state)
      })

      expect(result.current.revealInterior).toBe(state)
      expect(store.getSceneSession().revealInterior).toBe(state)
    }
  })
})

describe('useSceneNavigation open doors inside a scene session provider', () => {
  it('holds no open doors for a fresh session and the saved ones once the session has them', () => {
    const freshStore = createSceneSessionStore()
    const touredStore = createSceneSessionStore({ openDoorIds: SAMPLE_OPEN_DOORS })

    const fresh = renderNavigationOn(freshStore)
    const toured = renderNavigationOn(touredStore)

    expect(fresh.result.current.openDoorIds.size).toBe(0)
    expect(toured.result.current.openDoorIds).toEqual(SAMPLE_OPEN_DOORS)
  })

  it('hands a remounted navigation the doors the departing walker left open', () => {
    const store = createSceneSessionStore()
    const firstMount = renderNavigationOn(store)

    act(() => {
      firstMount.result.current.noteOpenDoors(SAMPLE_OPEN_DOORS)
    })
    firstMount.unmount()

    const secondMount = renderNavigationOn(store)

    expect(store.getSceneSession().openDoorIds).toEqual(SAMPLE_OPEN_DOORS)
    expect(secondMount.result.current.openDoorIds).toEqual(SAMPLE_OPEN_DOORS)
  })
})
