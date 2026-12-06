// The background color of the drafting 3D view. The engine takes a color value, never a CSS
// custom property name, so the shell resolves the design-system token the same way
// `resolvePlanPalette` resolves the plan canvas colors.

import { DEFAULT_DRAFTING_BACKDROP } from '../../core'

const DRAFTING_BACKDROP_TOKEN = '--color-canvas-drafting-backdrop'

export { DEFAULT_DRAFTING_BACKDROP }

/**
 * Resolves the drafting backdrop from a variable reader (normally
 * `getComputedStyle(element).getPropertyValue`), falling back to the light paper when the token
 * reads empty.
 */
export function resolveDraftingBackdrop(readVar: (name: string) => string): string {
  const value = readVar(DRAFTING_BACKDROP_TOKEN).trim()
  return value !== '' ? value : DEFAULT_DRAFTING_BACKDROP
}
