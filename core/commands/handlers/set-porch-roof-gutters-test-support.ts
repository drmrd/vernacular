import type { Porch, PorchEdge } from '../../model/porch'
import type { RoofGutter } from '../../model/roof'
import type { Project } from '../../model/types'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { setPorchRoofGutters } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
} from './porch-commands-test-support'

export function houseWithPorch(porch: Porch = samplePorch()) {
  const project = projectWithPorches({ ground: [porch] })
  return { project, dispatcher: porchDispatcher(project) }
}

export function storedPorch(project: Project): Porch {
  const porch = groundPorches(project)?.[0]
  if (porch === undefined) throw new Error('The ground floor has no porch')
  return porch
}

/** The gutter of each edge that has one, by edge id. */
export function guttersOf(outline: readonly PorchEdge[]): Record<string, RoofGutter> {
  return Object.fromEntries(
    outline.flatMap((edge) => ('gutter' in edge ? [[edge.id, edge.gutter as RoofGutter]] : [])),
  )
}

export function storedGutters(project: Project): Record<string, RoofGutter> {
  return guttersOf(storedPorch(project).outline)
}

export function setGutters(gutters: Record<string, RoofGutter | null>, porchId = 'porch-sample') {
  return setPorchRoofGutters(GROUND_FLOOR_ID, porchId, gutters)
}
