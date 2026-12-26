import { useState, type PointerEvent } from 'react'
import { elementKey, type SceneGraph } from '../../core'
import type { ToolId } from '../tools/active-tool-context'
import { catchDistanceMm } from './catch-distance'
import { useElementKinds } from './element-kinds-context'
import { hoverTarget } from './hover-target'
import { eventToWorld } from './plan-pointer'
import { type Viewport } from './viewport'

interface PlanHoverDeps {
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
  tool: ToolId
  viewport: Viewport
  /** Nodes that are not drawn and so cannot be hit. */
  hiddenNodeIds: ReadonlySet<string>
}

export interface PlanHover {
  hoveredId: string | undefined
  onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => void
  onPointerLeave: () => void
}

/**
 * Tracks the Select-mode hover highlight from live pointer movement: at rest over
 * the select tool it resolves the element a click would pick (`hoverTarget`) and
 * feeds the renderer's `hoveredId`. Any button down means a drag is in progress, so
 * the hover self-gates off until the button releases and the pointer moves again.
 */
export function usePlanHover(deps: PlanHoverDeps): PlanHover {
  const kinds = useElementKinds()
  const [hoveredId, setHoveredId] = useState<string | undefined>(undefined)
  return {
    hoveredId,
    onPointerMove: (event) => {
      if (deps.tool !== 'select' || event.buttons !== 0) {
        setHoveredId(undefined)
        return
      }
      const world = eventToWorld(event, deps.viewport)
      // hoverTarget returns an element or null; its key is the id the renderer highlights.
      const hover = hoverTarget(
        { graph: deps.graph, kinds, hiddenNodeIds: deps.hiddenNodeIds },
        { world, catchMm: catchDistanceMm(deps.viewport) },
        deps.selectedIds,
      )
      setHoveredId(hover === null ? undefined : elementKey(hover))
    },
    onPointerLeave: () => setHoveredId(undefined),
  }
}
