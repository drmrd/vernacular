import { describe, it, expect } from 'vitest'
import {
  expectEachDisposedOnce,
  expectNoneDisposed,
  sharedResources,
  trackResources,
} from './dispose-tracking-test-support'
import {
  FLOOR_ID,
  graphOf,
  groundNode,
} from '../../engine/scene-view/framed-scene-reconciler-dispose-test-support'
import { builtinView, updateAndFrame } from './scene-view-once-test-support'

// The edges of a view's life: what dispose does with a pending empty-graph scene, what an
// update after dispose builds, and what two updates with the same inputs may free. The last
// pair is what React StrictMode does to a memo: it runs the factory twice, keeps the first
// result, and the second call must not retire the scene that stays on screen.

const REBUILD_CYCLES = 3

const emptyPaint = (): Record<string, never> => ({})

describe('the scene view dispose edges', () => {
  it('frees a pending empty-graph scene once on dispose, and a second dispose frees nothing more', () => {
    const view = builtinView()
    const empty = updateAndFrame(view, { graph: graphOf([], []), paint: emptyPaint() })
    const emptyTree = trackResources(empty.root)
    expectNoneDisposed(emptyTree)

    view.dispose()
    expectEachDisposedOnce(emptyTree)

    view.dispose()
    view.frameDrawn()
    expectEachDisposedOnce(emptyTree)
  })

  it('builds a fresh scene after dispose and frees each scene once over repeated cycles', () => {
    const view = builtinView()
    const graph = graphOf([groundNode()], [FLOOR_ID])
    const paint = emptyPaint()
    const freed: ReturnType<typeof trackResources>[] = []

    for (let cycle = 0; cycle < REBUILD_CYCLES; cycle += 1) {
      const scene = updateAndFrame(view, { graph, paint })
      const tree = trackResources(scene.root)
      freed.forEach((earlier) => expect(sharedResources(earlier, tree)).toEqual([]))
      view.frameDrawn()
      expectNoneDisposed(tree)

      view.dispose()

      expectEachDisposedOnce(tree)
      freed.push(tree)
      freed.forEach(expectEachDisposedOnce)
    }
  })
})

describe('the scene view updated with the same inputs twice', () => {
  it('returns one scene for the same floor graph and paint and frees nothing', () => {
    const view = builtinView()
    const graph = graphOf([groundNode()], [FLOOR_ID])
    const paint = emptyPaint()

    const first = updateAndFrame(view, { graph, paint })
    const second = updateAndFrame(view, { graph, paint })
    const tree = trackResources(first.root)
    view.frameDrawn()

    expect(second.root).toBe(first.root)
    expectNoneDisposed(tree)
  })

  it('returns one scene for the same empty graph and paint and frees nothing', () => {
    const view = builtinView()
    const graph = graphOf([], [])
    const paint = emptyPaint()

    const first = updateAndFrame(view, { graph, paint })
    const tree = trackResources(first.root)
    const second = updateAndFrame(view, { graph, paint })
    view.frameDrawn()

    expect(second.root).toBe(first.root)
    expectNoneDisposed(tree)
  })

  it('frees the first empty-graph scene once a different empty graph replaces it', () => {
    const view = builtinView()
    const paint = emptyPaint()

    const first = updateAndFrame(view, { graph: graphOf([], []), paint })
    const firstTree = trackResources(first.root)
    const second = updateAndFrame(view, { graph: graphOf([], []), paint })
    const secondTree = trackResources(second.root)
    view.frameDrawn()

    expect(second.root).not.toBe(first.root)
    expect(sharedResources(firstTree, secondTree)).toEqual([])
    expectEachDisposedOnce(firstTree)
    expectNoneDisposed(secondTree)
  })
})
