import { dimensionGeometry } from '../../geometry/dimension'
import type { PlanBounds } from '../../geometry/plan-bounds'
import type { PlanRegion } from '../../geometry/region-difference'
import type { Point } from '../../model/types'
import { roomFloor } from '../../scene/room-label-anchor'
import { boxOnFloor, placeRoomLabel } from '../../scene/room-label-place'
import type { DimensionSceneNode, RoomSceneNode, SceneGraph } from '../../scene/scene-graph'
import type { UnitPreferences } from '../../units'
import { formatAdaptiveLength, formatArea } from '../../units'

/** Font size of every line of text, in world millimeters. */
export const SVG_PLAN_LABEL_FONT_SIZE_MM = 280
/** Vertical advance between the name and area label lines, in world millimeters. */
const LINE_ADVANCE_MM = 320

const ASCENT_EM = 1
const DESCENT_EM = 0.3

const WIDE_CHARACTER = /[MWmw@%\u{2E80}-\u{10FFFF}]/u
const WIDE_CHARACTER_EM = 1
const CAPITAL_OR_NON_ASCII_CHARACTER = /[A-Z\u{80}-\u{10FFFF}]/u
const CAPITAL_OR_NON_ASCII_CHARACTER_EM = 0.8
const OTHER_CHARACTER_EM = 0.65

/** One centered line of text of the plan. */
export interface SvgPlanLabel {
  readonly text: string
  /** The middle of the baseline, in world millimeters. */
  readonly at: Point
}

/** Every line of text the plan draws, in drawing order. */
export function svgPlanLabels(
  graph: SceneGraph,
  preferences: UnitPreferences,
): readonly SvgPlanLabel[] {
  return [
    ...graph.rooms.flatMap((room) => roomLabels(room, preferences)),
    ...graph.dimensions.map((dimension) => dimensionLabel(dimension, preferences)),
  ]
}

/**
 * A room's name above its area, or just the area when unnamed, where the most lines fit on the
 * floor. Every line is written, also when no place holds it.
 */
export function roomLabels(
  room: RoomSceneNode,
  preferences: UnitPreferences,
): readonly SvgPlanLabel[] {
  const area = formatArea(room.area, preferences)
  const texts = room.name === undefined ? [area] : [room.name, area]
  const floor = roomFloor(room)
  const { place } = placeRoomLabel(room, {
    count: texts.length,
    shownAt: (candidate) => leadingLabelsOnFloor(labelLinesAt(texts, candidate), floor),
  })
  return labelLinesAt(texts, place)
}

/** The lines of one label from the top down, the first with its baseline at `place`. */
function labelLinesAt(texts: readonly string[], place: Point): readonly SvgPlanLabel[] {
  return texts.map((text, index) => ({
    text,
    at: { x: place.x, y: place.y - index * LINE_ADVANCE_MM },
  }))
}

/** How many labels lie on the floor before the first one that does not. */
function leadingLabelsOnFloor(
  labels: readonly SvgPlanLabel[],
  floor: readonly PlanRegion[],
): number {
  const firstOff = labels.findIndex((label) => !boxOnFloor(svgPlanLabelBounds(label), floor))
  return firstOff === -1 ? labels.length : firstOff
}

/** A dimension's length at the middle of its offset line. */
export function dimensionLabel(
  dimension: DimensionSceneNode,
  preferences: UnitPreferences,
): SvgPlanLabel {
  const { lineStart, lineEnd } = dimensionGeometry(dimension.start, dimension.end, dimension.offset)
  return {
    text: formatAdaptiveLength(dimension.length, preferences),
    at: { x: (lineStart.x + lineEnd.x) / 2, y: (lineStart.y + lineEnd.y) / 2 },
  }
}

/** The box around a label, sized for a font at least as wide as the common sans-serif and serif ones. */
export function svgPlanLabelBounds({ text, at }: SvgPlanLabel): PlanBounds {
  const widthEm = [...text].reduce((total, character) => total + characterWidthEm(character), 0)
  const halfWidth = (widthEm * SVG_PLAN_LABEL_FONT_SIZE_MM) / 2
  return {
    min: { x: at.x - halfWidth, y: at.y - DESCENT_EM * SVG_PLAN_LABEL_FONT_SIZE_MM },
    max: { x: at.x + halfWidth, y: at.y + ASCENT_EM * SVG_PLAN_LABEL_FONT_SIZE_MM },
  }
}

function characterWidthEm(character: string): number {
  if (WIDE_CHARACTER.test(character)) return WIDE_CHARACTER_EM
  return CAPITAL_OR_NON_ASCII_CHARACTER.test(character)
    ? CAPITAL_OR_NON_ASCII_CHARACTER_EM
    : OTHER_CHARACTER_EM
}
