/**
 * Test support: one browser with its two stores, for the starts of the application on them. The
 * file system is a fake tree. The IndexedDB database is a directory in memory that answers for
 * `IndexedDbDirectory`, as jsdom has no IndexedDB. The index and the locks outlast each start.
 */

import { vi } from 'vitest'
import {
  InMemoryDirectory,
  InMemoryProjectIndex,
  InMemoryProjectStore,
  createFallbackProjectStorage,
  createOpfsProjectStorage,
} from '../../storage'
import type { DocumentStore, ProjectStorage } from '../../storage'
import { fakeFileSystemRoot } from '../../storage/fs/fake-file-system-root-test-support'
import { FileSystemDirectory } from '../../storage/fs/file-system-directory'
import { OTHER_STORE_SUFFIX } from '../../storage/fs/spanning-directory'
import { IndexedDbDirectory } from '../../storage/indexeddb/indexeddb-directory'
import { renamed, soundProject } from '../../tests/storage/conformance/conformance-documents'
import { createTestPorts } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { listProjectCards } from '../projects/project-cards'
import type { ProjectCardModel } from '../projects/project-cards'
import { reconcileIndex } from '../projects/reconcile-index'
import { deleteProject } from './delete-project'
import type { DeleteResult } from './delete-project'
import { EMPTY_LIBRARY } from './delete-project-test-kit'

/** The one id that both stores can hold: older builds stored every project under it. */
export const PLAIN_ID = 'current'
/** The second name of the project of the database under `PLAIN_ID`. */
export const TWIN_ID = `${PLAIN_ID}${OTHER_STORE_SUFFIX}`
export const FILE_NAME = 'Farmhouse A'
export const DATABASE_NAME = 'Cottage B'

const FIRST_CHANGE = Date.parse('2026-03-01T00:00:00.000Z')
const ONE_SECOND = 1000

/** A directory whose times of change never agree with those of the file system. */
function databaseDirectory(): InMemoryDirectory {
  let changes = 0
  return new InMemoryDirectory({
    now: () => new Date(FIRST_CHANGE + ONE_SECOND * changes++),
  })
}

function serveDatabaseFrom(files: InMemoryDirectory): void {
  const database = IndexedDbDirectory.prototype
  vi.spyOn(database, 'readFile').mockImplementation((path) => files.readFile(path))
  vi.spyOn(database, 'writeFile').mockImplementation((path, data) => files.writeFile(path, data))
  vi.spyOn(database, 'removeFile').mockImplementation((path) => files.removeFile(path))
  vi.spyOn(database, 'list').mockImplementation((prefix) => files.list(prefix))
  vi.spyOn(database, 'removeTree').mockImplementation((prefix) => files.removeTree(prefix))
  vi.spyOn(database, 'modifiedAt').mockImplementation((path) => files.modifiedAt(path))
  vi.spyOn(database, 'byteLengthOf').mockImplementation((path) => files.byteLengthOf(path))
  const databases = () => Promise.resolve([{ name: 'vernacular', version: 2 }])
  vi.stubGlobal('indexedDB', { databases })
}

export interface TwoStoreBrowser {
  /** The files of the IndexedDB database. */
  readonly database: InMemoryDirectory
  readonly index: InMemoryProjectIndex
  /** The projects of the database alone, under the ids that the database holds. */
  readonly inDatabase: DocumentStore
  /** The projects of the file system alone. */
  readonly onFileSystem: DocumentStore
  /** A start on which the file system answers: both stores, then the start's look at the index. */
  goodStart(): Promise<TestPorts>
  /** A start on which the file system does not answer: the database alone. */
  fallbackStart(): Promise<TestPorts>
}

/** A browser whose two stores are empty. */
export function twoStoreBrowser(): TwoStoreBrowser {
  const root = fakeFileSystemRoot()
  const database = databaseDirectory()
  const index = new InMemoryProjectIndex()
  const lockRegistry = new Set<string>()
  serveDatabaseFrom(database)
  const started = async ({ store }: ProjectStorage): Promise<TestPorts> => {
    const ports = { ...createTestPorts({ index, lockRegistry }), workspace: store }
    await reconcileIndex(ports)
    return ports
  }
  return {
    database,
    index,
    inDatabase: new InMemoryProjectStore(database),
    onFileSystem: new InMemoryProjectStore(new FileSystemDirectory(root.handle)),
    goodStart: async () => started(await createOpfsProjectStorage(root.handle)),
    fallbackStart: async () => started(await createFallbackProjectStorage(index)),
  }
}

export async function storeNamed(store: DocumentStore, id: string, name: string): Promise<void> {
  await store.save(id, renamed(soundProject(), name))
}

/** Both stores hold a project under `PLAIN_ID`, each with its own name. No start has run yet. */
export async function browserWithOneIdTwice(): Promise<TwoStoreBrowser> {
  const browser = twoStoreBrowser()
  await storeNamed(browser.onFileSystem, PLAIN_ID, FILE_NAME)
  await storeNamed(browser.inDatabase, PLAIN_ID, DATABASE_NAME)
  return browser
}

/** What each card of the page says and offers, in the order of the ids. */
export async function cardsOf(ports: TestPorts) {
  const cards: ProjectCardModel[] = await listProjectCards(ports)
  return cards
    .map(({ id, name, stateLines, actions }) => ({ id, name, stateLines, actions }))
    .sort((one, other) => one.id.localeCompare(other.id))
}

const CARD_ACTIONS = ['rename', 'export', 'delete']

/** The card of a project that this start reaches. */
export function reachedCard(id: string, name: string) {
  return { id, name, stateLines: [], actions: CARD_ACTIONS }
}

/** The card of a project whose storage did not answer. */
export function unreachedCard(id: string, name: string) {
  return { id, name, stateLines: ['unreachable'], actions: [] }
}

export function deleteCard(ports: TestPorts, id: string): Promise<DeleteResult> {
  return deleteProject(ports, undefined, { id, libraryHashes: EMPTY_LIBRARY })
}
