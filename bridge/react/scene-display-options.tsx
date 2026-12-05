import { edgeOverlayDrawn, useViewStyle } from './environment-session-context'
import { ToolbarButton } from './toolbar-button'

interface SceneDisplayOptionsProps {
  edgeOverlay?: boolean | undefined
  onToggleEdgeOverlay?: (() => void) | undefined
  aimGuide?: boolean | undefined
  onToggleAimGuide?: (() => void) | undefined
}

const DRAFTING_EDGES_REASON = 'Drafting always shows surface edges'

/**
 * The display-options group: view-only styling toggles for the three-dimensional scene, session
 * state that is never saved to the project. It holds the surface-edge overlay toggle (ADR-0132):
 * pressed means the dark hidden-line edges draw over every surface, and the default is off in
 * Orbit. Drafting always draws them, so there the toggle shows pressed and unavailable
 * (ADR-0227) while the user's own choice waits for daylight. It also holds the aim-guide toggle:
 * pressed means the walk-mode dot and target outline show, and the default is on. The props are
 * optional; this group supplies their session defaults so the toolbar can forward them straight
 * through.
 */
export function SceneDisplayOptions({
  edgeOverlay = false,
  onToggleEdgeOverlay = () => {},
  aimGuide = true,
  onToggleAimGuide = () => {},
}: SceneDisplayOptionsProps) {
  const style = useViewStyle()
  const drafting = style === 'drafting'
  return (
    <div
      role="group"
      aria-label="Display options"
      className="scene-nav-toolbar__display scene-nav-toolbar__secondary"
    >
      <ToolbarButton
        label="Surface edges"
        pressed={edgeOverlayDrawn(style, edgeOverlay)}
        onActivate={onToggleEdgeOverlay}
        unavailableReason={drafting ? DRAFTING_EDGES_REASON : undefined}
      />
      <ToolbarButton label="Aim guide" pressed={aimGuide} onActivate={onToggleAimGuide} />
    </div>
  )
}
