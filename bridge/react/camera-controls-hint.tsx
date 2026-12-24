import type { CSSProperties } from 'react'
import type { NavMode } from './scene-nav-toolbar'

/**
 * What the hint describes: a camera mode, or walk mode with a placement held, while the pane has the
 * pointer captured ('placing') or not ('capturing').
 */
export type ControlsHintMode = NavMode | 'placing' | 'capturing'

const WALK_KEY_LINES = ['W A S D to move', 'E to open or close', 'R to shut every opening']

const HINT_LINES_BY_MODE: Record<ControlsHintMode, readonly string[]> = {
  orbit: ['Drag to orbit', 'Right-drag to pan', 'Scroll to zoom', 'Click to select'],
  walk: ['Drag to look', ...WALK_KEY_LINES],
  placing: ['Click to place', ...WALK_KEY_LINES],
  capturing: ['Click to aim', ...WALK_KEY_LINES],
}

// A subtle caption anchored in the bottom-left corner of the pane, out of the canvas
// layout flow (absolute) so it does not shrink the height-measuring canvas, and inert to
// pointer events so it never blocks a drag. It reads the design tokens that cascade from
// the editor shell it renders inside.
const HINT_STYLE: CSSProperties = {
  position: 'absolute',
  left: 'var(--space-3)',
  bottom: 'var(--space-3)',
  margin: 0,
  padding: 'var(--space-1) var(--space-2)',
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--space-1)',
  listStyle: 'none',
  fontSize: 'var(--font-size-sm)',
  color: 'var(--color-text-muted)',
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-sm)',
  pointerEvents: 'none',
  userSelect: 'none',
}

/**
 * The per-mode controls hint lines for the three-dimensional camera. Orbit mode rotates
 * on a left drag, pans on a right drag, zooms on the wheel, and selects on a click; walk
 * mode looks on a drag, moves with the W, A, S, and D keys, uses E to open or close the
 * opening it faces, and uses R to shut every opening on the floor. Walk mode gates
 * selection off, so only orbit mode names the click. With a placement held in walk mode,
 * the first click captures the pointer to aim and the next one places. Given the name of what a
 * held placement places, the click lines of walk mode name it, and orbit mode, where a click still
 * selects, first says to choose Walk.
 */
// eslint-disable-next-line react-refresh/only-export-components -- the pure hint data ships beside the component that renders it and this slice's test imports cameraControlsHint from ./camera-controls-hint.
export function cameraControlsHint(mode: ControlsHintMode, placedName?: string): readonly string[] {
  const lines = HINT_LINES_BY_MODE[mode]
  if (placedName === undefined) return lines
  if (mode === 'orbit') return [`Choose Walk to place ${placedName} here`, ...lines]
  const [click, ...walkKeys] = lines
  return [`${click} ${placedName}`, ...walkKeys]
}

/**
 * A small, pointer-inert caption that lists the active camera mode's controls over the
 * scene canvas. It is inert to pointer events so it never blocks an orbit or look drag.
 * Orbit mode also names clicking to select an object, since walk mode gates selection off.
 */
export function CameraControlsHint({
  mode,
  placedName,
}: {
  mode: ControlsHintMode
  placedName?: string | undefined
}) {
  return (
    <ul
      role="group"
      aria-label="Camera controls"
      className="camera-controls-hint"
      style={HINT_STYLE}
    >
      {cameraControlsHint(mode, placedName).map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  )
}
