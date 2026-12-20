import type { Point } from '../../core'
import type { DrawPlanOptions } from './draw-plan'
import { DEFAULT_SNAP_GRID_MM, type SnapContext, type SnapKind } from './snap'
import { TOGGLABLE_SNAP_KINDS, type SnapPreferences } from './snap-preferences'
import { snapRadiusMm } from './snap-radius'
import type { Viewport } from './viewport'

export interface SnappingInputs {
  walls: DrawPlanOptions['walls']
  viewport: Viewport
  // The in-progress segment start while drawing; enables perpendicular and
  // parallel snapping and is absent when the tool is idle.
  origin: Point | undefined
  // Underlay footprint corners the cursor can snap to when trace mode is on;
  // absent or empty when trace mode is off.
  tracePoints?: readonly Point[]
  // The open run's corners the cursor can snap back onto to close the loop;
  // absent or empty when not drawing.
  openVertices?: readonly Point[]
  // When set, the held free-angle modifier suppresses the default angle lock so
  // the cursor draws a free angle.
  freeAngle?: boolean
}

/** The kinds the preferences have turned off, as the set the snap chain skips. */
function disabledKindsFor(preferences: SnapPreferences): ReadonlySet<SnapKind> {
  return new Set<SnapKind>(TOGGLABLE_SNAP_KINDS.filter((kind) => !preferences.kinds[kind]))
}

/**
 * Build the snap context from the live inputs and the user's snap preferences. The
 * preference radius (in screen pixels) maps to a varying world tolerance across zoom,
 * the master flag gates snapping entirely, and a toggled-off kind is skipped.
 */
export function buildSnapContext(
  { walls, viewport, origin, tracePoints, openVertices, freeAngle }: SnappingInputs,
  preferences: SnapPreferences,
): SnapContext {
  return {
    walls,
    gridSpacingMm: DEFAULT_SNAP_GRID_MM,
    toleranceMm: snapRadiusMm(preferences, viewport),
    enabled: preferences.enabled,
    disabledKinds: disabledKindsFor(preferences),
    ...(origin ? { origin } : {}),
    ...(tracePoints && tracePoints.length > 0 ? { tracePoints } : {}),
    ...(openVertices && openVertices.length > 0 ? { openVertices } : {}),
    ...(freeAngle ? { freeAngle } : {}),
  }
}
