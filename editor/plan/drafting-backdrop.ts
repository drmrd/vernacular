// The background color of the drafting 3D view. The engine takes a color value, never a CSS
// custom property name, so the shell resolves the design-system token the same way
// `resolvePlanPalette` resolves the plan canvas colors.

const DRAFTING_BACKDROP_TOKEN = '--color-canvas-drafting-backdrop'

// The light paper, used when the token reads empty (tests, server render). It mirrors the
// `--color-canvas-drafting-backdrop` value in tokens.css.
export const DEFAULT_DRAFTING_BACKDROP = '#fbf7ef'

/**
 * Resolves the drafting backdrop from a variable reader (normally
 * `getComputedStyle(element).getPropertyValue`), falling back to the light paper when the token
 * reads empty.
 */
export function resolveDraftingBackdrop(readVar: (name: string) => string): string {
  const value = readVar(DRAFTING_BACKDROP_TOKEN).trim()
  return value !== '' ? value : DEFAULT_DRAFTING_BACKDROP
}
