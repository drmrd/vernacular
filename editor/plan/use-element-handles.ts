import { useEffect, useMemo, useRef, type PointerEvent, type RefObject } from 'react'
import { distance, type Command, type ElementRef, type Point, type SceneGraph } from '../../core'
import { useSceneGraph, useSelectedElements, type EditorSession } from '../../bridge'
import type { ElementHandle, ElementHandles, HandleGesture } from '../elements/element-handles'
import { useElementEditors } from '../elements/element-editors-context'
import { DEFAULT_TOOL, type ToolId } from '../tools/active-tool-context'
import { eventToWorld, PRIMARY_BUTTON } from './plan-pointer'
import { useCornerSnap } from './use-rectangle-corners'
import type { Viewport } from './viewport'

// Larger than the painted handle, as the grab radius of a wall endpoint is.
const HANDLE_GRAB_PIXELS = 10

const ESCAPE_KEY = 'Escape'

export interface ElementHandleDeps {
  session: EditorSession
  tool: ToolId
  viewport: Viewport
  activeFloorId: string | null
}

export interface ElementHandleEditing {
  /** True when the press took a handle, so nothing else may act on it. */
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => boolean
  /** True while a handle is dragged. */
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => boolean
  onPointerUp: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerCancel: () => void
  /** The handles to paint, in plan millimeters. */
  readonly points: readonly Point[]
}

interface HandleTarget {
  readonly ref: ElementRef
  readonly editing: ElementHandles
  readonly handles: readonly ElementHandle[]
}

interface HandleDrag {
  readonly editing: ElementHandles
  readonly gesture: HandleGesture
  /** The scene graph as the drag last left it. Absent until the drag changes the project. */
  leftGraph?: SceneGraph
}

/** The one selected element and its handles, under Select, when its editor gives it handles. */
function useHandleTarget({ session, tool }: ElementHandleDeps): HandleTarget | undefined {
  const [ref, ...others] = useSelectedElements()
  const editors = useElementEditors()
  const graph = useSceneGraph()
  const isWholeSelection = tool === DEFAULT_TOOL && others.length === 0
  return useMemo(() => {
    const editing = isWholeSelection && ref ? editors.editor(ref.kind)?.handles : undefined
    return ref && editing && { ref, editing, handles: editing.handlesOf(session.getProject(), ref) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the project is one live object, so its scene graph tells when it changed
  }, [session, graph, editors, ref, isWholeSelection])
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

/** Whether the newest undo step is the one this drag made. */
function ownsNewestStep(session: EditorSession, drag: HandleDrag): boolean {
  return drag.leftGraph === session.getSceneGraph()
}

/** The command as a new undo step, whatever came before it. */
function asNewStep({ type, params, description }: Command): Command {
  return { type, params, description }
}

function sendMove(session: EditorSession, drag: HandleDrag, point: Point): void {
  const command = drag.editing.moveHandle(drag.gesture, point)
  if (command === undefined) return
  session.dispatch(ownsNewestStep(session, drag) ? command : asNewStep(command))
  drag.leftGraph = session.getSceneGraph()
}

/**
 * Escape ends a drag and gives back the element as it was at the press. The listener runs in the
 * capture phase and stops the key there, so the same press does not clear the selection too.
 */
function useCancelOnEscape(dragRef: RefObject<HandleDrag | null>, cancel: () => void): void {
  const cancelRef = useRef(cancel)
  cancelRef.current = cancel
  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      if (event.key !== ESCAPE_KEY || dragRef.current === null) return
      event.stopImmediatePropagation()
      cancelRef.current()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [dragRef])
}

/**
 * The handles of the one selected element, for any kind whose editor defines them. Each move of a
 * drag sends the editor's command, so the 3D view follows, and the whole drag is one undo step.
 * Escape and a pointer cancel take that step back.
 */
export function useElementHandles(deps: ElementHandleDeps): ElementHandleEditing {
  const { session, viewport, activeFloorId } = deps
  const target = useHandleTarget(deps)
  const snap = useCornerSnap(activeFloorId)
  const dragRef = useRef<HandleDrag | null>(null)

  function cancel(): void {
    if (dragRef.current && ownsNewestStep(session, dragRef.current)) session.undo()
    dragRef.current = null
  }
  useCancelOnEscape(dragRef, cancel)

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): boolean {
    if (target === undefined || event.button !== PRIMARY_BUTTON) return false
    const pressed = eventToWorld(event, viewport)
    const handle = handleNear(target.handles, pressed, HANDLE_GRAB_PIXELS / viewport.scale)
    if (handle === undefined) return false
    event.currentTarget.setPointerCapture(event.pointerId)
    // The session's project is one live object, so the gesture keeps a copy.
    const project = structuredClone(session.getProject())
    dragRef.current = {
      editing: target.editing,
      gesture: { project, ref: target.ref, handleId: handle.id },
    }
    return true
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>): boolean {
    if (dragRef.current === null) return false
    sendMove(session, dragRef.current, snap(eventToWorld(event, viewport)).point)
    return true
  }

  function onPointerUp(event: PointerEvent<HTMLCanvasElement>): void {
    if (dragRef.current === null) return
    event.currentTarget.releasePointerCapture(event.pointerId)
    dragRef.current = null
  }

  const points = useMemo(() => (target?.handles ?? []).map((handle) => handle.point), [target])
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel, points }
}
