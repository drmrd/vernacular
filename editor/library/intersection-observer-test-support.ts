import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Drives the stubbed `IntersectionObserver` the way a scrolling viewport would. */
export interface ViewportControl {
  /** Reports `element` as in view to every observer watching it, an ancestor, or a descendant. */
  reveal(element: Element): void
  /** Reports `element` as out of view again. */
  hide(element: Element): void
  /** How many elements are being observed right now. */
  observedCount(): number
}

interface FakeObserver {
  callback: IntersectionObserverCallback
  observed: Set<Element>
}

function entryFor(target: Element, isIntersecting: boolean): IntersectionObserverEntry {
  return { target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 } as never
}

const observers: FakeObserver[] = []

class FakeIntersectionObserver {
  private readonly state: FakeObserver
  constructor(callback: IntersectionObserverCallback) {
    this.state = { callback, observed: new Set() }
    observers.push(this.state)
  }
  observe(element: Element): void {
    this.state.observed.add(element)
    // A real observer reports once, asynchronously, after observe(), even for an element that is off screen.
    queueMicrotask(() => {
      if (this.state.observed.has(element)) {
        this.state.callback([entryFor(element, false)], this as never)
      }
    })
  }
  unobserve(element: Element): void {
    this.state.observed.delete(element)
  }
  disconnect(): void {
    this.state.observed.clear()
  }
  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

function report(element: Element, isIntersecting: boolean): void {
  act(() => {
    for (const observer of observers) {
      for (const target of observer.observed) {
        if (target === element || target.contains(element) || element.contains(target)) {
          observer.callback([entryFor(target, isIntersecting)], observer as never)
        }
      }
    }
  })
}

/**
 * Replaces the global `IntersectionObserver` with one that reports every observed element as out
 * of view, as a real one does at first, until told otherwise.
 * jsdom has none, so a test that does not call this sees the observer as absent. Pair it with
 * `vi.unstubAllGlobals()` in `afterEach`.
 */
export function installIntersectionObserver(): ViewportControl {
  observers.length = 0
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  return {
    reveal: (element) => {
      report(element, true)
    },
    hide: (element) => {
      report(element, false)
    },
    observedCount: () => observers.reduce((count, observer) => count + observer.observed.size, 0),
  }
}
