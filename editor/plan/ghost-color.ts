// The color of the placement ghost the 3D views draw. The engine takes a color value, never a CSS
// custom property name, and the ghost material carries its own see-through opacity, so the color
// is the design-system token made opaque.

/**
 * The ghost color the scene harness baselines draw, and the fallback when the token reads empty.
 * It mirrors `--color-canvas-ghost` of the light theme in tokens.css, made opaque.
 */
export const DEFAULT_GHOST_COLOR = '#8b692a'
