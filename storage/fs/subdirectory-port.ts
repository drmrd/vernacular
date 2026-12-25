import type { DirectoryPort } from './directory-port'
import { ForwardingDirectory } from './forwarding-directory'

/**
 * A DirectoryPort view rooted at `prefix` inside another DirectoryPort. Every
 * operation forwards to `root` with `prefix/` prepended, so a store written
 * against the root path `vernacular.json` reads and writes `prefix/vernacular.json`.
 * This lets one project store operate inside a per-project subdirectory.
 */
export class SubdirectoryPort extends ForwardingDirectory {
  constructor(
    root: DirectoryPort,
    private readonly prefix: string,
  ) {
    super(root)
  }

  protected override pathInRoot(path: string): string {
    return path === '' ? this.prefix : `${this.prefix}/${path}`
  }
}
