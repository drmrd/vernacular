import { describe, it, expect, afterEach, vi } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act, cleanup } from '@testing-library/react'

import { createFurnitureInstance, placeFurniture } from '../../core'
import { createSceneSessionStore, SceneSessionProvider, type SceneSessionStore } from '../index'
import { useEdgeOverlay, useFramedScene } from './use-framed-scene'
import {
  FLOOR_ID,
  containsEdgeLines,
  framedSceneEnvironment,
} from './use-framed-scene-test-support'

vi.mock('./use-ground-texture', () => ({
  useGroundTexture: () => ({ status: 'failed' }),
}))

afterEach(cleanup)

const EDGE_OVERLAY_ON = true
const EDGE_OVERLAY_OFF = false

function providerAround(store: SceneSessionStore) {
  return function SceneSessionWrapper({ children }: { children: ReactNode }) {
    return <SceneSessionProvider store={store}>{children}</SceneSessionProvider>
  }
}

function renderEdgeOverlayOn(store: SceneSessionStore) {
  return renderHook(() => useEdgeOverlay(), { wrapper: providerAround(store) })
}

describe('useEdgeOverlay', () => {
  it('starts with the overlay off and turns it on when toggled', () => {
    const { result } = renderHook(() => useEdgeOverlay())

    expect(result.current.edgeOverlay).toBe(EDGE_OVERLAY_OFF)

    act(() => result.current.toggleEdgeOverlay())

    expect(result.current.edgeOverlay).toBe(EDGE_OVERLAY_ON)
  })
})

describe('useEdgeOverlay inside a scene session provider', () => {
  it('starts from the overlay setting the session already holds', () => {
    const store = createSceneSessionStore({ edgeOverlay: EDGE_OVERLAY_ON })

    const { result } = renderEdgeOverlayOn(store)

    expect(result.current.edgeOverlay).toBe(EDGE_OVERLAY_ON)
  })

  it('records an overlay toggle in the session', () => {
    const store = createSceneSessionStore()
    const { result } = renderEdgeOverlayOn(store)

    act(() => result.current.toggleEdgeOverlay())

    expect(store.getSceneSession().edgeOverlay).toBe(EDGE_OVERLAY_ON)
  })

  it('hands a remounted view the overlay setting the earlier mount left behind', () => {
    const store = createSceneSessionStore()
    const firstMount = renderEdgeOverlayOn(store)

    act(() => firstMount.result.current.toggleEdgeOverlay())
    firstMount.unmount()

    const secondMount = renderEdgeOverlayOn(store)

    expect(secondMount.result.current.edgeOverlay).toBe(EDGE_OVERLAY_ON)
  })
})

describe('useFramedScene overlay setting', () => {
  it('reframes from a fresh reconciler with edge lines when the overlay flips on, and drops them when it flips back', () => {
    const { wrapper } = framedSceneEnvironment()
    const { result, rerender } = renderHook(() => useFramedScene(), { wrapper })
    const plain = result.current.framed
    expect(containsEdgeLines(plain.root)).toBe(false)

    rerender()
    expect(result.current.framed).toBe(plain)

    act(() => result.current.toggleEdgeOverlay())
    const outlined = result.current.framed
    expect(outlined).not.toBe(plain)
    expect(containsEdgeLines(outlined.root)).toBe(true)

    act(() => result.current.toggleEdgeOverlay())
    const plainAgain = result.current.framed
    expect(plainAgain).not.toBe(plain)
    expect(plainAgain).not.toBe(outlined)
    expect(containsEdgeLines(plainAgain.root)).toBe(false)
  })
})

describe('useFramedScene overlay in each view style', () => {
  it('draws edge lines in drafting although the user has the overlay off', () => {
    const { wrapper, sceneSession } = framedSceneEnvironment({ style: 'drafting' })
    expect(sceneSession.getSceneSession().edgeOverlay).toBe(EDGE_OVERLAY_OFF)

    const { result } = renderHook(() => useFramedScene(), { wrapper })

    expect(containsEdgeLines(result.current.framed.root)).toBe(true)
    expect(sceneSession.getSceneSession().edgeOverlay).toBe(EDGE_OVERLAY_OFF)
  })

  it('draws no edge lines in daylight while the user has the overlay off', () => {
    const { wrapper } = framedSceneEnvironment({ style: 'daylight' })

    const { result } = renderHook(() => useFramedScene(), { wrapper })

    expect(containsEdgeLines(result.current.framed.root)).toBe(false)
  })

  it('draws edge lines in daylight when the user has the overlay on', () => {
    const { wrapper, sceneSession } = framedSceneEnvironment({ style: 'daylight' })
    sceneSession.updateSceneSession({ edgeOverlay: EDGE_OVERLAY_ON })

    const { result } = renderHook(() => useFramedScene(), { wrapper })

    expect(containsEdgeLines(result.current.framed.root)).toBe(true)
  })

  it('goes back to the user choice when the view leaves drafting', () => {
    const { wrapper, setStyle } = framedSceneEnvironment({ style: 'drafting' })
    const { result } = renderHook(() => useFramedScene(), { wrapper })
    expect(containsEdgeLines(result.current.framed.root)).toBe(true)

    act(() => setStyle('daylight'))

    expect(containsEdgeLines(result.current.framed.root)).toBe(false)
  })

  it("keeps the user's overlay choice through a trip to drafting", () => {
    const { wrapper, sceneSession, setStyle } = framedSceneEnvironment({ style: 'daylight' })
    sceneSession.updateSceneSession({ edgeOverlay: EDGE_OVERLAY_ON })
    const { result } = renderHook(() => useFramedScene(), { wrapper })

    act(() => setStyle('drafting'))
    expect(sceneSession.getSceneSession().edgeOverlay).toBe(EDGE_OVERLAY_ON)
    act(() => setStyle('daylight'))

    expect(containsEdgeLines(result.current.framed.root)).toBe(true)
    expect(sceneSession.getSceneSession().edgeOverlay).toBe(EDGE_OVERLAY_ON)
  })
})

describe('useFramedScene element building', () => {
  it('frames a furniture node as an object tagged with its furniture element', () => {
    const { wrapper, session } = framedSceneEnvironment()
    session.dispatch(
      placeFurniture(
        FLOOR_ID,
        createFurnitureInstance({
          id: 'chair',
          assetRef: { scope: 'project', contentHash: 'chair-hash' },
          position: { x: 500, y: 500 },
          footprint: { width: 500, depth: 500 },
        }),
      ),
    )

    const { result } = renderHook(() => useFramedScene(), { wrapper })

    const elementKinds: unknown[] = []
    result.current.framed.root.traverse((object) => {
      const element = (object.userData as { element?: { kind?: unknown } }).element
      if (element !== undefined) elementKinds.push(element.kind)
    })
    expect(elementKinds).toContain('furniture')
  })
})
