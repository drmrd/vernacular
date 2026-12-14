// Type declarations for layers.mjs (the layer stack and its reverse-dependency
// closure) so the architecture tests can import it under the strict TypeScript
// config (allowJs is off, so an untyped .mjs import would otherwise be an error).

/** The layer stack in dependency order, lowest first. */
export const LAYERS: readonly string[]

/** The layer of a repo-relative file path, or null if it is not in a layer. */
export function layerOf(file: string): string | null

/** The lowest changed layer and every layer above it, lowest first. */
export function affectedLayers(changedLayers: Iterable<string>): string[]
