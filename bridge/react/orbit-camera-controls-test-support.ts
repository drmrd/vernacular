import { vi, type Mock } from 'vitest'
import type { Vector3 } from '../../core'

export interface FakeController {
  pivot: Vector3
  setTarget: Mock<(target: Vector3) => void>
  getTarget: () => Vector3
  aimAhead: Mock<() => void>
  setEnabled: Mock<(enabled: boolean) => void>
  update: Mock<() => void>
  onChange: Mock<(listener: () => void) => () => void>
  changeListeners: Array<() => void>
  unsubscribe: Mock<() => void>
  dispose: Mock<() => void>
}

/** Where `aimAhead` moves the fake's pivot: a point no test sets by any other way. */
export const AIMED_PIVOT: Vector3 = { x: 4000, y: 3000, z: 8999 }

/** A stand-in for the engine's controller that remembers its pivot. */
export function fakeController(): FakeController {
  const fake: FakeController = {
    pivot: { x: 0, y: 0, z: 0 },
    setTarget: vi.fn((target: Vector3) => {
      fake.pivot = { ...target }
    }),
    getTarget: () => ({ ...fake.pivot }),
    aimAhead: vi.fn(() => {
      fake.pivot = { ...AIMED_PIVOT }
    }),
    setEnabled: vi.fn(),
    update: vi.fn(),
    onChange: vi.fn((listener: () => void) => {
      fake.changeListeners.push(listener)
      return fake.unsubscribe
    }),
    changeListeners: [],
    unsubscribe: vi.fn(),
    dispose: vi.fn(),
  }
  return fake
}
