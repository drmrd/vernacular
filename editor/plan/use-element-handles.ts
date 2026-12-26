import { useCallback, useMemo } from 'react'
import {
  distance,
  sameElement,
  subtract,
  translatePoint,
  type DispatchOutcome,
  type ElementRef,
  type Point,
  type ProjectCommand,
} from '../../core'
import { useSceneGraph, useSelectedElements, type EditorSession } from '../../bridge'
import type { ElementHandle } from '../elements/element-handles'
import { useElementEditors } from '../elements/element-editors-context'
import { DEFAULT_TOOL, type ToolId } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import {
  commandTo,
  nearestLevelPoint,
  parametersOf,
  startMove,
  type HandleMove,
  type HandleTarget,
} from './handle-move'
import { drawnNodes, type PlanSelectables } from './plan-hit-test'
import { useCornerSnap } from './use-outline-corners'
import type { PlanDragHandlers } from './use-plan-drag'
import { useSnapToleranceMm } from './use-snap-tolerance'
import { useTransactionDrag, type DragStep } from './use-transaction-drag'
import type { Viewport } from './viewport'

// Larger than the painted handle, as the grab radius of a wall endpoint is.
const HANDLE_GRAB_PIXELS = 10

const DESCRIPTION = 'Move handle'

export interface ElementHandleDeps {
  session: EditorSession
  tool: ToolId
  viewport: Viewport
  activeFloorId: string | null
  /**
   * What the plan draws of the active floor and the edit layer leaves selectable. Only an element
   * among it has handles.
   */
  drawn: PlanSelectables
}

export interface ElementHandleEditing extends PlanDragHandlers {
  /** The handles to paint, in plan millimeters. */
  readonly points: readonly Point[]
  /** The element whose handles they are. Absent when no handle is on the plan. */
  readonly target: HandleTarget | undefined
}

interface HandleDrag extends HandleMove {
  /** From the press to the handle, so that a press a little way off does not make the handle jump. */
  readonly grabOffset: Point
  /** The commands that the drag holds: those of the last point that changed the element. */
  readonly commands: readonly ProjectCommand[]
  /** The parameters that the element has with those commands, to the length tolerance. */
  readonly sentParameters: string | undefined
}

function isDrawn(drawn: PlanSelectables, ref: ElementRef): boolean {
  const kind = drawn.kinds.kind(ref.kind)
  return (
    kind !== undefined && drawnNodes(drawn, kind).some((node) => sameElement(node.element, ref))
  )
}

/**
 * The one selected element and its handles, under Select, when the plan draws it and its editor
 * gives it handles.
 */
function useHandleTarget({ session, tool, drawn }: ElementHandleDeps): HandleTarget | undefined {
  const [ref, ...others] = useSelectedElements()
  const editors = useElementEditors()
  const graph = useSceneGraph()
  const drawnRef =
    tool === DEFAULT_TOOL && others.length === 0 && ref && isDrawn(drawn, ref) ? ref : undefined
  return useMemo(() => {
    const editing = drawnRef && editors.editor(drawnRef.kind)?.handles
    return (
      editing && {
        ref: drawnRef,
        editing,
        handles: editing.handlesOf(session.getProject(), drawnRef),
      }
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the project is one live object, so its scene graph tells when it changed
  }, [session, graph, editors, drawnRef])
}

function handleNear(
  handles: readonly ElementHandle[],
  point: Point,
  toleranceMm: number,
): ElementHandle | undefined {
  const [nearest] = handles
    .map((handle) => ({ handle, gap: distance(handle.point, point) }))
    .sort((one, other) => one.gap - other.gap)
  return nearest && nearest.gap <= toleranceMm ? nearest.handle : undefined
}

/** The drag that a press starts, or null when the press is on no handle. */
function dragFrom(
  pressed: Point,
  { session, viewport }: ElementHandleDeps,
  target: HandleTarget | undefined,
): HandleDrag | null {
  if (target === undefined) return null
  const handle = handleNear(target.handles, pressed, HANDLE_GRAB_PIXELS / viewport.scale)
  if (handle === undefined) return null
  const move = startMove(session, target, handle)
  return {
    ...move,
    grabOffset: subtract(handle.point, pressed),
    commands: [],
    sentParameters: parametersOf(move.editing.moveHandle(move.gesture, handle.point)),
  }
}

/**
 * The drag with the handle at the point. A point that the rules refuse, or that leaves the element
 * as the drag holds it, keeps the commands that the drag holds.
 */
function dragTo(drag: HandleDrag, point: Point): HandleDrag {
  const command = commandTo(drag, point)
  const parameters = parametersOf(command)
  if (command === undefined || parameters === drag.sentParameters) return { ...drag }
  return { ...drag, commands: [command], sentParameters: parameters }
}

/**
 * The point that a dragged handle snaps to: on a wall face or level with a line of the element
 * itself, whichever is nearer.
 */
function useHandleSnap(activeFloorId: string | null): (drag: HandleDrag, raw: Point) => Point {
  const snap = useCornerSnap(activeFloorId)
  const toleranceMm = useSnapToleranceMm() ?? 0
  return (drag, raw) => {
    const { point, along } = snap(raw)
    const reachMm = along === undefined ? toleranceMm : distance(point, raw)
    return nearestLevelPoint(drag, raw, (level) => distance(level, raw) <= reachMm) ?? point
  }
}

/**
 * The drag of a handle to the snapped point, which says why a point was refused. A later point that
 * is allowed takes the refusal down, and so does Escape or a pointer cancel. The release changes the
 * session, which ends the sentence, so it is put back there and not said a second time.
 */
function useHandleDragSteps(activeFloorId: string | null) {
  const snap = useHandleSnap(activeFloorId)
  const { feedback, show, showOnce } = useToolFeedback()
  const shown = (drag: HandleDrag, { status }: DispatchOutcome): void => {
    const standing = status === 'applied' ? undefined : feedback.notice
    if (drag.refusal !== standing) {
      showOnce(drag.refusal === undefined ? {} : { notice: drag.refusal })
    }
  }
  const cancelled = useCallback(() => {
    if (feedback.notice !== undefined) show({})
  }, [feedback.notice, show])
  const step = (drag: HandleDrag, at: Point): DragStep<HandleDrag> => {
    const next = dragTo(drag, snap(drag, translatePoint(at, drag.grabOffset)))
    return { held: next, commands: next.commands }
  }
  return { step, shown, cancelled }
}

/**
 * The handles of the one selected element, for any kind whose editor defines them. A drag of a
 * handle shows in every view as it moves and is one undo step on release; Escape, a pointer cancel,
 * and a change of the tool or the active floor discard it.
 */
export function useElementHandles(deps: ElementHandleDeps): ElementHandleEditing {
  const { session, tool, viewport, activeFloorId } = deps
  const target = useHandleTarget(deps)
  const { handlers } = useTransactionDrag<HandleDrag>({
    session,
    description: DESCRIPTION,
    viewport,
    scope: { tool, activeFloorId },
    grab: (pressed) => dragFrom(pressed, deps, target),
    ...useHandleDragSteps(activeFloorId),
  })
  const points = useMemo(() => (target?.handles ?? []).map((handle) => handle.point), [target])
  return { ...handlers, points, target }
}
