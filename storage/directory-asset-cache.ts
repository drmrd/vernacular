import type { AssetCache } from './asset-cache'
import type { DirectoryPort } from './fs/directory-port'

export const ASSET_DIRECTORY_PREFIX = 'assets'

/** The path of an asset in the shared pool, relative to the pool's root directory. */
export function assetPathFor(contentHash: string): string {
  return `${ASSET_DIRECTORY_PREFIX}/${contentHash}`
}

export class DirectoryAssetCache implements AssetCache {
  constructor(private readonly directory: DirectoryPort) {}

  /**
   * Asks whether a file with content is there. An interrupted write of a new file leaves an empty
   * file, so an empty file counts as absent. It asks the port for the size and does not ask for
   * the content; what that costs depends on the port.
   */
  async has(contentHash: string): Promise<boolean> {
    const byteLength = await this.directory.byteLengthOf(assetPathFor(contentHash))
    return byteLength !== undefined && byteLength > 0
  }

  /** The content of the asset; an empty file counts as absent, as it does for `has`. */
  async get(contentHash: string): Promise<Uint8Array | undefined> {
    const bytes = await this.directory.readFile(assetPathFor(contentHash))
    return bytes?.byteLength === 0 ? undefined : bytes
  }

  async put(contentHash: string, bytes: Uint8Array): Promise<void> {
    await this.directory.writeFile(assetPathFor(contentHash), bytes)
  }
}
