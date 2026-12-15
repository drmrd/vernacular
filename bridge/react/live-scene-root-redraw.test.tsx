import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from '@react-three/fiber'

import type { FramedScene } from '../../engine'
import { LiveSceneRoot } from './live-scene-root'
import { emptyScene, openLibraryRoot, setActEnvironment } from './live-scene-root-test-support'

// The live canvas draws a frame only when something calls invalidate, so a scene that changed in
// place has to ask for one. The 3D library's own React root is real; only the state the hook
// reads carries a recorded invalidate in place of the library's.
const redraws = vi.hoisted(() => ({ invalidate: vi.fn() }))

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>()
  return {
    ...actual,
    useThree: (select: (state: Record<string, unknown>) => unknown) =>
      actual.useThree((state) => select({ ...state, invalidate: redraws.invalidate })),
  }
})

const noRelease = () => () => {}

type LibraryRoot = Awaited<ReturnType<typeof openLibraryRoot>>
const openRoots: LibraryRoot[] = []

async function openWithScene(framed: FramedScene, sceneVersion: number) {
  const root = await openLibraryRoot()
  openRoots.push(root)
  await showScene(root, framed, sceneVersion)
  return root
}

async function showScene(root: LibraryRoot, framed: FramedScene, sceneVersion: number) {
  await act(async () =>
    root.render(
      <LiveSceneRoot
        framed={framed}
        onAttached={noRelease}
        held={false}
        sceneVersion={sceneVersion}
      />,
    ),
  )
}

async function showHeldness(root: LibraryRoot, framed: FramedScene, held: boolean) {
  await act(async () =>
    root.render(
      <LiveSceneRoot framed={framed} onAttached={noRelease} held={held} sceneVersion={0} />,
    ),
  )
}

describe('LiveSceneRoot redraw', () => {
  beforeEach(() => setActEnvironment(true))
  afterEach(async () => {
    for (const root of openRoots.splice(0)) await act(async () => root.unmount())
    setActEnvironment(false)
    redraws.invalidate.mockClear()
  })

  it('asks for one frame when the scene version advances on the same framed scene', async () => {
    const framed = emptyScene()
    const root = await openWithScene(framed, 0)
    redraws.invalidate.mockClear()

    await showScene(root, framed, 1)

    expect(redraws.invalidate).toHaveBeenCalledTimes(1)
  })

  it('asks for no frame when it renders again with the same scene version', async () => {
    const framed = emptyScene()
    const root = await openWithScene(framed, 3)
    redraws.invalidate.mockClear()

    await showScene(root, framed, 3)

    expect(redraws.invalidate).not.toHaveBeenCalled()
  })

  it('asks for one frame when the lighting hold releases the scene root', async () => {
    const framed = emptyScene()
    const root = await openLibraryRoot()
    openRoots.push(root)
    await showHeldness(root, framed, true)
    redraws.invalidate.mockClear()

    await showHeldness(root, framed, false)

    expect(redraws.invalidate).toHaveBeenCalledTimes(1)
  })
})
