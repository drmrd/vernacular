import { describe, expect, it } from 'vitest'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { FolderFiles } from '../project-files/folder-files'
import { DocumentStore } from './document-store'
import { NOT_JSON, PassThroughDirectory, storeOver } from './document-store-test-kit'

const FOLDER_ID = 'house'
const SIBLING = 'b'
const AN_ASSET = 'a'.repeat(64)
const ASSET_BYTES = new TextEncoder().encode('bytes')
const LISTING_FAILURE = 'the sibling directory cannot be listed'

/** Test support: passes every call through, records each path read, and rejects each listing under a path. */
class UnlistableSiblingDirectory extends PassThroughDirectory {
  readonly reads: string[] = []
  readonly listed: string[] = []

  constructor(
    inner: DirectoryPort,
    private readonly unlistable: string,
  ) {
    super(inner)
  }

  override readFile(path: string): Promise<Uint8Array | undefined> {
    this.reads.push(path)
    return super.readFile(path)
  }

  override list(prefix: string): Promise<string[]> {
    this.listed.push(prefix)
    if (prefix === this.unlistable || prefix.startsWith(`${this.unlistable}/`)) {
      return Promise.reject(new Error(LISTING_FAILURE))
    }
    return super.list(prefix)
  }
}

async function workspaceWithTwoProjects(): Promise<InMemoryDirectory> {
  const root = new InMemoryDirectory()
  await root.writeFile('a/vernacular.json', currentBytes())
  await root.writeFile('c/vernacular.json', NOT_JSON)
  await root.writeFile('d/.house-autosave/snapshot-1.json', currentBytes())
  return root
}

async function folderStore(document: Uint8Array): Promise<DocumentStore> {
  const folder = new InMemoryDirectory()
  await folder.writeFile('vernacular.json', document)
  return new DocumentStore(new FolderFiles(FOLDER_ID, folder, { durable: true }))
}

describe('whether a store holds a project', () => {
  it('is true for each project that a workspace lists, including one that does not open', async () => {
    const store = storeOver(await workspaceWithTwoProjects())

    const listed = (await store.list()).map(({ id }) => id)

    expect(listed).toEqual(['a', 'c'])
    expect(await Promise.all(listed.map((id) => store.holdsProject(id)))).toEqual([true, true])
  })

  it('is false for a project that a workspace does not list', async () => {
    const store = storeOver(await workspaceWithTwoProjects())

    expect(await store.holdsProject('zzz')).toBe(false)
    expect(await store.holdsProject('d')).toBe(false)
  })

  it('is true for the project that a folder store lists, including one that does not open', async () => {
    expect(await (await folderStore(currentBytes())).holdsProject(FOLDER_ID)).toBe(true)
    expect(await (await folderStore(NOT_JSON)).holdsProject(FOLDER_ID)).toBe(true)
  })

  it('is false for another id asked of a folder store that holds a document', async () => {
    const store = await folderStore(currentBytes())

    expect(await store.holdsProject('another')).toBe(false)
  })

  it('reads nothing outside the directory of the project that it is asked about', async () => {
    const root = await workspaceWithTwoProjects()
    await root.writeFile(`${SIBLING}/vernacular.json`, currentBytes())
    const watched = new UnlistableSiblingDirectory(root, SIBLING)
    const store = storeOver(watched)

    expect(await store.holdsProject('a')).toBe(true)
    expect(await store.holdsProject('zzz')).toBe(false)
    expect(watched.reads).toEqual([])
    expect(watched.listed).toEqual(['a', 'zzz'])
  })

  it.each(['', '..', 'a/b', 'assets'])(
    'is false for the id "%s", which cannot name a project directory of a workspace',
    async (id) => {
      const root = await workspaceWithTwoProjects()
      await root.writeFile(`assets/${AN_ASSET}`, ASSET_BYTES)

      expect(await storeOver(root).holdsProject(id)).toBe(false)
    },
  )
})

describe('what a store lists and what it holds', () => {
  async function workspaceWithOddEntries(): Promise<InMemoryDirectory> {
    const root = await workspaceWithTwoProjects()
    await root.writeFile('notes/readme.txt', ASSET_BYTES)
    await root.writeFile('readme.txt', ASSET_BYTES)
    await root.writeFile(`assets/${AN_ASSET}`, ASSET_BYTES)
    return root
  }

  it('leaves a workspace directory without a document file out of the list and does not hold it', async () => {
    const store = storeOver(await workspaceWithOddEntries())

    expect((await store.list()).map(({ id }) => id)).toEqual(['a', 'c'])
    expect(await store.holdsProject('notes')).toBe(false)
    expect(await store.holdsProject('readme.txt')).toBe(false)
  })

  it('holds exactly the projects that a workspace lists', async () => {
    const store = storeOver(await workspaceWithOddEntries())
    const listed = (await store.list()).map(({ id }) => id)

    const held = await Promise.all(
      ['a', 'c', 'd', 'notes', 'readme.txt', 'zzz'].map(
        async (id) => [id, await store.holdsProject(id)] as const,
      ),
    )

    expect(held.filter(([, holds]) => holds).map(([id]) => id)).toEqual(listed)
  })

  it('lists the one project of a folder that holds a document file, and holds it', async () => {
    const store = await folderStore(NOT_JSON)

    expect((await store.list()).map(({ id }) => id)).toEqual([FOLDER_ID])
    expect(await store.holdsProject(FOLDER_ID)).toBe(true)
  })

  it('lists nothing for a folder without a document file, and holds nothing', async () => {
    const folder = new InMemoryDirectory()
    await folder.writeFile('.house-autosave/snapshot-1.json', currentBytes())
    const store = new DocumentStore(new FolderFiles(FOLDER_ID, folder, { durable: true }))

    expect(await store.list()).toEqual([])
    expect(await store.holdsProject(FOLDER_ID)).toBe(false)
  })
})
