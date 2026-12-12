import { SceneNavToolbar } from './scene-nav-toolbar'
import type { BuildingViewState } from './use-building-view-state'
import type { DoorwayTarget } from './use-doorway-target'
import { useInteractiveObjects } from './use-interactive-objects'
import type { SceneNavigationState } from './use-scene-navigation'
import { ViewStyleControl } from './view-style-control'

export interface SceneViewToolbarProps {
  nav: SceneNavigationState
  buildingView: BuildingViewState
  edgeOverlay: boolean
  onToggleEdgeOverlay: () => void
  doorway: DoorwayTarget | null
}

// Feeds the navigation toolbar from the view's grouped session state: the camera
// navigation, the building-view scope, and the edge-overlay display option, plus whether the
// doorway preset has a target. The toolbar's own props stay flat so it can be exercised in
// isolation. The shared environment session is written by the editor's Environment panel.
export function SceneViewToolbar({
  nav,
  buildingView,
  edgeOverlay,
  onToggleEdgeOverlay,
  doorway,
}: SceneViewToolbarProps) {
  const interactiveObjects = useInteractiveObjects()
  return (
    <SceneNavToolbar
      mode={nav.mode}
      onModeChange={nav.setMode}
      selectionEnabled={nav.selectionEnabled}
      onToggleSelection={nav.toggleSelection}
      revealInterior={nav.revealInterior}
      onRevealInteriorChange={nav.setRevealInterior}
      onReset={nav.resetView}
      onPreset={nav.applyPreset}
      doorway={doorway}
      scope={buildingView.scope}
      onScopeChange={buildingView.setScope}
      showUnderground={buildingView.showUnderground}
      onToggleUnderground={buildingView.toggleUnderground}
      showRoof={buildingView.showRoof}
      onToggleRoof={buildingView.toggleRoof}
      edgeOverlay={edgeOverlay}
      onToggleEdgeOverlay={onToggleEdgeOverlay}
      aimGuide={nav.aimGuide}
      onToggleAimGuide={nav.toggleAimGuide}
      interactiveObjectsAtDefault={interactiveObjects.atDefault}
      onResetInteractiveObjects={interactiveObjects.reset}
      viewStyleControl={<ViewStyleControl />}
    />
  )
}
