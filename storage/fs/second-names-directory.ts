import type { DirectoryPort } from './directory-port'
import { ForwardingDirectory } from './forwarding-directory'

/** Each id whose project here is listed under a second name, with that name. */
export type SecondNames = Readonly<Record<string, string>>

/**
 * A root whose projects are listed, read, written and removed under their second names. The plain
 * id then leads to the place that the second name had in `root`, which is empty, so nothing under
 * the plain id reaches the project that has a second name.
 */
export class SecondNamesDirectory extends ForwardingDirectory {
  private readonly swapped: ReadonlyMap<string, string>

  constructor(root: DirectoryPort, names: SecondNames) {
    super(root)
    const pairs = Object.entries(names)
    this.swapped = new Map([
      ...pairs,
      ...pairs.map(([id, secondName]): [string, string] => [secondName, id]),
    ])
  }

  protected override pathInRoot(path: string): string {
    const name = path.replace(/\/.*/, '')
    return this.otherNameOf(name) + path.slice(name.length)
  }

  override async list(prefix: string): Promise<string[]> {
    const children = await super.list(prefix)
    return prefix === '' ? children.map((name) => this.otherNameOf(name)) : children
  }

  /** The second name of an id and the id of a second name; any other name is its own. */
  private otherNameOf(name: string): string {
    return this.swapped.get(name) ?? name
  }
}
