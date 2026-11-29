// The test does not see an object spread, a computed key, a structural type, or a destructuring
// assignment, so check those by hand before the list counts as empty.
// Each later change takes files off this list, and it must be empty before an arc reaches a user.
export const WALL_END_READ_EXCEPTIONS: readonly string[] = [
  'editor/plan/hit-test-wall-face.ts',
  'editor/plan/hit-test.ts',
  'editor/plan/marquee.ts',
  'editor/plan/opening-drag.ts',
  'editor/plan/place-opening.ts',
  'editor/plan/plan-wall-graph.ts',
  'editor/plan/selection-entities.ts',
  'editor/plan/snap.ts',
  'editor/plan/use-opening-resizing.ts',
  'editor/plan/use-viewport-controls.ts',
  'editor/plan/use-wall-editing.ts',
  'editor/plan/wall-editing.ts',
  'editor/shell/tool-rail.tsx',
  'engine/scene/wall-builder.ts',
  'engine/scene/wall-prism.ts',
]
