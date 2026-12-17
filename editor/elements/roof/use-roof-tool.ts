import { useCallback, useEffect, useMemo, useRef, type PointerEvent } from 'react'
import {
  addRoofs,
  rectangleRoof,
  resolvePeriod,
  roofPresetFor,
  roofRectangleCorners,
  ROOF_KIND_ID,
  snapToOutlines,
  type Point,
  type RoofRectangle,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSceneGraph, useSelection } from '../../../bridge'
import { claimKeystroke, ownsKeystroke, useArmedToolKeydown } from '../../plan/keyboard-guard'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useOptionalSnapPreferences } from '../../plan/snap-preferences-context'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { RECTANGLE_REFUSAL_SENTENCE } from './roof-tool-messages'

const ESCAPE_KEY = 'Escape'

type PlanPointerEvent = PointerEvent<HTMLCanvasElement>

/** A corner of the rectangle, with the direction of the wall face it snapped to, if any. */
interface RoofCorner {
  readonly point: Point
  readonly along?: Point
}

/** The rectangle follows the face the first corner snapped to, else the second's, else the axes. */
function roofRectangle(first: RoofCorner, second: RoofCorner): RoofRectangle {
  const along = first.along ?? second.along
  return { first: first.point, second: second.point, ...(along ? { along } : {}) }
}

/** The outer faces of the walls of the floor's rooms: the lines a corner snaps to. */
function useOuterOutlines(floorId: string | null): readonly (readonly Point[])[] {
  const graph = useSceneGraph()
  return useMemo(
    () =>
      graph.rooms
        .filter((room) => room.floorId === floorId)
        .map((room) => room.outerPolygon ?? room.polygon),
    [graph, floorId],
  )
}

/** The corner under the pointer, snapped to a wall face within the snap radius when snapping is on. */
function usePointerCorner(floorId: string | null): (event: PlanPointerEvent) => RoofCorner {
  const outlines = useOuterOutlines(floorId)
  const { viewport } = useViewport()
  const preferences = useOptionalSnapPreferences()
  return (event) => {
    const raw = eventToWorld(event, viewport)
    if (!preferences.enabled) return { point: raw }
    return snapToOutlines(raw, outlines, preferences.pixelRadius / viewport.scale) ?? { point: raw }
  }
}

/** The first corner of the rectangle being drawn, with the one way to forget it. */
interface FirstCorner {
  current(): RoofCorner | undefined
  set(corner: RoofCorner): void
  /** Forgets the corner and clears the feedback outline drawn from it. */
  drop(): void
}

/**
 * The first corner, which a change of floor drops along with its outline. The feedback's `clear`
 * is stable, so the effect runs at mount, where it clears the provider's feedback state before
 * any corner exists, and again on each change of floor.
 */
function useFirstCorner(floorId: string | null): FirstCorner {
  const cornerRef = useRef<RoofCorner | undefined>(undefined)
  const { clear } = useToolFeedback()
  const drop = useCallback(() => {
    cornerRef.current = undefined
    clear()
  }, [clear])
  useEffect(drop, [floorId, drop])
  useArmedToolKeydown(true, (event) => {
    if (ownsKeystroke(event.target, event.key) || event.key !== ESCAPE_KEY) return
    if (cornerRef.current === undefined) return
    drop()
    claimKeystroke(event)
  })
  return {
    current: () => cornerRef.current,
    set: (corner) => {
      cornerRef.current = corner
    },
    drop,
  }
}

/** Two primary presses draw a hip roof of the floor's period on the rectangle they span. */
export function useRoofTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { show, moveOutline } = useToolFeedback()
  const cornerAt = usePointerCorner(floorId)
  const firstCorner = useFirstCorner(floorId)

  function placeRoof(rectangle: RoofRectangle, targetFloorId: string): void {
    const { pitch, overhang } = roofPresetFor(resolvePeriod(session.getProject(), targetFloorId))
    const roof = rectangleRoof(rectangle, { pitch, overhang })
    if (roof === undefined) {
      show({ notice: RECTANGLE_REFUSAL_SENTENCE })
      return
    }
    session.dispatch(addRoofs(targetFloorId, [roof]))
    selection.setSelection([{ kind: ROOF_KIND_ID, id: roof.id }])
    firstCorner.drop()
  }

  function onPointerDown(event: PlanPointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || floorId === null) return
    const first = firstCorner.current()
    if (first === undefined) {
      firstCorner.set(cornerAt(event))
      return
    }
    placeRoof(roofRectangle(first, cornerAt(event)), floorId)
  }

  function onPointerMove(event: PlanPointerEvent): void {
    const first = firstCorner.current()
    if (first === undefined) return
    moveOutline(roofRectangleCorners(roofRectangle(first, cornerAt(event))))
  }

  return { onPointerDown, onPointerMove }
}
