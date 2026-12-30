import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import { PLAN_HEIGHT, PLAN_WIDTH, type PlanScene } from './plan-scene'
import { DEFAULT_PLAN_SCALE } from './viewport'

/** A scene with no entities, used to check the option assembly in isolation. */
export function emptyScene(): PlanScene {
  const viewport = { scale: DEFAULT_PLAN_SCALE }
  return {
    walls: [],
    rooms: [],
    selectedIds: new Set<string>(),
    selectedNodeIds: new Set<string>(),
    hoveredId: undefined,
    hoveredNodeIds: new Set<string>(),
    preview: undefined,
    snap: null,
    marquee: undefined,
    endpointHandles: null,
    openingResizeHandles: null,
    viewport,
    size: { width: PLAN_WIDTH, height: PLAN_HEIGHT },
    preferences: DEFAULT_METRIC_PREFERENCES,
    underlays: [],
    openings: [],
    furniture: [],
    dimensions: [],
    stairs: [],
    calibration: undefined,
    ghost: [],
    surfacePaint: {
      treatmentForFace: () => undefined,
      activeSurface: null,
    },
    roomFillColors: new Map<string, string>(),
    elementPrimitives: [],
  }
}
