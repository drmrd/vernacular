import { useMemo } from 'react'
import { useCatalogNames } from '../../bridge'
import { elementLabels, type SceneGraph } from '../../core'
import { useElementKinds } from '../plan/element-kinds-context'

/** The label of every element of the building graph, by element key. Memoized. */
export function useElementLabels(buildingGraph: SceneGraph): ReadonlyMap<string, string> {
  const kinds = useElementKinds()
  const assetNames = useCatalogNames()
  return useMemo(
    () => elementLabels(buildingGraph, kinds, { assetNames }),
    [buildingGraph, kinds, assetNames],
  )
}
