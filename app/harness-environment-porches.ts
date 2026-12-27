import type { HarnessScene } from '../bridge'

/** The harness fixtures of porches and porch steps, each named directly by the `?scene=` query param. */
export const PORCH_SCENE_KEYS: readonly HarnessScene[] = [
  'porch',
  'porch-stoop',
  'porch-mixed-materials',
  'porch-stone-steps',
  'porch-roof-join',
  'porch-l-shaped',
  'porch-wrap-around',
  'porch-inside-corner',
  'porch-mansard',
  'porch-mansard-wrap-around',
  'porch-steps-ghost',
  'porch-steps-ghost-floating',
]
