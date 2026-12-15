import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { act } from '@react-three/fiber'

import type { FramedScene } from '../../engine'
import { LiveSceneRoot } from './live-scene-root'
import { emptyScene, openLibraryRoot, setActEnvironment } from './live-scene-root-test-support'

// These tests run on the 3D library's own React root (not mocked), the root the live view
// commits its scene into. The renderer is a stand-in object, the frame loop never runs, and the
// size is fixed, so no canvas context is needed. The recorded log reads which scene was reported
// as attached, which scene roots had a parent (were drawn) at that moment, and which were released.

function recorderFor(scenes: Record<string, FramedScene>) {
  const log: string[] = []
  const nameOf = (scene: FramedScene): string =>
    Object.keys(scenes).find((name) => scenes[name] === scene) ?? 'unknown'
  const drawn = (): string =>
    Object.keys(scenes)
      .filter((name) => scenes[name]?.root.parent !== null)
      .join('+') || 'none'
  const onAttached = (scene: FramedScene): (() => void) => {
    log.push(`attached ${nameOf(scene)} while drawing ${drawn()}`)
    return () => log.push(`released ${nameOf(scene)}`)
  }
  return { log, onAttached }
}

describe('LiveSceneRoot on the 3D library root', () => {
  beforeEach(() => setActEnvironment(true))
  afterEach(() => setActEnvironment(false))

  it('reports the scene as attached while its root has a parent', async () => {
    const first = emptyScene()
    const { log, onAttached } = recorderFor({ first })
    const root = await openLibraryRoot()

    await act(async () =>
      root.render(
        <LiveSceneRoot framed={first} onAttached={onAttached} held={false} sceneVersion={0} />,
      ),
    )

    expect(log).toEqual(['attached first while drawing first'])
    await act(async () => root.unmount())
  })

  it('releases the first scene, then reports the second while only the second root has a parent', async () => {
    const first = emptyScene()
    const second = emptyScene()
    const { log, onAttached } = recorderFor({ first, second })
    const root = await openLibraryRoot()
    await act(async () =>
      root.render(
        <LiveSceneRoot framed={first} onAttached={onAttached} held={false} sceneVersion={0} />,
      ),
    )

    await act(async () =>
      root.render(
        <LiveSceneRoot framed={second} onAttached={onAttached} held={false} sceneVersion={0} />,
      ),
    )

    expect(log).toEqual([
      'attached first while drawing first',
      'released first',
      'attached second while drawing second',
    ])
    await act(async () => root.unmount())
  })

  it('releases the attached scene when the root unmounts', async () => {
    const first = emptyScene()
    const { log, onAttached } = recorderFor({ first })
    const root = await openLibraryRoot()
    await act(async () =>
      root.render(
        <LiveSceneRoot framed={first} onAttached={onAttached} held={false} sceneVersion={0} />,
      ),
    )

    await act(async () => root.unmount())

    expect(log).toEqual(['attached first while drawing first', 'released first'])
  })

  it('draws nothing and reports no attachment while held, then attaches once released', async () => {
    const first = emptyScene()
    const { log, onAttached } = recorderFor({ first })
    const root = await openLibraryRoot()

    await act(async () =>
      root.render(<LiveSceneRoot framed={first} onAttached={onAttached} held sceneVersion={0} />),
    )

    expect(first.root.parent).toBeNull()
    expect(log).toEqual([])

    await act(async () =>
      root.render(
        <LiveSceneRoot framed={first} onAttached={onAttached} held={false} sceneVersion={0} />,
      ),
    )

    expect(log).toEqual(['attached first while drawing first'])
    await act(async () => root.unmount())
  })
})
