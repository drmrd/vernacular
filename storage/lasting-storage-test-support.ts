import { vi, type Mock } from 'vitest'

/** Test support: a fabricated storage manager for the request for lasting storage. */

type Answer = () => Promise<boolean>

export interface FakeStorageAnswers {
  /** What `persisted()` answers. Default: the storage is not lasting yet. */
  readonly persisted?: Answer
  /** What `persist()` answers. Default: the browser grants the request. */
  readonly persist?: Answer
}

export interface FakeStorage {
  /** The host to hand to the request, shaped as `globalThis` is in a browser. */
  readonly host: {
    readonly navigator: { readonly storage: { persisted: Answer; persist: Answer } }
  }
  /** The calls of `persisted()`. */
  readonly persisted: Mock<Answer>
  /** The calls of `persist()`. */
  readonly persist: Mock<Answer>
}

/** An answer that never comes, as when the user leaves the question of a browser open. */
export const noAnswer: Answer = () => new Promise<boolean>(() => undefined)

/**
 * A storage manager whose methods refuse, as those of a browser do, a call that is detached from
 * the manager.
 */
export function fakeStorage(answers: FakeStorageAnswers = {}): FakeStorage {
  const persisted = vi.fn(answers.persisted ?? (() => Promise.resolve(false)))
  const persist = vi.fn(answers.persist ?? (() => Promise.resolve(true)))
  const calledOn = (receiver: unknown, answer: Answer) => {
    if (receiver !== storage) throw new TypeError('Illegal invocation')
    return answer()
  }
  const storage = {
    persisted(): Promise<boolean> {
      return calledOn(this, persisted)
    },
    persist(): Promise<boolean> {
      return calledOn(this, persist)
    },
  }
  return { host: { navigator: { storage } }, persisted, persist }
}
