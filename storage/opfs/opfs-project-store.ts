import type { CodecOptions } from '../../core'
import { WorkspaceDocumentStore } from '../documents/document-store'
import type { DirectoryPort } from '../fs/directory-port'
import { FileSystemDirectory } from '../fs/file-system-directory'
import { WorkspaceFiles } from '../project-files/workspace-files'
import type { WorkspaceStoreOptions } from '../project-files/workspace-store-options'
import { originPrivateRoot } from './origin-private-root'

/**
 * Many projects under one directory, each in a subdirectory named by its id. It is the document
 * store over durable workspace files, so the codec, the backups, and the snapshots come from the
 * wrapper and not from this class.
 */
export class OpfsProjectStore extends WorkspaceDocumentStore {
  constructor(root: DirectoryPort, options: WorkspaceStoreOptions = {}) {
    super(new WorkspaceFiles(root, { ...options, durable: true }), options)
  }
}

/** Build the durable OPFS-backed project store from the origin private file system. */
export async function createOpfsProjectStore(options?: CodecOptions): Promise<OpfsProjectStore> {
  const root = await originPrivateRoot()
  return new OpfsProjectStore(new FileSystemDirectory(root), options)
}
