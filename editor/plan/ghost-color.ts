// The color of the placement ghost the 3D views draw. The engine takes a color value, never a CSS
// custom property name, and the ghost material carries its own see-through opacity, so the color
// is the design-system token made opaque.

/**
 * The ghost color the scene harness baselines draw, and the fallback when the token reads empty.
 * It mirrors `--color-canvas-ghost` of the light theme in tokens.css, made opaque.
 */
export const DEFAULT_GHOST_COLOR = '#8b692a'

const GHOST_COLOR_TOKEN = '--color-canvas-ghost'
const TRANSLUCENT_COLOR = /^rgba\(\s*([^,]+),\s*([^,]+),\s*([^,]+),[^)]*\)$/

/**
 * Resolves the ghost color from a variable reader (normally
 * `getComputedStyle(element).getPropertyValue`), drops the alpha of a translucent token, and falls
 * back to the default when the token reads empty.
 */
export function resolveGhostColor(readVar: (name: string) => string): string {
  const value = readVar(GHOST_COLOR_TOKEN).trim()
  if (value === '') return DEFAULT_GHOST_COLOR
  const translucent = TRANSLUCENT_COLOR.exec(value)
  return translucent ? `rgb(${translucent[1]}, ${translucent[2]}, ${translucent[3]})` : value
}
