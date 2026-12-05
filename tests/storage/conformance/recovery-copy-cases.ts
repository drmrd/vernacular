import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../../core'
import { backupNameOf } from '../../../storage/documents/document-store-test-kit'
import { PROJECT_FILE } from '../../../storage/project-files/project-file-name'
import { PROJECT_ID, filesUnder } from './conformance-run'
import type { BeginRun, NamedBytes } from './conformance-run'
import type { DirectoryPort } from '../../../storage/fs/directory-port'
import {
  bytesOf,
  fixtureDocument,
  metaOf,
} from '../../fixtures/projects/versions/fixture-documents'

const AUTOSAVE = '.house-autosave'
const BACKUPS = '.house-backups'
const EARLIER = 1_764_576_000_000
const LATER = 1_764_579_600_000

/** A current document that differs from every other `documentNamed` in its bytes, so that no two copies merge. */
function documentNamed(name: string): Uint8Array {
  const document = fixtureDocument(CURRENT_SCHEMA_VERSION)
  metaOf(document).name = name
  return bytesOf(document)
}

/** The files of the project directory and of its two sidecar directories, with their bytes. */
function filesOfProject(root: DirectoryPort, inProject: string): Promise<NamedBytes[][]> {
  const directories = [inProject.slice(0, -1), `${inProject}${AUTOSAVE}`, `${inProject}${BACKUPS}`]
  return Promise.all(directories.map((directory) => filesUnder(root, directory)))
}

/** What a store lists as the copies of a project, and what listing leaves alone. */
export function describeRecoveryCopies(begin: BeginRun): void {
  describe('recovery copies', () => {
    it('lists the recovery copies of a project newest first', async () => {
      const run = await begin()
      const inProject = run.documentPath().slice(0, -PROJECT_FILE.length)
      const snapshotPath = (time: number): string => `${AUTOSAVE}/snapshot-${time}.json`
      const backupBytes = documentNamed('The backup')
      const backupPath = `${BACKUPS}/${await backupNameOf('last-valid', CURRENT_SCHEMA_VERSION, backupBytes)}`
      await run.place(documentNamed('The main document'))
      await run.root.writeFile(
        `${inProject}${snapshotPath(LATER)}`,
        documentNamed('The later snapshot'),
      )
      await run.root.writeFile(
        `${inProject}${snapshotPath(EARLIER)}`,
        documentNamed('The earlier snapshot'),
      )
      await run.root.writeFile(`${inProject}${backupPath}`, backupBytes)
      const filesBefore = await filesOfProject(run.root, inProject)

      const copies = await run.open().recoveryCopies(PROJECT_ID)

      const paths = copies.map(({ path }) => path)
      const snapshots = paths.filter((path) => path.startsWith(`${AUTOSAVE}/snapshot-`))
      expect(snapshots).toEqual([snapshotPath(LATER), snapshotPath(EARLIER)])
      expect(copies.find(({ path }) => path === backupPath)?.kind).toBe('last-valid')
      expect(await filesOfProject(run.root, inProject)).toEqual(filesBefore)
    })
  })
}
