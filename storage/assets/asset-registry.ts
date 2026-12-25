import {
  SCOPE_PRECEDENCE,
  missingAsset,
  orderScopesByPrecedence,
  resolvedAsset,
  type AssetDescription,
  type AssetFootprint,
  type AssetReference,
  type AssetResolution,
  type ScopeKind,
} from '../../core'
import type { AssetSource, LibraryItem, TextureItem } from './asset-source'

/** Options that adjust how the registry degrades when an asset is missing. */
export interface AssetRegistryOptions {
  /** Footprint to draw a placeholder at when an asset cannot be resolved. */
  footprintFor?: (reference: AssetReference) => AssetFootprint | undefined
}

/** A source tagged with the scope kind it stands for, for precedence ordering. */
export interface ScopedAssetSource {
  kind: ScopeKind
  source: AssetSource
  /**
   * Absent means listed. An unlisted source still resolves and describes its
   * hashes, but `list` and `textures` skip it.
   */
  listed?: boolean
}

/** Aggregates asset sources in scope precedence order. */
export class AssetRegistry {
  constructor(
    private readonly sources: readonly ScopedAssetSource[],
    private readonly options: AssetRegistryOptions = {},
  ) {}

  /**
   * Follows the graceful-degradation precedence of design specification section 4.2: the
   * exactly-requested scope first, then a hash match in another source by precedence. A failed
   * read does not end the search, but when no source has the bytes, the first read error is
   * thrown: the asset is then not known to be missing.
   */
  async resolve(reference: AssetReference): Promise<AssetResolution> {
    const kinds = orderScopesByPrecedence(reference, this.availableKinds())
    const readErrors: unknown[] = []
    for (const scoped of this.sourcesInOrder(kinds)) {
      try {
        const bytes = await scoped.source.read(reference.contentHash)
        if (bytes !== undefined) {
          return resolvedAsset(bytes, resolvedScopeFor(scoped, reference))
        }
      } catch (error) {
        readErrors.push(error)
      }
    }
    if (readErrors.length > 0) throw readErrors[0]
    return this.notResolved(reference)
  }

  /** Skips unlisted sources. A source that fails to list is skipped with a warning. */
  async list(): Promise<LibraryItem[]> {
    return this.collectFromSources(isListed, (source) =>
      listingOrNothing(source, () => itemsOf(source)),
    )
  }

  /**
   * Includes every source, listed or not, and rejects when any source fails, so a caller can
   * tell a partial catalog from a full one. A caller that must keep every asset the library
   * holds, such as a project delete, reads this: `list` would hide a failed read and an
   * unlisted source.
   */
  async catalog(): Promise<LibraryItem[]> {
    return this.collectFromSources(() => true, itemsOf)
  }

  /** Like `list`, for textures, with no de-duplication. */
  async textures(): Promise<TextureItem[]> {
    return this.collectFromSources(isListed, (source) =>
      listingOrNothing(source, () => source.textures?.()),
    )
  }

  /** Like `catalog`, for textures. */
  async catalogTextures(): Promise<TextureItem[]> {
    return this.collectFromSources(
      () => true,
      (source) => source.textures?.(),
    )
  }

  /** A registry with one more source and the same options. This one does not change. */
  withSource(scoped: ScopedAssetSource): AssetRegistry {
    return new AssetRegistry([...this.sources, scoped], this.options)
  }

  /**
   * Asks the sources by the precedence of `resolve` and returns at once the description from the
   * source named by the reference scope, else the first description found. A failed read does not
   * end the search, but when no source has a description, the first read error is thrown.
   */
  async describe(reference: AssetReference): Promise<AssetDescription | undefined> {
    const kinds = orderScopesByPrecedence(reference, this.availableKinds())
    const [requestedKind] = kinds
    const readErrors: unknown[] = []
    let firstFound: AssetDescription | undefined
    for (const scoped of this.sourcesInOrder(kinds)) {
      // Requested kind comes first; past a fallback hit only that kind can still name the scope.
      if (firstFound !== undefined && scoped.kind !== requestedKind) break
      const description = await describeOrRecordError(
        scoped.source,
        reference.contentHash,
        readErrors,
      )
      if (description === undefined) continue
      // A pack source learns its id only once its manifest loads, so compare after the call.
      if (scoped.source.id === reference.scope) return description
      firstFound ??= description
    }
    if (firstFound === undefined && readErrors.length > 0) throw readErrors[0]
    return firstFound
  }

  /**
   * Asks the source named by the reference scope first, then the others by precedence. A failed
   * read counts as no thumbnail from that source, so this never rejects.
   */
  async thumbnail(reference: AssetReference): Promise<Uint8Array | undefined> {
    const kinds = orderScopesByPrecedence(reference, this.availableKinds())
    const inOrder = [...this.sourcesInOrder(kinds)]
    // An unloaded pack does not know its id yet, so it lands in `others`. That is safe: a pack
    // reads only a hash its manifest lists.
    const named = inOrder.filter((scoped) => scoped.source.id === reference.scope)
    const others = inOrder.filter((scoped) => scoped.source.id !== reference.scope)
    for (const scoped of [...named, ...others]) {
      try {
        const bytes = await scoped.source.readThumbnail?.(reference.contentHash)
        if (bytes !== undefined) return bytes
      } catch {
        continue
      }
    }
    return undefined
  }

  /** Lists each included source in precedence order. A rejecting read rejects the whole call. */
  private async collectFromSources<T>(
    include: (scoped: ScopedAssetSource) => boolean,
    read: (source: AssetSource) => Promise<T[]> | undefined,
  ): Promise<T[]> {
    const items: T[] = []
    for (const scoped of this.sourcesInOrder(SCOPE_PRECEDENCE)) {
      if (!include(scoped)) continue
      items.push(...((await read(scoped.source)) ?? []))
    }
    return items
  }

  private availableKinds(): ScopeKind[] {
    return this.sources.map((scoped) => scoped.kind)
  }

  private *sourcesInOrder(kinds: Iterable<ScopeKind>): Generator<ScopedAssetSource> {
    for (const kind of kinds) {
      for (const scoped of this.sources) {
        if (scoped.kind === kind) {
          yield scoped
        }
      }
    }
  }

  // Design specification section 4.2 step 4: a clearly-labeled placeholder with
  // the correct footprint so editing continues and the asset panel surfaces the
  // gap with a recovery path.
  private notResolved(reference: AssetReference): AssetResolution {
    const footprint = this.options.footprintFor?.(reference)
    return missingAsset(reference, footprint)
  }
}

/** The items one source lists, or undefined (not an empty list) when it has no listing. */
function itemsOf(source: AssetSource): Promise<LibraryItem[]> | undefined {
  return source.list?.()
}

/** Warns with the failing source's location (when it has one) and id, and lists nothing for it. */
async function listingOrNothing<T>(
  source: AssetSource,
  read: () => Promise<T[]> | undefined,
): Promise<T[]> {
  try {
    return (await read()) ?? []
  } catch (error) {
    const name = source.location === undefined ? source.id : `${source.location} (${source.id})`
    console.warn(`Asset source ${name} could not be listed and is skipped.`, error)
    return []
  }
}

/** The description one source gives. A failed read adds its error to `readErrors` instead. */
async function describeOrRecordError(
  source: AssetSource,
  contentHash: AssetReference['contentHash'],
  readErrors: unknown[],
): Promise<AssetDescription | undefined> {
  try {
    return await source.describe?.(contentHash)
  } catch (error) {
    readErrors.push(error)
    return undefined
  }
}

function isListed(scoped: ScopedAssetSource): boolean {
  return scoped.listed !== false
}

/**
 * The scope to report for a resolved hit. A pack hit reports the source's own
 * scope id, so a pack-version fallback (design specification section 4.2 step 3)
 * surfaces the version that actually held the bytes. A user or project hit
 * reports the kind as its plain scope.
 */
function resolvedScopeFor(
  scoped: ScopedAssetSource,
  reference: AssetReference,
): AssetReference['scope'] {
  if (scoped.kind === 'user' || scoped.kind === 'project') {
    return scoped.kind
  }
  if (isPackScope(scoped.source.id)) {
    return scoped.source.id
  }
  return reference.scope
}

/** Narrows a source id to a pack scope (`pack:<name>@<version>`). */
function isPackScope(value: string): value is `pack:${string}@${string}` {
  return /^pack:.+@.+$/.test(value)
}
