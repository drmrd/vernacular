import { useCallback, useEffect } from 'react'
import {
  translatableElements,
  type Point,
  type ProjectCommand,
  type SceneGraph,
  type UnitPreferences,
} from '../../core'
import { useSelection, type EditorSession } from '../../bridge'
import { useElementEditors } from '../elements/element-editors-context'
import type { ToolId } from '../tools/active-tool-context'
import type { DragReadout } from './drag-readout'
import { createDragTransaction, type DragTransaction } from './drag-transaction'
import type { PreviewSegment } from './draw-plan'
import { useElementKinds } from './element-kinds-context'
import {
  beginMoveDrag,
  endMoveDrag,
  moveDragReadout,
  moveDragReadoutPoint,
  type MoveDragCommit,
  type MoveDragState,
} from './move-drag'
import { moveSnapPoint, selectionGrabGhost } from './selection-move-rules'
import { useOptionalSnapPreferences } from './snap-preferences-context'
import { usePlanDrag, type PlanDragHandlers } from './use-plan-drag'
import type { Viewport } from './viewport'

interface SelectionMoveDeps {
  session: EditorSession
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
  tool: ToolId
  viewport: Viewport
  /** Nodes that are not drawn and so cannot be hit. */
  hiddenNodeIds: ReadonlySet<string>
  preferences: UnitPreferences
}

export interface SelectionMove extends PlanDragHandlers {
  // The outline of the selection where the press took it, until the pointer moves it, or empty
  // when no drag is active. A moved selection shows in the session's document instead.
  ghost: readonly PreviewSegment[]
  // The displacement readout pill anchored at the pointer during a move-drag, or
  // undefined when no drag is active.
  readout: DragReadout | undefined
}

interface SelectionDrag {
  state: MoveDragState
  /** Holds the move in the session from the first step until the release. */
  transaction: DragTransaction
  ghost: readonly PreviewSegment[]
  readout: DragReadout | undefined
}

const NO_GHOST: readonly PreviewSegment[] = []

const ESCAPE_KEY = 'Escape'

/**
 * The snap resolver the move-drag anchors on: it snaps a proposed world point to the
 * nearest target, with the dragged selection filtered out so the move never snaps to
 * its own pre-move position. No origin is passed, which leaves the directional snaps
 * (angle, perpendicular, parallel) off, since a translation has no draw-origin.
 */
function useMoveSnapResolver(deps: SelectionMoveDeps): (point: Point) => Point {
  const snapPreferences = useOptionalSnapPreferences()
  return useCallback(
    (point: Point): Point =>
      moveSnapPoint(
        {
          walls: deps.graph.walls,
          selectedIds: deps.selectedIds,
          viewport: deps.viewport,
          preferences: snapPreferences,
        },
        point,
      ),
    [deps.graph, deps.selectedIds, deps.viewport, snapPreferences],
  )
}

/** What a press on the selection takes: a ghost of it in place, or null off the selection. */
function useGrabSelection(deps: SelectionMoveDeps): (press: Point) => SelectionDrag | null {
  const { session, graph, hiddenNodeIds, selectedIds, tool, preferences } = deps
  const kinds = useElementKinds()
  const editors = useElementEditors()
  return (press) => {
    if (tool !== 'select') {
      return null
    }
    const scene = { graph, kinds, editors, hiddenNodeIds }
    const ghost = selectionGrabGhost(scene, selectedIds, press)
    if (ghost === null) {
      return null
    }
    const state = beginMoveDrag(press, ghost)
    const transaction = createDragTransaction(session, 'Move')
    return { state, transaction, ghost, readout: moveDragReadout(state, press, preferences) }
  }
}

/** Escape ends a move and gives back the selection as it was at the press. */
function useCancelMoveOnEscape(held: SelectionDrag | null, letGo: () => void): void {
  useEffect(() => {
    if (held === null) return undefined
    const listener = (event: KeyboardEvent): void => {
      if (event.key !== ESCAPE_KEY) return
      held.transaction.cancel()
      letGo()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [held, letGo])
}

/** The commands that move the selection with the pointer at this point: none when nothing moves. */
function moveCommands(
  state: MoveDragState,
  at: Point,
  commit: MoveDragCommit,
): readonly ProjectCommand[] {
  const { command } = endMoveDrag(state, at, commit)
  return command ? [command] : []
}

/**
 * The select-tool move-drag: a press on a selected entity begins a rigid drag of the whole
 * selection, a move shows a `translateElements` of the elements that can move in the session, and
 * the release commits it as one undo step. It sits beneath the endpoint and opening drags and above
 * the marquee. Inert under any tool but `select`.
 */
export function useSelectionMove(deps: SelectionMoveDeps): SelectionMove {
  const { viewport, preferences } = deps
  const snap = useMoveSnapResolver(deps)
  const kinds = useElementKinds()
  const selection = useSelection()
  const movedTo = (state: MoveDragState, at: Point): readonly ProjectCommand[] => {
    const elements = translatableElements(kinds, selection.getSelectedElements())
    return moveCommands(state, at, { elements, snap })
  }
  const { held, letGo, handlers } = usePlanDrag<SelectionDrag>({
    viewport,
    grab: useGrabSelection(deps),
    // The readout measures from the grab origin to the snapped point, so the chip shows
    // the snapped displacement the move uses, not the raw cursor distance.
    move: ({ state, transaction }, at) => {
      transaction.update(movedTo(state, at))
      return {
        state,
        transaction,
        ghost: NO_GHOST,
        readout: moveDragReadout(state, moveDragReadoutPoint(state, at, snap), preferences),
      }
    },
    drop: ({ state, transaction }, at) => {
      transaction.update(movedTo(state, at))
      transaction.commit()
    },
    cancel: ({ transaction }) => transaction.cancel(),
  })
  useCancelMoveOnEscape(held, letGo)
  return { ghost: held?.ghost ?? NO_GHOST, readout: held?.readout, ...handlers }
}
