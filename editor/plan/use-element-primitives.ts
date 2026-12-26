import { useMemo } from 'react'
import {
  elementPlanPrimitives,
  withFinishTints,
  type ElementKindRegistry,
  type PlacedPlanPrimitive,
} from '../../core'
import { useActiveFloorId, useProjectPaint, useSceneGraph } from '../../bridge'

const NO_PRIMITIVES: readonly PlacedPlanPrimitive[] = []

/**
 * What the element kinds draw on the active floor. The kinds read the whole scene graph, not the
 * graph of the active floor, so a roof over the floor below can give its lines to the floor above.
 */
export function useElementPrimitives(kinds: ElementKindRegistry): readonly PlacedPlanPrimitive[] {
  const graph = useSceneGraph()
  const floorId = useActiveFloorId()
  const paint = useProjectPaint()
  const primitives = useMemo(
    () => (floorId === null ? NO_PRIMITIVES : elementPlanPrimitives(graph, kinds, { floorId })),
    [graph, kinds, floorId],
  )
  return useMemo(() => withFinishTints(primitives, paint), [primitives, paint])
}
