/** The part of a host that the request for lasting storage reads. */
export interface LastingStorageHost {
  navigator?: {
    storage?: {
      persisted?: () => Promise<boolean>
      persist?: () => Promise<boolean>
    }
  }
}

async function askForLastingStorage(host: LastingStorageHost): Promise<void> {
  try {
    const storage = host.navigator?.storage
    if ((await storage?.persisted?.()) === false) {
      await storage?.persist?.()
    }
  } catch {
    // A browser that cannot answer leaves the storage as it is; a save must not hear of it.
  }
}

/**
 * The request that the browser keep the storage of this site when disk space is low. However often
 * it is called, it asks `host` once. It never rejects.
 */
export function createLastingStorageRequest(
  host: LastingStorageHost = globalThis as LastingStorageHost,
): () => Promise<void> {
  let asked: Promise<void> | undefined
  return () => (asked ??= askForLastingStorage(host))
}
