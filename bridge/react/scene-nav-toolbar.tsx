import type { ReactNode } from 'react'
import type { CameraPreset } from '../../core'

import type { RevealInteriorMode } from '../scene-session/scene-session-store'
import { SceneDisplayMenu } from './scene-display-menu'
import { SceneDisplayOptions } from './scene-display-options'
import { ModeToggle, RevealInteriorToggle, ScopeToggle } from './scene-nav-segmented-toggles'
import { RoofToggle } from './scene-nav-roof-toggle'
import { SceneObjectControls } from './scene-object-controls'
import { ToolbarButton } from './toolbar-button'
import type { SceneScope } from './view-scene-graph'

import './scene-nav-toolbar.css'

export type NavMode = 'orbit' | 'walk'

export type PresetChoice = CameraPreset | 'doorway' | 'entrance'

/**
 * The door the Doorway preset would frame: what to call it, and whether it is there because
 * the user selected it rather than because it was the first door found. Absent (null) means
 * the view holds no door at all, which is the one case that disables the preset outright.
 *
 * `DoorwayTarget` in use-doorway-target.ts is what the live view actually passes here. The
 * two are matched structurally rather than by a shared import, so the meaning of these
 * fields has to be changed in both places at once.
 */
type DoorwayChoice = { name: string; selected: boolean }

const PRESET_VIEW_BUTTONS: ReadonlyArray<{ label: string; preset: CameraPreset }> = [
  { label: 'Top down', preset: 'top' },
  { label: 'North', preset: 'north' },
  { label: 'South', preset: 'south' },
  { label: 'East', preset: 'east' },
  { label: 'West', preset: 'west' },
]

interface SceneNavToolbarProps {
  mode: NavMode
  onModeChange: (mode: NavMode) => void
  onReset: () => void
  selectionEnabled?: boolean
  onToggleSelection?: () => void
  revealInterior?: RevealInteriorMode
  onRevealInteriorChange?: (state: RevealInteriorMode) => void
  onPreset?: (preset: PresetChoice) => void
  doorway?: DoorwayChoice | null
  scope?: SceneScope
  onScopeChange?: (scope: SceneScope) => void
  showUnderground?: boolean
  onToggleUnderground?: () => void
  showRoof?: boolean
  onToggleRoof?: () => void
  edgeOverlay?: boolean
  onToggleEdgeOverlay?: () => void
  aimGuide?: boolean
  onToggleAimGuide?: () => void
  /**
   * The view-style switch, supplied by the view that owns the environment session. It sits in
   * the Display panel after the display options.
   */
  viewStyleControl?: ReactNode
  /**
   * True when no interactive object (no door or window) is out of its default state; the
   * close control is disabled then. Omitted means true.
   */
  interactiveObjectsAtDefault?: boolean
  /** Returns every interactive object to its default state; the close control calls it. */
  onResetInteractiveObjects?: () => void
}

/**
 * Whether the walk camera is the one driving the view. Walk mode rewrites the camera every
 * frame and treats a canvas click as mouse-look, so every control that steers the orbit
 * camera or an orbit-only render pass reaches nothing until the view returns to orbit. One
 * predicate for the whole toolbar, so the clusters cannot drift apart on which controls go
 * inert. It stays unexported because `react-refresh/only-export-components` reserves this
 * file's exports for components; the matching render gates read `mode` directly.
 */
function walkCameraDriving(mode: NavMode): boolean {
  return mode === 'walk'
}

/**
 * Hover text for the controls that only reach the render under the orbit camera. Each names
 * what it steers, so a walk-mode user reads why it sits inert instead of assuming it broke.
 */
const ORBIT_ONLY_REASONS = {
  select: 'Picks with the orbit camera. A walk-mode click engages mouse-look instead.',
  revealInterior:
    'Thins the walls between the orbit camera and the rooms. Walk mode is already inside them.',
  preset: 'Poses the orbit camera. Walk mode would overwrite the pose on the next frame.',
  resetView:
    'Refits the orbit camera to the model. Walk mode would overwrite the framing on the next frame.',
} as const

/**
 * Shown when the view holds no door. The preset stands the camera in the opening and looks
 * inward, which only reads as a doorway for a door, so a plan of windows leaves it nothing
 * to frame. It names the fix rather than only reporting the block.
 */
const NO_DOORWAY_REASON =
  'No door in view to frame. Add a door, or show the floor its doors are on, to use this preset.'

/** Explains the Entrance preset, which stands outside and looks at the front of the house. */
const ENTRANCE_TITLE = 'Looks at the front of the house from outside.'

/** Shown when the underground toggle sits inert because the view holds one floor only. */
const UNDERGROUND_WHOLE_BUILDING_ONLY =
  'Applies to the whole-building view. Choose Whole building to show or hide the levels below grade.'

/** No door in the view, the one state that disables the Doorway preset on its own. */
function doorwayMissing(doorway: DoorwayChoice | null | undefined): doorway is null | undefined {
  return doorway === null || doorway === undefined
}

/**
 * Why the Doorway preset can frame nothing, or undefined when it can. Walk mode answers first
 * because it overrides every camera control; a missing door answers next because it is the
 * harder block to guess at.
 */
function doorwayUnavailableReason(
  doorway: DoorwayChoice | null | undefined,
  inertInWalk: boolean,
): string | undefined {
  if (inertInWalk) return ORBIT_ONLY_REASONS.preset
  if (doorwayMissing(doorway)) return NO_DOORWAY_REASON
  return undefined
}

/** What the available Doorway preset will frame, so the user knows which door it stands in. */
function doorwayTitle(doorway: DoorwayChoice | null | undefined): string | undefined {
  if (doorwayMissing(doorway)) return undefined
  if (doorway.selected) return `Stands in the ${doorway.name} you selected and looks in.`
  return `Stands in the first ${doorway.name} in view and looks in.`
}

interface CameraPresetButtonsProps {
  onPreset: ((preset: PresetChoice) => void) | undefined
  onReset: () => void
  doorway: DoorwayChoice | null | undefined
  mode: NavMode
}

/**
 * The camera preset group. It starts with the Reset view button, which sits here so the toolbar
 * keeps two rows at 1280x720 (ADR-0220).
 */
function CameraPresetButtons({ onPreset, onReset, doorway, mode }: CameraPresetButtonsProps) {
  const inertInWalk = walkCameraDriving(mode)
  return (
    <div
      role="group"
      aria-label="Camera presets"
      className="scene-nav-toolbar__presets scene-nav-toolbar__secondary"
    >
      <ResetViewButton mode={mode} onReset={onReset} />
      {PRESET_VIEW_BUTTONS.map(({ label, preset }) => (
        <ToolbarButton
          key={preset}
          label={label}
          unavailableReason={inertInWalk ? ORBIT_ONLY_REASONS.preset : undefined}
          onActivate={() => onPreset?.(preset)}
        />
      ))}
      {/* Doorway answers to two reasons rather than the five fixed presets' one: the walk
          camera driving, and a view holding no door to stand in. Its reason is resolved
          alongside its own availability so the two stay paired with the text that explains
          them, and it speaks even when available, because which door the preset picks is not
          something the button's label can show. */}
      <ToolbarButton
        label="Doorway"
        unavailableReason={doorwayUnavailableReason(doorway, inertInWalk)}
        title={doorwayTitle(doorway)}
        onActivate={() => onPreset?.('doorway')}
      />
      <ToolbarButton
        label="Entrance"
        unavailableReason={inertInWalk ? ORBIT_ONLY_REASONS.preset : undefined}
        title={ENTRANCE_TITLE}
        onActivate={() => onPreset?.('entrance')}
      />
    </div>
  )
}

interface ResetViewButtonProps {
  mode: NavMode
  onReset: () => void
}

/** Returns the camera to the framed starting view it opened on. */
function ResetViewButton({ mode, onReset }: ResetViewButtonProps) {
  const inertInWalk = walkCameraDriving(mode)
  return (
    <ToolbarButton
      label="Reset view"
      unavailableReason={inertInWalk ? ORBIT_ONLY_REASONS.resetView : undefined}
      onActivate={onReset}
    />
  )
}

interface PrimaryClusterProps {
  scope: SceneScope
  onScopeChange: (scope: SceneScope) => void
  showUnderground: boolean
  onToggleUnderground: () => void
  showRoof: boolean
  onToggleRoof: () => void
  mode: NavMode
  onModeChange: (mode: NavMode) => void
  selectionEnabled: boolean
  onToggleSelection: () => void
  revealInterior: RevealInteriorMode
  onRevealInteriorChange: (state: RevealInteriorMode) => void
}

/**
 * The primary navigation tier: the view-scope toggle and its underground and roof controls, the
 * orbit/walk camera modes, click-to-select, and the reveal-interior states, gathered into one
 * tight cluster that fits a single row so they read as the dominant controls. Reset view leads
 * the camera presets instead, keeping this row short enough for the two-row toolbar of ADR-0220.
 */
function PrimaryCluster(props: PrimaryClusterProps) {
  const inertInWalk = walkCameraDriving(props.mode)
  return (
    <div className="scene-nav-toolbar__primary">
      <ScopeToggle scope={props.scope} onScopeChange={props.onScopeChange} />
      {/*
        Shows or hides the building's below-grade levels (a basement). It applies only to the
        whole-building view, so it is disabled in the active-floor scope; a pressed toggle
        means the underground levels are in the model. A walk also draws the active floor while
        the toggle is off.
      */}
      <ToolbarButton
        label="Underground levels"
        pressed={props.showUnderground}
        onActivate={props.onToggleUnderground}
        unavailableReason={props.scope === 'floor' ? UNDERGROUND_WHOLE_BUILDING_ONLY : undefined}
      />
      <RoofToggle scope={props.scope} showRoof={props.showRoof} onToggleRoof={props.onToggleRoof} />
      <ModeToggle mode={props.mode} onModeChange={props.onModeChange} />
      {/* Click-to-select defaults on: a pressed toggle reflects whether selecting is currently on. */}
      <ToolbarButton
        label="Select"
        pressed={props.selectionEnabled}
        onActivate={props.onToggleSelection}
        unavailableReason={inertInWalk ? ORBIT_ONLY_REASONS.select : undefined}
      />
      <RevealInteriorToggle
        revealInterior={props.revealInterior}
        onRevealInteriorChange={props.onRevealInteriorChange}
        unavailableReason={inertInWalk ? ORBIT_ONLY_REASONS.revealInterior : undefined}
      />
    </div>
  )
}

/** The optional toolbar props that carry a stand-in when a caller omits them. */
type DefaultedToolbarProps = Required<
  Pick<
    SceneNavToolbarProps,
    | 'selectionEnabled'
    | 'onToggleSelection'
    | 'revealInterior'
    | 'onRevealInteriorChange'
    | 'scope'
    | 'onScopeChange'
    | 'showUnderground'
    | 'onToggleUnderground'
    | 'showRoof'
    | 'onToggleRoof'
  >
>

/**
 * The stand-ins themselves, applied by spread rather than by per-parameter initializers:
 * a default per parameter counts as a branch, which pushed the toolbar over the
 * complexity budget as the prop list grew.
 */
const TOOLBAR_DEFAULTS: DefaultedToolbarProps = {
  selectionEnabled: true,
  onToggleSelection: () => {},
  revealInterior: 'when-close',
  onRevealInteriorChange: () => {},
  scope: 'floor',
  onScopeChange: () => {},
  showUnderground: true,
  onToggleUnderground: () => {},
  showRoof: true,
  onToggleRoof: () => {},
}

/** The toolbar props with every defaulted one resolved to a value. */
type ResolvedToolbarProps = SceneNavToolbarProps & DefaultedToolbarProps

/**
 * The toolbar's four clusters, in reading order: primary, presets, scene objects, and the Display
 * button, whose panel holds the display options and then the view style.
 */
function ToolbarClusters(props: ResolvedToolbarProps) {
  return (
    <>
      <PrimaryCluster
        scope={props.scope}
        onScopeChange={props.onScopeChange}
        showUnderground={props.showUnderground}
        onToggleUnderground={props.onToggleUnderground}
        showRoof={props.showRoof}
        onToggleRoof={props.onToggleRoof}
        mode={props.mode}
        onModeChange={props.onModeChange}
        selectionEnabled={props.selectionEnabled}
        onToggleSelection={props.onToggleSelection}
        revealInterior={props.revealInterior}
        onRevealInteriorChange={props.onRevealInteriorChange}
      />
      <CameraPresetButtons
        onPreset={props.onPreset}
        onReset={props.onReset}
        doorway={props.doorway}
        mode={props.mode}
      />
      <SceneObjectControls
        atDefault={props.interactiveObjectsAtDefault}
        onReset={props.onResetInteractiveObjects}
      />
      <SceneDisplayMenu>
        <SceneDisplayOptions
          edgeOverlay={props.edgeOverlay}
          onToggleEdgeOverlay={props.onToggleEdgeOverlay}
          aimGuide={props.aimGuide}
          onToggleAimGuide={props.onToggleAimGuide}
        />
        {props.viewStyleControl}
      </SceneDisplayMenu>
    </>
  )
}

/**
 * Navigation chrome for the three-dimensional scene view. It exposes a toggle between
 * viewing the active floor and the whole building stacked (with a control to show or
 * hide underground levels such as a basement), a toggle between the orbit and walk
 * camera modes, a control that returns the camera to its framed starting view, a
 * group of camera presets (a top-down view, the four elevations, and a view from a
 * doorway), a scene-objects group holding the control that closes every open door and
 * window in either camera mode, and a Display button. The button opens a panel holding the
 * display-options group (the surface-edge overlay and aim-guide toggles) and, when the caller
 * supplies one, the view-style group, so those toggles take no toolbar row of their own.
 * Pressed states are reflected through `aria-pressed` so assistive technology
 * announces the active view and camera mode.
 */
export function SceneNavToolbar(props: SceneNavToolbarProps) {
  return (
    <div role="toolbar" aria-label="3D navigation" className="scene-nav-toolbar">
      <ToolbarClusters {...TOOLBAR_DEFAULTS} {...props} />
    </div>
  )
}
