import { originPrivateRoot } from './origin-private-root'

const DEFAULT_ATTEMPTS = 3
const DEFAULT_WAIT_MILLISECONDS = 100

/** Options of {@link findOriginPrivateRoot}. */
export interface RootProbeOptions {
  /** How often the root is asked for before the probe gives up. */
  readonly attempts?: number
  /** The wait between two attempts. */
  readonly waitMilliseconds?: number
}

/**
 * The root of the origin private file system, or undefined when each attempt failed.
 * Capability probing only feature-detects the OPFS API surface, but some hosts expose
 * `getDirectory` as a function while rejecting at call time (notably some WebKit builds, which
 * throw an UnknownError). A rejection can also pass, so the probe asks again before the start
 * falls back to IndexedDB.
 */
export async function findOriginPrivateRoot(
  options: RootProbeOptions = {},
): Promise<FileSystemDirectoryHandle | undefined> {
  const { attempts = DEFAULT_ATTEMPTS, waitMilliseconds = DEFAULT_WAIT_MILLISECONDS } = options
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await originPrivateRoot()
    } catch {
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, waitMilliseconds))
      }
    }
  }
  return undefined
}
