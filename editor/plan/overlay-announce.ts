import { SNAP_KIND_LABELS } from '../commands/snap-commands'
import type { ToolId } from '../tools/active-tool-context'
import type { ToolFeedback } from '../tools/tool-feedback-context'
import type { OverlayEntity } from './overlay-entities'
import { rejectionMessage, type CommitOutcome } from './rejection-message'
import type { SnapResult } from './snap'

// The readouts name a snap through the same label map the snapping panel and the
// snap commands read, so the plan never calls a source by an id the panel does not
// use ("trace" against the panel's "Underlay corners").
function snapLabel(snap: SnapResult): string {
  return SNAP_KIND_LABELS[snap.kind]
}

// Sentence case for the visible pill, matching how the snapping panel presents the
// same label beside its checkbox.
function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Screen-reader text describing the current selection state. */
export function selectionAnnouncement(selected: readonly OverlayEntity[]): string {
  if (selected.length === 0) {
    return 'Selection cleared'
  }
  const [only] = selected
  if (selected.length === 1 && only !== undefined) {
    return `Selected ${only.label}`
  }
  return `${selected.length} items selected`
}

/** Screen-reader text describing the active snap, or empty when none is active. */
export function snapAnnouncement(snap: SnapResult | null): string {
  if (snap === null) {
    return ''
  }
  return `Snapped to ${snapLabel(snap)}`
}

/** The sentence of the rule by which the project itself refused a placement. */
export type RuleSentence = string & { readonly saidBy: 'rule' }

/** Why a placement put nothing on the plan: a cause that the tool found, or the project's rule. */
export type PlacementRefusal =
  | 'no-host-wall'
  | 'opening-overlap'
  | 'bay-overlap'
  | 'no-floor-above'
  | RuleSentence

/** The sentence of the rule that refused a dispatched placement, or null when none did. */
export function ruleRefusal(outcome: CommitOutcome): RuleSentence | null {
  return rejectionMessage(outcome) as RuleSentence | null
}

/**
 * Plain text for a refused placement, naming the cause rather than the rule, so
 * the ways an opening can be refused do not read alike and the stair refusal
 * names the floor that would fix it. Shown on the canvas and announced.
 */
export function placementRefusalMessage(refusal: PlacementRefusal): string {
  switch (refusal) {
    case 'no-host-wall':
      return 'No wall here to host the opening'
    case 'opening-overlap':
      return 'That would overlap an opening already in this wall'
    case 'bay-overlap':
      return 'That would overlap a bay window in this wall'
    case 'no-floor-above':
      return 'Add a floor above to place stairs'
    default:
      return refusal
  }
}

// The tool a refusal can only have come from: the stair tool raises the missing
// floor above, and the other causes come from the opening tool.
function refusingTool(refusal: PlacementRefusal): ToolId {
  return refusal === 'no-floor-above' ? 'place-stair' : 'place-opening'
}

/**
 * Why the last placement put nothing on the plan, while the tool that raised
 * it is still in hand. Empty when nothing has been refused, or when the refusal
 * belongs to another tool: a stair refusal has nothing to say under the opening
 * tool.
 */
export function refusalText(tool: ToolId, refusal: PlacementRefusal | null): string {
  return refusal !== null && refusingTool(refusal) === tool ? placementRefusalMessage(refusal) : ''
}

/** Screen-reader text naming the angle the drawn wall is locked to. */
export function angleLockAnnouncement(bearingDeg: number): string {
  return `Locked to ${Math.round(bearingDeg)} degrees`
}

/** Visible status text naming the engaged snap kind, or empty when none is active. */
export function snapStatusLabel(snap: SnapResult | null): string {
  if (snap === null) {
    return ''
  }
  return `Snap: ${sentenceCase(snapLabel(snap))}`
}

/** What a registered tool asked the live region to say: its notice, else its announcement. */
export function toolFeedbackSpeech(feedback: ToolFeedback): string {
  return feedback.notice ?? feedback.announcement ?? ''
}

/**
 * The key of the live region's carrier element. A standing refusal or tool sentence carries its
 * attempt count, so a repeat replaces the element and is spoken again; the wall notice has its own.
 */
export function announcementCarrierKey(
  keys: Readonly<{
    refusalKey: string
    toolKey: string
    wallAttempt: number | undefined
  }>,
): string | number | undefined {
  return keys.refusalKey || keys.toolKey || keys.wallAttempt
}
