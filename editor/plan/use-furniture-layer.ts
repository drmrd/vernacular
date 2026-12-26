import { useCallback, useState, type PointerEvent } from 'react'
import {
  createFurnitureInstance,
  type FurnitureInstance,
  type LibraryItem,
  type Point,
} from '../../core'
import type { EditorSession, SelectionStore } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import type { DrawableFurniture } from './draw-furniture'
import { toDrawableFurniture } from './drawable-furniture'
import { armedUnderTool, useFurniturePlacement } from './furniture-placement-context'
import { useFurnitureEditing } from './use-furniture-editing'
import type { PlanDragHandlers } from './use-plan-drag'
import type { PlanSelection } from './use-plan-selection'
import { useFurnitureKeyboard } from './use-furniture-keyboard'
import { usePlaceFurniture } from './use-furniture-placement'
import { furnitureGhostAt } from './place-furniture'
import type { ClickTargetAt } from './plan-click-target'
import { singleSelectedFurniture } from './selected-furniture'
import { eventToWorld } from './plan-pointer'
import { type Viewport } from './viewport'

// A stable id for the transient placement ghost; it never enters the project.
const FURNITURE_GHOST_ID = '__furniture-ghost__'

export interface FurnitureLayerDeps {
  session: EditorSession
  tool: ToolId
  viewport: Viewport
  activeFloorId: string | null
  furniture: readonly FurnitureInstance[]
  /** The pieces on the active edit layer, which the piece to edit is one of. */
  selectable: readonly FurnitureInstance[]
  /** The element that a click at a point selects. */
  clickTargetAt: ClickTargetAt
  /** Acts on a press that is released before it becomes a drag. */
  clickAt: PlanSelection['clickAt']
  selectedIds: ReadonlySet<string>
  selection: SelectionStore
}

export interface FurniturePlacementHandlers {
  onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
}

export interface FurnitureLayer {
  // The placed furniture drawables plus the live placement ghost, when armed.
  drawables: readonly DrawableFurniture[]
  placement: FurniturePlacementHandlers
  // The footprint-drag move of the single selected furniture under the select tool.
  editing: PlanDragHandlers
}

interface GhostInputs {
  armed: LibraryItem | null
  rotation: number
  cursor: Point | null
  tool: ToolId
}

/** Build the transient ghost drawable that tracks the cursor while an item is armed, or null when it should not paint. */
function ghostDrawable({ armed, rotation, cursor, tool }: GhostInputs): DrawableFurniture | null {
  const armedItem = armedUnderTool(tool, armed)
  if (armedItem === null || cursor === null) {
    return null
  }
  const ghost = furnitureGhostAt(cursor, rotation, armedItem.footprint)
  const instance = createFurnitureInstance({
    id: FURNITURE_GHOST_ID,
    assetRef: armedItem.reference,
    position: ghost.position,
    rotation: ghost.rotation,
    footprint: ghost.footprint,
    height: armedItem.height,
    ...(armedItem.name !== '' ? { name: armedItem.name } : {}),
  })
  return { instance, selected: false }
}

/**
 * Bundles the furniture concerns the plan controller threads in: the drawables
 * for the placed pieces and the live placement ghost, plus the place-furniture
 * pointer handlers. The armed item and ghost rotation come from the shared
 * furniture-placement context; the cursor point is tracked locally so the ghost
 * follows the pointer. Glue like the layer it parallels.
 */
export function useFurnitureLayer(deps: FurnitureLayerDeps): FurnitureLayer {
  const { session, tool, viewport, activeFloorId, furniture, selectedIds, selection } = deps
  const { armed, rotation, rotateArmed } = useFurniturePlacement()
  const [cursor, setCursor] = useState<Point | null>(null)
  const placement = usePlaceFurniture({
    session,
    tool,
    viewport,
    activeFloorId,
    armed,
    rotation,
    selection,
  })
  useFurnitureKeyboard({ armed: armedUnderTool(tool, armed) !== null, rotateArmed })
  const selectedFurniture = singleSelectedFurniture(tool, selectedIds, deps.selectable)
  const editing = useFurnitureEditing({ ...deps, selectedFurniture })
  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLCanvasElement>) => {
      if (armedUnderTool(tool, armed) === null) {
        return
      }
      setCursor(eventToWorld(event, viewport))
    },
    [tool, armed, viewport],
  )
  const placed = toDrawableFurniture(furniture, selectedIds)
  const ghost = ghostDrawable({ armed, rotation, cursor, tool })
  const drawables = ghost === null ? placed : [...placed, ghost]
  return {
    drawables,
    placement: { onPointerDown: placement.onPointerDown, onPointerMove },
    editing,
  }
}
