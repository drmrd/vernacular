import { describe, expect, it } from 'vitest'
import { DocumentStore } from '../documents/document-store'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { FolderFiles } from './folder-files'
import { WorkspaceFiles } from './workspace-files'

describe('whether a store may miss projects', () => {
  it('is false for a workspace that is told nothing', () => {
    const files = new WorkspaceFiles(new InMemoryDirectory(), { durable: true })

    expect(files.mayMissProjects).toBe(false)
    expect(new DocumentStore(files).mayMissProjects).toBe(false)
  })

  it('is true for a workspace that is told so, and for the store over it', () => {
    const root = new InMemoryDirectory()
    const files = new WorkspaceFiles(root, { durable: true, mayMissProjects: true })

    expect(files.mayMissProjects).toBe(true)
    expect(new DocumentStore(files).mayMissProjects).toBe(true)
  })

  it('is false for a project in a folder', () => {
    const files = new FolderFiles('p', new InMemoryDirectory(), { durable: true })

    expect(files.mayMissProjects).toBe(false)
    expect(new DocumentStore(files).mayMissProjects).toBe(false)
  })
})
