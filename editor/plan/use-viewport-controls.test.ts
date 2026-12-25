import { describe, it, expect, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { BUILTIN_ELEMENT_KINDS, createFloor, linePath, roofSceneNode } from '../../core'
import type { WallSceneNode } from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { claimKeystroke } from './keyboard-guard'
import { eventToCanvas } from './plan-pointer'
import { useFitToContent } from './use-viewport-controls'
import { worldToScreen, type Viewport } from './viewport'

interface FakeCanvasRect {
  left: number
  top: number
  width: number
  height: number
}

// 800x600 backing store displayed at a 1.4x CSS scale (1120x840).
const BACKING_WIDTH = 800
const BACKING_HEIGHT = 600
const DISPLAY_SCALE = 1.4
const DISPLAY_WIDTH = BACKING_WIDTH * DISPLAY_SCALE
const DISPLAY_HEIGHT = BACKING_HEIGHT * DISPLAY_SCALE

/**
 * Minimal stand-in for the plan canvas. The backing store (`width`/`height`) and the
 * displayed CSS rect can differ, which is exactly the condition `eventToCanvas` must
 * account for by scaling.
 */
function fakeCanvas(
  backingStore: { width: number; height: number },
  rect: FakeCanvasRect,
): HTMLCanvasElement {
  return {
    width: backingStore.width,
    height: backingStore.height,
    getBoundingClientRect: () => rect as DOMRect,
  } as unknown as HTMLCanvasElement
}

describe('eventToCanvas', () => {
  it('scales a centered pointer into the center of a larger-displayed backing store', () => {
    // Displayed at 1.4x scale with no offset.
    const canvas = fakeCanvas(
      { width: BACKING_WIDTH, height: BACKING_HEIGHT },
      { left: 0, top: 0, width: DISPLAY_WIDTH, height: DISPLAY_HEIGHT },
    )

    // The center of the displayed canvas.
    const point = eventToCanvas({ clientX: DISPLAY_WIDTH / 2, clientY: DISPLAY_HEIGHT / 2 }, canvas)

    // The center of the 800x600 backing store, not the unscaled displayed point.
    expect(point).toEqual({ x: BACKING_WIDTH / 2, y: BACKING_HEIGHT / 2 })
  })

  it('composes offset subtraction and scaling at a nonzero, off-origin point', () => {
    // Same 1.4x display scale, but the canvas sits 100px right and 40px down.
    const rectLeft = 100
    const rectTop = 40
    const canvas = fakeCanvas(
      { width: BACKING_WIDTH, height: BACKING_HEIGHT },
      { left: rectLeft, top: rectTop, width: DISPLAY_WIDTH, height: DISPLAY_HEIGHT },
    )

    // Pointer at the displayed center: offset-subtracted to (560, 420) in displayed pixels.
    const point = eventToCanvas(
      { clientX: rectLeft + DISPLAY_WIDTH / 2, clientY: rectTop + DISPLAY_HEIGHT / 2 },
      canvas,
    )

    // Scaling must follow the offset subtraction: (560, 420) / 1.4 -> the backing-store
    // center, not the unscaled { x: 560, y: 420 }.
    expect(point).toEqual({ x: BACKING_WIDTH / 2, y: BACKING_HEIGHT / 2 })
  })
})

// The end of the key press task: a task queued during the press runs only after
// every listener of that press has run.
function endOfKeyPressTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve))
}

function graphWithWalls() {
  const wall = sceneNode<WallSceneNode>({
    id: 'wall:south',
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: 10000, y: 0 }),
    thickness: 114,
  })
  return sceneGraph({ walls: [wall], elements: {} })
}

describe('useFitToContent', () => {
  it('frames the eaves of a roof that overhang the walls when the fit key is pressed', async () => {
    const roof = roofSceneNode(
      sampleRoof(HIP_KINDS),
      createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 }),
    )
    const walls = [
      sceneNode<WallSceneNode>({
        id: 'wall:south',
        kind: 'wall',
        floorId: 'g',
        path: linePath({ x: 0, y: 0 }, { x: 10000, y: 0 }),
        thickness: 114,
      }),
      sceneNode<WallSceneNode>({
        id: 'wall:north',
        kind: 'wall',
        floorId: 'g',
        path: linePath({ x: 0, y: 6000 }, { x: 10000, y: 6000 }),
        thickness: 114,
      }),
    ]
    const graph = sceneGraph({ walls, elements: { roof: [roof] } })
    const size = { width: 800, height: 600 }
    const setViewport = vi.fn<(viewport: Viewport) => void>()
    renderHook(() =>
      useFitToContent({ graph, kinds: BUILTIN_ELEMENT_KINDS, size }, setViewport as never),
    )

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
      await endOfKeyPressTask()
    })

    const fitted = setViewport.mock.calls[0]?.[0] as Viewport
    for (const eaveCorner of [
      { x: -400, y: -400 },
      { x: 10400, y: 6400 },
    ]) {
      const onScreen = worldToScreen(eaveCorner, fitted)
      expect(onScreen.x).toBeGreaterThanOrEqual(0)
      expect(onScreen.x).toBeLessThanOrEqual(size.width)
      expect(onScreen.y).toBeGreaterThanOrEqual(0)
      expect(onScreen.y).toBeLessThanOrEqual(size.height)
    }
  })

  it('does not fit when a tool claimed the key press', async () => {
    const graph = graphWithWalls()
    const setViewport = vi.fn<(viewport: Viewport) => void>()
    renderHook(() =>
      useFitToContent(
        { graph, kinds: BUILTIN_ELEMENT_KINDS, size: { width: 800, height: 600 } },
        setViewport as never,
      ),
    )
    const claim = (event: KeyboardEvent): void => claimKeystroke(event)
    window.addEventListener('keydown', claim)

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
      await endOfKeyPressTask()
    })
    window.removeEventListener('keydown', claim)

    expect(setViewport).not.toHaveBeenCalled()
  })

  it('drops a fit that is still pending when the hook unmounts', async () => {
    const graph = graphWithWalls()
    const setViewport = vi.fn<(viewport: Viewport) => void>()
    const { unmount } = renderHook(() =>
      useFitToContent(
        { graph, kinds: BUILTIN_ELEMENT_KINDS, size: { width: 800, height: 600 } },
        setViewport as never,
      ),
    )

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
    unmount()
    await act(endOfKeyPressTask)

    expect(setViewport).not.toHaveBeenCalled()
  })
})

describe('the fit key and the keys held with it', () => {
  async function pressFitKey(init: KeyboardEventInit, target?: HTMLElement) {
    const setViewport = vi.fn<(viewport: Viewport) => void>()
    const size = { width: 800, height: 600 }
    const fitTarget = { graph: graphWithWalls(), kinds: BUILTIN_ELEMENT_KINDS, size }
    const { unmount } = renderHook(() => useFitToContent(fitTarget, setViewport as never))
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    await act(async () => {
      ;(target ?? window).dispatchEvent(event)
      await endOfKeyPressTask()
    })
    unmount()
    return { event, setViewport }
  }

  it.each([
    { chord: 'F', init: { key: 'f' } },
    { chord: 'Shift+F', init: { key: 'F', shiftKey: true } },
    { chord: 'F with Caps Lock', init: { key: 'F', modifierCapsLock: true } },
  ])('fits the plan on $chord', async ({ init }) => {
    const { setViewport } = await pressFitKey(init)

    expect(setViewport).toHaveBeenCalledTimes(1)
  })

  it.each([
    { chord: 'Control+F', init: { key: 'f', ctrlKey: true } },
    { chord: 'Command+F', init: { key: 'f', metaKey: true } },
    { chord: 'Alt+F', init: { key: 'f', altKey: true } },
  ])('leaves $chord to its own shortcut', async ({ init }) => {
    const { event, setViewport } = await pressFitKey(init)

    expect(setViewport).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('does not fit on F typed in a text field', async () => {
    const field = document.body.appendChild(document.createElement('input'))

    const { setViewport } = await pressFitKey({ key: 'f' }, field)
    field.remove()

    expect(setViewport).not.toHaveBeenCalled()
  })
})
