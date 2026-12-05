import { useMemo } from 'react'

import { frontDirection, type PlanDirection } from '../../core'

import { useSceneGraph } from './use-scene-graph'

/**
 * The direction the building's front faces, from the whole project graph rather than the
 * active floor, so the front does not change with the floor shown. The lighting reads this
 * front, and the camera rig (`scene-camera-rig.tsx`) reads the same function for the entry view.
 * Memoized on the graph, so the result is stable between renders.
 */
export function useFrontDirection(): PlanDirection {
  const graph = useSceneGraph()
  return useMemo(() => frontDirection(graph), [graph])
}
