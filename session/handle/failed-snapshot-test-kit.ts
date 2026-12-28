import { AUTOSAVE_FOLDER } from './handle-refused-snapshots-test-kit'
import type { TestPorts } from './handle-test-kit'

/** Test support: a directory that cannot take a recovery snapshot and takes every other file. */

export interface FailingSnapshotWrites {
  /** What each failed write rejects with. */
  readonly error: Error
  /** Lets the recovery snapshots be written again. */
  stop(): void
}

/**
 * From now on, until `stop()`, each write to a path under `.house-autosave/` in `ports.root`
 * rejects with the error that this gives back. Every other write works.
 */
export function failSnapshotWrites(ports: TestPorts): FailingSnapshotWrites {
  const write = ports.root.writeFile.bind(ports.root)
  const error = new Error('the recovery snapshot cannot be written')
  ports.root.writeFile = (path, bytes) =>
    path.split('/').includes(AUTOSAVE_FOLDER) ? Promise.reject(error) : write(path, bytes)
  return {
    error,
    stop: () => {
      ports.root.writeFile = write
    },
  }
}
