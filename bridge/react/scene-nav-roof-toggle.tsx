import { ToolbarButton } from './toolbar-button'
import type { SceneScope } from './view-scene-graph'

/** Shown when the roof toggle sits inert because the view holds one floor only. */
const ROOF_WHOLE_BUILDING_ONLY = 'Roofs show in the whole-building view'

interface RoofToggleProps {
  scope: SceneScope
  showRoof: boolean
  onToggleRoof: () => void
}

/**
 * Shows or hides the building's roofs. Roofs draw only in the whole-building view, so the toggle
 * is unavailable in the one-floor view; a pressed toggle means the roofs are in the model. It
 * changes the view only and dispatches no command.
 */
export function RoofToggle({ scope, showRoof, onToggleRoof }: RoofToggleProps) {
  return (
    <ToolbarButton
      label="Show roof"
      pressed={showRoof}
      onActivate={onToggleRoof}
      unavailableReason={scope === 'floor' ? ROOF_WHOLE_BUILDING_ONLY : undefined}
    />
  )
}
