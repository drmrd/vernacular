import './plan-overlay.css'
import { useState, type ReactElement } from 'react'
import { sameElement, type Point, type SceneGraph, type UnitPreferences } from '../../core'
import type { SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { EditLayer } from '../tools/edit-layer-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { dimensionChips, type DimensionChip } from './dimension-chip'
import type { DragReadout } from './drag-readout'
import type { PreviewSegment } from './draw-plan'
import { formatReadout, segmentReadout } from './draw-readout'
import { ElementHandleProxies } from './element-handle-proxies'
import { ProxyListbox } from './proxy-listbox'
import { useOpeningTool } from './opening-tool-context'
import type { OverlayEntity } from './overlay-entities'
import {
  angleLockAnnouncement,
  announcementCarrierKey,
  refusalText,
  selectionAnnouncement,
  snapAnnouncement,
  snapStatusLabel,
} from './overlay-announce'
import type { SnapResult } from './snap'
import { CandidateDot } from './candidate-marker'
import { Compass } from './compass'
import { scaleBar } from './scale-bar'
import type { HandleTarget } from './use-element-handles'
import { useHandleKeys } from './use-handle-keys'
import type { WallDrawNotice } from './use-plan-authoring'
import { useOverlayEntities } from './use-overlay-entities'
import { ToolFeedbackLayer } from './tool-feedback-layer'
import { useOverlayKeyboard, type OverlayKeyboard } from './use-overlay-keyboard'
import { useToolSpeech } from './use-tool-speech'
import { worldToScreen, type ScreenPoint, type Viewport } from './viewport'

// The width the scale bar reaches toward before rounding down to a nice round
// distance; a bar near this many pixels reads clearly without crowding the corner.
const SCALE_BAR_TARGET_PX = 80

export interface PlanOverlayProps {
  viewport: Viewport
  graph: SceneGraph
  // The whole building's graph, which numbers each element so a label does not change
  // from floor to floor.
  buildingGraph: SceneGraph
  // The nodes the plan does not draw, which have no proxy.
  hiddenNodeIds: ReadonlySet<string>
  selectedIds: ReadonlySet<string>
  selection: SelectionStore
  preferences: UnitPreferences
  snap: SnapResult | null
  // The active tool, used to gate the keyboard authoring candidate marker so it
  // never paints under the select tool (the at-rest visual-regression state).
  tool: ToolId
  // The active edit layer scopes which entity proxies are keyboard-reachable, so a
  // keyboard user can only select what the active layer leaves selectable, matching
  // how the same layer scopes pointer selection. The dimension chips stay unscoped.
  layer: EditLayer
  // The in-progress wall-draw segment, present only while drawing, which drives the
  // live readout chip and the angle-lock announcement.
  preview?: PreviewSegment
  // The live drag readout pill (anchor and text), present only while a move-drag
  // runs. The wall draw and the move drag never co-occur, so this is independent of
  // the preview-driven readout chip.
  readout?: DragReadout
  // The keyboard authoring candidate point, marked on the canvas while a creative
  // tool is active so a keyboard user can see where Enter will drop geometry.
  authoringCandidate?: Point
  // The live keyboard authoring announcement ("Wall vertex dropped", etc.); when
  // non-empty it wins the single live region over the snap/selection text.
  authoringAnnouncement?: string
  wallNotice?: WallDrawNotice | undefined
  // The project site's north bearing in radians (the angle from plan-up to true
  // north), rotating the compass so the mark points at true north. Absent or zero
  // leaves north pointing up, the plan as drawn.
  northBearing?: number | undefined
  // The selected element whose handles are on the plan, each of which has a button here.
  handleTarget?: HandleTarget | undefined
}

// The creative tools that drop free points on the canvas, which the keyboard
// authoring candidate marker paints under. Gated as a set so the marker never
// renders at rest under select, keeping the home screenshot byte-identical.
const CREATIVE_AUTHORING_TOOLS: ReadonlySet<ToolId> = new Set<ToolId>([
  'draw-wall',
  'dimension',
  'place-opening',
  'place-furniture',
  'place-stair',
])

function isCreativeAuthoringTool(tool: ToolId): boolean {
  return CREATIVE_AUTHORING_TOOLS.has(tool)
}

interface PillProps {
  className: string
  screen: ScreenPoint
  text: string
}

// A read-only label pill anchored at a screen point. Shared by the dimension chips
// and the focus tooltip; the container's translate centers it on the anchor.
function PositionedPill({ className, screen, text }: PillProps): ReactElement {
  return (
    <div className={className} style={{ position: 'absolute', left: screen.x, top: screen.y }}>
      {text}
    </div>
  )
}

function ChipLayer({ chips }: { chips: readonly DimensionChip[] }): ReactElement {
  return (
    <>
      {chips.map((chip) => (
        <PositionedPill
          key={chip.id}
          className="plan-overlay__chip"
          screen={chip.screen}
          text={chip.label}
        />
      ))}
    </>
  )
}

interface FocusTooltipProps {
  entity: OverlayEntity | undefined
  viewport: Viewport
  visible: boolean
}

// The label pill for the keyboard-focused entity; absent until a proxy holds focus.
function FocusTooltip({ entity, viewport, visible }: FocusTooltipProps): ReactElement | null {
  if (!visible || entity === undefined) {
    return null
  }
  return (
    <PositionedPill
      className="plan-overlay__tooltip"
      screen={worldToScreen(entity.anchor, viewport)}
      text={entity.label}
    />
  )
}

interface CandidateMarkerProps {
  candidate: Point | undefined
  tool: ToolId
  viewport: Viewport
}

// The small marker showing where the keyboard authoring candidate sits, so a
// keyboard user can see where Enter will drop geometry. It paints only while a
// creative tool is active, so it is absent at rest under the select tool and the
// home screenshot stays byte-identical.
function CandidateMarker({ candidate, tool, viewport }: CandidateMarkerProps): ReactElement | null {
  if (candidate === undefined || !isCreativeAuthoringTool(tool)) {
    return null
  }
  return <CandidateDot screen={worldToScreen(candidate, viewport)} />
}

// The live-region text. A keyboard authoring step ("Wall vertex dropped") wins
// while authoring, so the user hears the geometry they just dropped rather than a
// snap. A refused placement comes next, since a placement that put nothing down is
// the thing the user most needs told. Otherwise an engaged angle lock reads as its
// bearing ("Locked to 90 degrees"), then the active snap, then the current selection.
function liveAnnouncement(
  props: PlanOverlayProps,
  selected: readonly OverlayEntity[],
  standingSentence: string,
): string {
  const { authoringAnnouncement, snap, preview } = props
  if (authoringAnnouncement !== undefined && authoringAnnouncement !== '') {
    return authoringAnnouncement
  }
  if (standingSentence !== '') {
    return standingSentence
  }
  if (snap?.kind === 'angle' && preview) {
    return angleLockAnnouncement(segmentReadout(preview).bearingDeg)
  }
  if (snap) {
    return snapAnnouncement(snap)
  }
  return selectionAnnouncement(selected)
}

interface ReadoutPillProps {
  screen: ScreenPoint
  text: string
}

// The near-cursor readout pill, anchored at a screen point. Shared by the in-progress
// wall draw (its length and bearing at the snapped segment end) and a live drag (its
// pre-formatted text at the drag's live point); the move drag and wall draw never
// co-occur, so a single pill class serves both.
function ReadoutPill({ screen, text }: ReadoutPillProps): ReactElement {
  return <PositionedPill className="plan-overlay__readout" screen={screen} text={text} />
}

interface OverlayReadoutsProps {
  viewport: Viewport
  preferences: UnitPreferences
  preview: PreviewSegment | undefined
  readout: DragReadout | undefined
}

// The pair of near-cursor readout pills: the in-progress wall draw's length/bearing
// at the snapped segment end, and a live move drag's pre-formatted text at its anchor.
// The two never co-occur, so each renders only when its source is present.
function OverlayReadouts({
  viewport,
  preferences,
  preview,
  readout,
}: OverlayReadoutsProps): ReactElement {
  return (
    <>
      {preview ? (
        <ReadoutPill
          screen={worldToScreen(preview.end, viewport)}
          text={formatReadout(segmentReadout(preview), preferences)}
        />
      ) : null}
      {readout ? (
        <ReadoutPill screen={worldToScreen(readout.anchor, viewport)} text={readout.text} />
      ) : null}
    </>
  )
}

// The brass scale bar in the lower-right of the plan stage: a tick bar whose width
// is a nice round distance at the current zoom, with that distance labeled beneath.
// It re-measures on every viewport change, so the labeled length tracks the zoom.
function ScaleBar({
  viewport,
  preferences,
}: {
  viewport: Viewport
  preferences: UnitPreferences
}): ReactElement {
  const segment = scaleBar(viewport.scale, preferences, SCALE_BAR_TARGET_PX)
  return (
    <div className="plan-overlay__scale-bar" aria-hidden="true">
      <span className="plan-overlay__scale-bar-track" style={{ width: segment.lengthPx }} />
      <span className="plan-overlay__scale-bar-label">{segment.label}</span>
    </div>
  )
}

interface TargetHandleProxiesProps {
  target: HandleTarget
  entity: OverlayEntity
  viewport: Viewport
  onEscape: () => void
}

function TargetHandleProxies({
  target,
  entity,
  viewport,
  onEscape,
}: TargetHandleProxiesProps): ReactElement {
  const moveByKey = useHandleKeys(target)
  return (
    <ElementHandleProxies
      handles={target.handles}
      elementLabel={entity.label}
      viewport={viewport}
      onMove={moveByKey}
      onEscape={onEscape}
    />
  )
}

interface HandleLayerProps {
  overlay: PlanOverlayProps
  entities: readonly OverlayEntity[]
  keyboard: OverlayKeyboard
}

// The buttons of the handles on the plan. They stand next to the listbox in the tab order, and
// Escape on one returns the focus to the proxy of the element.
function HandleLayer({ overlay, entities, keyboard }: HandleLayerProps): ReactElement | null {
  const { handleTarget: target, viewport } = overlay
  const index = entities.findIndex(({ element }) => target && sameElement(element, target.ref))
  const entity = entities[index]
  if (target === undefined || entity === undefined) return null
  return (
    <TargetHandleProxies
      target={target}
      entity={entity}
      viewport={viewport}
      onEscape={() => keyboard.focusProxy(index)}
    />
  )
}

interface StatusLayerProps {
  overlay: PlanOverlayProps
  selected: readonly OverlayEntity[]
}

// The status readouts stacked over the plan: a notice along the top (the refused
// placement, else the wall notice, else a registered tool's notice), the engaged snap
// in the lower left, and the polite live region carrying whichever sentence assistive
// technology should hear. The notice is aria-hidden because the live region already
// speaks it, so a screen reader hears it once. The text sits in one carrier element.
// Its key is the refusal's attempt count, else the tool sentence's attempt count, else
// the wall notice's attempt, so a repeat of the same sentence replaces the element and
// is spoken again; with none of them the key is undefined and a changed sentence
// updates the same node.
function StatusLayer({ overlay, selected }: StatusLayerProps): ReactElement {
  const { placementRefusal, refusalAttempt } = useOpeningTool()
  const { feedback, attempt: feedbackAttempt } = useToolFeedback()
  const toolSpeech = useToolSpeech(selected)
  const refusal = refusalText(overlay.tool, placementRefusal)
  const notice = refusal || overlay.wallNotice?.text || feedback.notice
  const announcementKey = announcementCarrierKey({
    refusalKey: refusal && `refusal-${refusalAttempt}`,
    toolKey: toolSpeech && `tool-${feedbackAttempt}`,
    wallAttempt: overlay.wallNotice?.attempt,
  })
  const snapStatus = snapStatusLabel(overlay.snap)
  return (
    <>
      {notice ? (
        <div className="plan-overlay__refusal" aria-hidden="true">
          {notice}
        </div>
      ) : null}
      {snapStatus ? <output className="plan-overlay__snap-status">{snapStatus}</output> : null}
      <div className="plan-overlay__live" role="status" aria-live="polite" aria-atomic="true">
        <span key={announcementKey}>
          {liveAnnouncement(overlay, selected, refusal || toolSpeech)}
        </span>
      </div>
    </>
  )
}

/**
 * The accessibility overlay layered over the plan Canvas: one keyboard/AT proxy per
 * selectable entity (positioned via worldToScreen), the dimension chips, a focus
 * tooltip, the in-progress draw readout, and a polite live region announcing selection,
 * snap, and angle-lock changes. The container is pointer-events: none so pointer
 * selection stays on the Canvas hit-test; only the focusable proxies receive keyboard
 * events. The accessibility and smart-angle-snap end-to-end specs also validate the
 * glue.
 */
export function PlanOverlay(props: PlanOverlayProps): ReactElement {
  const { viewport, graph, selection, preferences, preview, readout } = props
  const { tool, authoringCandidate } = props
  const entities = useOverlayEntities(props)
  const keyboard = useOverlayKeyboard(entities.length, selection)
  const [focused, setFocused] = useState(false)
  const focusedEntity = entities[keyboard.focusIndex]
  const selected = entities.filter((entity) => entity.selected)

  return (
    <div className="plan-overlay">
      <ProxyListbox
        entities={entities}
        viewport={viewport}
        keyboard={keyboard}
        onFocusChange={setFocused}
      />
      <HandleLayer overlay={props} entities={entities} keyboard={keyboard} />
      <ChipLayer chips={dimensionChips(graph.dimensions, viewport, preferences)} />
      <FocusTooltip entity={focusedEntity} viewport={viewport} visible={focused} />
      <CandidateMarker candidate={authoringCandidate} tool={tool} viewport={viewport} />
      <ToolFeedbackLayer viewport={viewport} />
      <OverlayReadouts
        viewport={viewport}
        preferences={preferences}
        preview={preview}
        readout={readout}
      />
      <div className="plan-overlay__annotations">
        <Compass northBearing={props.northBearing} />
        <ScaleBar viewport={viewport} preferences={preferences} />
      </div>
      <StatusLayer overlay={props} selected={selected} />
    </div>
  )
}
