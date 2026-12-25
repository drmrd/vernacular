import { ASSET_DIRECTORY_PREFIX } from '../directory-asset-cache'
import type { DirectoryPort } from './directory-port'
import type { SecondNames } from './second-names-directory'

/** Ends the second name of a project whose own name the primary store holds too. */
export const OTHER_STORE_SUFFIX = '-other-store'

/** The longest project id that has an address; see `isValidProjectId`. */
const MAX_NAME_LENGTH = 64
/** The first number that follows the suffix when the plain second name is taken. */
const FIRST_REPEAT = 2

/** The file that keeps the name of a deleted project taken in the primary store. */
const NAME_KEEPER_FILE = '.kept-for-other-store'

/** Where a path of the spanning port is kept: a store, and the path in that store. */
interface StoredPlace {
  readonly store: DirectoryPort
  readonly path: string
}

/** `name` with the suffix, shortened so that the whole has an address, and not one of `taken`. */
function secondNameFor(name: string, taken: ReadonlySet<string>): string {
  let ending = OTHER_STORE_SUFFIX
  let candidate = withEnding(name, ending)
  for (let repeat = FIRST_REPEAT; taken.has(candidate); repeat += 1) {
    ending = `${OTHER_STORE_SUFFIX}-${repeat}`
    candidate = withEnding(name, ending)
  }
  return candidate
}

function withEnding(name: string, ending: string): string {
  return name.slice(0, MAX_NAME_LENGTH - ending.length) + ending
}

function isAssetPath(path: string): boolean {
  return path === ASSET_DIRECTORY_PREFIX || path.startsWith(`${ASSET_DIRECTORY_PREFIX}/`)
}

/** See {@link spanDirectories}. */
class SpanningDirectory implements DirectoryPort {
  /**
   * The names of this root that stand for a name of the other store, each with that name. An entry
   * stays while the page lives, so an open project never moves to another store.
   */
  private routes: ReadonlyMap<string, string> = new Map()
  /** How many second names the last report had; undefined before the first one. */
  private reportedCount: number | undefined

  constructor(
    private readonly primary: DirectoryPort,
    private readonly other: DirectoryPort,
    private readonly onSecondNames?: (names: SecondNames) => void,
  ) {}

  async readFile(path: string): Promise<Uint8Array | undefined> {
    if (isAssetPath(path)) {
      return this.readAsset(path)
    }
    const place = this.placeOf(path)
    return place.store.readFile(place.path)
  }

  async modifiedAt(path: string): Promise<string | undefined> {
    if (isAssetPath(path)) {
      return this.dateOfAsset(path)
    }
    const place = this.placeOf(path)
    return place.store.modifiedAt(place.path)
  }

  async byteLengthOf(path: string): Promise<number | undefined> {
    if (isAssetPath(path)) {
      return this.sizeOfAsset(path)
    }
    const place = this.placeOf(path)
    return place.store.byteLengthOf(place.path)
  }

  writeFile(path: string, bytes: Uint8Array): Promise<void> {
    const place = this.placeOf(path)
    return place.store.writeFile(place.path, bytes)
  }

  async removeFile(path: string): Promise<void> {
    for (const place of this.placesToRemove(path)) {
      await place.store.removeFile(place.path)
    }
  }

  async removeTree(prefix: string): Promise<void> {
    for (const place of this.placesToRemove(prefix)) {
      await place.store.removeTree(place.path)
    }
    if (this.hasSecondName(prefix)) {
      // The project is gone already, so a full disk must not make its delete fail.
      await this.primary
        .writeFile(`${prefix}/${NAME_KEEPER_FILE}`, new Uint8Array())
        .catch(() => undefined)
    }
  }

  /** True when `name` means a project of the primary, and its twin is listed under another name. */
  private hasSecondName(name: string): boolean {
    return !this.routes.has(name) && [...this.routes.values()].includes(name)
  }

  async list(prefix: string): Promise<string[]> {
    if (prefix === '') {
      return this.listRoot()
    }
    if (isAssetPath(prefix)) {
      const [primaryNames, otherNames] = await this.listBoth(prefix)
      return [...new Set([...primaryNames, ...otherNames])]
    }
    const place = this.placeOf(prefix)
    return place.store.list(place.path)
  }

  private listBoth(prefix: string): Promise<[string[], string[]]> {
    return Promise.all([this.primary.list(prefix), this.other.list(prefix)])
  }

  private async listRoot(): Promise<string[]> {
    const [primaryNames, otherNames] = await this.listBoth('')
    this.addRoutes(primaryNames, otherNames)
    this.reportSecondNames()
    const held = new Set(otherNames)
    const routed = [...this.routes].filter(([, name]) => held.has(name)).map(([listed]) => listed)
    const pool = otherNames.filter((name) => name === ASSET_DIRECTORY_PREFIX)
    return [...new Set([...primaryNames, ...routed, ...pool])]
  }

  /** Gives each name that is new in the other store its name here, in code unit order. */
  private addRoutes(primaryNames: readonly string[], otherNames: readonly string[]): void {
    const routes = new Map(this.routes)
    const routed = new Set(routes.values())
    const inPrimary = new Set(primaryNames)
    const newNames = otherNames.filter(
      (name) => name !== ASSET_DIRECTORY_PREFIX && !routed.has(name),
    )
    for (const name of newNames.sort()) {
      const isFree = !inPrimary.has(name) && !routes.has(name)
      const taken = new Set([...primaryNames, ...otherNames, ...routes.keys()])
      routes.set(isFree ? name : secondNameFor(name, taken), name)
    }
    this.routes = routes
  }

  /** Reports after the first listing, and after each later one that gave another second name. */
  private reportSecondNames(): void {
    const renamed = [...this.routes].filter(([listed, name]) => listed !== name)
    if (renamed.length !== this.reportedCount) {
      this.reportedCount = renamed.length
      this.onSecondNames?.(Object.fromEntries(renamed.map(([listed, name]) => [name, listed])))
    }
  }

  /** The place of a project path, or the place in the primary store for any other path. */
  private placeOf(path: string): StoredPlace {
    const listed = path.replace(/\/.*/, '')
    const name = this.routes.get(listed)
    return name === undefined
      ? { store: this.primary, path }
      : { store: this.other, path: name + path.slice(listed.length) }
  }

  private readAsset(path: string): Promise<Uint8Array | undefined> {
    return this.askForAsset(
      (store) => store.readFile(path),
      (bytes) => bytes.byteLength > 0,
    )
  }

  private sizeOfAsset(path: string): Promise<number | undefined> {
    return this.askForAsset(
      (store) => store.byteLengthOf(path),
      (size) => size > 0,
    )
  }

  /**
   * An asset comes from the other store when the primary has no file of it or an empty one, and an
   * empty one stands when the other store has none. Each store is asked at most once.
   */
  private async askForAsset<Answer>(
    ask: (store: DirectoryPort) => Promise<Answer | undefined>,
    hasContent: (answer: Answer) => boolean,
  ): Promise<Answer | undefined> {
    const own = await ask(this.primary)
    if (own !== undefined && hasContent(own)) {
      return own
    }
    return (await ask(this.other)) ?? own
  }

  /** Dates by the rule of {@link askForAsset}, without a size question to the other store. */
  private async dateOfAsset(path: string): Promise<string | undefined> {
    if (await this.primary.byteLengthOf(path)) {
      return this.primary.modifiedAt(path)
    }
    return (await this.other.modifiedAt(path)) ?? this.primary.modifiedAt(path)
  }

  private placesToRemove(path: string): StoredPlace[] {
    return isAssetPath(path)
      ? [
          { store: this.primary, path },
          { store: this.other, path },
        ]
      : [this.placeOf(path)]
  }
}

/**
 * One root over two. Rejects when `other` cannot be listed now.
 *
 * The first segment of a path selects the store. A project that only `other` holds is read, written
 * and removed there; every other name belongs to `primary`. When both hold a name, it means the
 * project of `primary`, and the one of `other` is listed under a second name that is a valid
 * project id. The same contents give the same names each time, and a delete of the first project
 * leaves its name taken in `primary`, so that the second name outlasts it. The shared asset pool is
 * one pool: writes go to `primary`, reads fall back to `other`, and a removal takes both copies.
 *
 * `onSecondNames` gets every second name once before this resolves, also when there is none, and
 * again whenever a later listing of the root gives another one.
 */
export async function spanDirectories(
  primary: DirectoryPort,
  other: DirectoryPort,
  onSecondNames?: (names: SecondNames) => void,
): Promise<DirectoryPort> {
  const directory = new SpanningDirectory(primary, other, onSecondNames)
  await directory.list('')
  return directory
}
