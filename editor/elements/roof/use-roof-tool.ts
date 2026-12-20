import { useEffect, useRef, type PointerEvent } from 'react'
import {
  addRoofs,
  rectangleRoof,
  resolvePeriod,
  roofPresetFor,
  ROOF_KIND_ID,
  type Point,
  type RoofRectangle,
  type RoofStartingValues,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useSnapRadiusMm } from '../../plan/use-snap-radius'
import { useViewport } from '../../plan/viewport-context'
import { useViewOverlay } from '../../viewport/view-overlay-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import {
  advanceCorners,
  outlineTo,
  type RectangleCorner,
  type RectangleCorners,
} from '../../plan/rectangle-corners'
import { useRectangleToolKeys } from '../../plan/use-rectangle-tool-keys'
import { useCornerSnap, useRectangleCorners } from '../../plan/use-rectangle-corners'
import { isRoofCoveredOnFloor } from './roof-covered-on-floor'
import {
  closesOutline,
  previewOutline,
  roofOnOutline,
  type BuiltRoof,
} from './roof-outline-corners'
import { useRoofToolShape, type RoofToolShape } from './roof-tool-shape-context'
import {
  CORNER_CLEARED_SENTENCE,
  cornerSetSentence,
  COVERED_RECTANGLE_SENTENCE,
  RECTANGLE_REFUSAL_SENTENCE,
  ROOF_PLACED_SENTENCE,
} from './roof-tool-messages'
import { useRoofOutlineKeys } from './use-roof-outline-keys'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

const ROOF_KEYS = {
  sentences: { cleared: CORNER_CLEARED_SENTENCE, cornerSet: cornerSetSentence },
}

/**
 * Roof lines go on when the tool mounts, which is when it is chosen; a later toggle off is kept.
 * Setting rather than toggling keeps the effect idempotent when StrictMode runs it twice.
 */
function useShowRoofLinesOnArming(): void {
  const overlay = useViewOverlay()
  const overlayRef = useRef(overlay)
  overlayRef.current = overlay
  useEffect(() => {
    overlayRef.current.setShowRoofLines(true)
  }, [])
}

/** The corner a pointer event sets, snapped. */
function useCornerAtPointer(
  snap: (raw: Point) => RectangleCorner,
): (event: PlanPointerEvent) => RectangleCorner {
  const { viewport } = useViewport()
  return (event) => snap(eventToWorld(event, viewport))
}

function pointerOutline(
  shape: RoofToolShape,
  corners: RectangleCorners,
  corner: RectangleCorner,
): Point[] | undefined {
  return shape === 'corners'
    ? previewOutline(corners.all(), corner.point)
    : outlineTo(corners, corner)
}

type BuildRoof = (values: RoofStartingValues) => BuiltRoof
type PlaceBuiltRoof = (build: BuildRoof, floorId: string) => void

function roofOnRectangle(rectangle: RoofRectangle, values: RoofStartingValues): BuiltRoof {
  const roof = rectangleRoof(rectangle, values)
  return roof === undefined
    ? { notice: RECTANGLE_REFUSAL_SENTENCE }
    : { roof, coveredNotice: COVERED_RECTANGLE_SENTENCE }
}

/** Places the roof the builder makes from the period's starting values, or shows why it cannot. */
function usePlaceBuiltRoof(corners: RectangleCorners): PlaceBuiltRoof {
  const session = useEditorSession()
  const selection = useSelection()
  return (build, targetFloorId) => {
    const project = session.getProject()
    const built = build(roofPresetFor(resolvePeriod(project, targetFloorId)))
    if ('notice' in built) {
      corners.show({ notice: built.notice })
      return
    }
    const { roof } = built
    if (isRoofCoveredOnFloor(project, targetFloorId, roof)) {
      corners.show({ notice: built.coveredNotice })
      return
    }
    session.dispatch(addRoofs(targetFloorId, [roof]))
    selection.setSelection([{ kind: ROOF_KIND_ID, id: roof.id }])
    corners.drop({ announcement: ROOF_PLACED_SENTENCE, transient: true })
  }
}

/**
 * Sets a corner of the outline for the pointer and the keyboard alike: adds it and returns true, or
 * closes the outline and returns false when it lies within the caller's distance of the first or
 * last corner. Adding a corner clears the selection, so Backspace removes corners and never the
 * roof the tool just placed and selected.
 */
function useSetOutlineCorner(
  corners: RectangleCorners,
  placeBuiltRoof: PlaceBuiltRoof,
): (corner: RectangleCorner, floorId: string, closeDistanceMm: number) => boolean {
  const selection = useSelection()
  return (corner, targetFloorId, closeDistanceMm) => {
    if (!closesOutline(corners.all(), corner.point, closeDistanceMm)) {
      corners.add(corner)
      selection.clear()
      return true
    }
    const points = corners.all().map(({ point }) => point)
    placeBuiltRoof((values) => roofOnOutline(points, values), targetFloorId)
    return false
  }
}

/**
 * In Rectangle, two primary presses, or two Enters at the keyboard candidate, draw a hip roof on
 * their rectangle. In Corners, presses and Enters set the outline's corners, and one on the first or
 * last corner closes the outline into a hip roof.
 */
export function useRoofTool(): ToolPointerHandlers {
  const floorId = useActiveFloorId()
  const { feedback, moveOutline } = useToolFeedback()
  const snapCorner = useCornerSnap(floorId)
  const { shape } = useRoofToolShape()
  const corners = useRectangleCorners(floorId, shape)
  const placeBuiltRoof = usePlaceBuiltRoof(corners)
  const setOutlineCorner = useSetOutlineCorner(corners, placeBuiltRoof)
  const snapRadiusMm = useSnapRadiusMm()
  useShowRoofLinesOnArming()
  const cornerAt = useCornerAtPointer(snapCorner)

  function placeRoof(rectangle: RoofRectangle, targetFloorId: string): void {
    placeBuiltRoof((values) => roofOnRectangle(rectangle, values), targetFloorId)
  }

  const keys = { floorId, snap: snapCorner }
  useRectangleToolKeys(corners, {
    ...ROOF_KEYS,
    ...keys,
    armed: shape === 'rectangle',
    place: placeRoof,
  })
  useRoofOutlineKeys(corners, { ...keys, armed: shape === 'corners', setCorner: setOutlineCorner })

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || floorId === null) return
    if (shape !== 'corners') pressRectangleCorner(cornerAt(event), floorId)
    else if (setOutlineCorner(cornerAt(event), floorId, snapRadiusMm)) corners.show({})
  }

  function pressRectangleCorner(corner: RectangleCorner, targetFloorId: string): void {
    const rectangle = advanceCorners(corners, corner)
    if (rectangle === undefined) corners.show({})
    else placeRoof(rectangle, targetFloorId)
  }

  function onPointerMove(event: PlanPointerEvent): void {
    // Two pointer moves before a re-render can both clear; the second empty show speaks nothing.
    if (feedback.transient) corners.show({})
    const outline = pointerOutline(shape, corners, cornerAt(event))
    if (outline !== undefined) moveOutline(outline)
  }

  return { onPointerDown, onPointerMove }
}
