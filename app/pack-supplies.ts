import { packSuppliesFrom, type LibraryItem, type PackSupplies, type TextureItem } from '../storage'

/** A library whose catalog includes the unlisted pack sources that its list leaves out. */
export interface PackCatalog {
  catalog(): Promise<readonly LibraryItem[]>
  catalogTextures(): Promise<readonly TextureItem[]>
}

/**
 * What the installed packs supply, read when the action runs. With no library nothing is known, so
 * the result is undefined. A library whose catalog cannot be read gives a function that accepts
 * every reference, so a pack that cannot be read raises no false report.
 */
export async function loadPackSupplies(
  library: PackCatalog | undefined,
): Promise<PackSupplies | undefined> {
  if (library === undefined) {
    return undefined
  }
  try {
    const models = await library.catalog()
    const textures = await library.catalogTextures()
    return packSuppliesFrom([...models, ...textures])
  } catch (error: unknown) {
    console.warn(
      'The asset library catalog cannot be read; no pack asset counts as missing.',
      error,
    )
    return () => true
  }
}
