import { screen } from '@testing-library/react'
import type { Project, Roof, RoofEdgeKind, RoofGutter } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { storedRoof } from './roof-inspector-two-plane-test-support'

export const TERNE_GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }

export const GABLE_ENDS: Record<string, RoofEdgeKind> = { east: 'gable', west: 'gable' }

/** The roof with the gutter given for each edge id, and none on the other edges. */
export function withGutters(roof: Roof, gutters: Record<string, RoofGutter>): Roof {
  const outline = roof.outline.map((edge) => {
    const gutter = gutters[edge.id]
    return gutter === undefined ? edge : { ...edge, gutter }
  })
  return { ...roof, outline }
}

/** The sample roof with a gutter on each named side. */
export function roofWithGutters(
  gutters: Record<string, RoofGutter> = {},
  kinds: Record<string, RoofEdgeKind> = {},
  overrides: Partial<Roof> = {},
): Roof {
  return withGutters(sampleRoof(kinds, overrides), gutters)
}

export const onEverySide = (gutter: RoofGutter): Record<string, RoofGutter> => ({
  south: gutter,
  east: gutter,
  north: gutter,
  west: gutter,
})

/** The gutters the project stores now, by edge id; an edge without one has no entry. */
export function storedGutters(project: Project): Record<string, RoofGutter> {
  const outline = storedRoof(project)?.outline ?? []
  return Object.fromEntries(
    outline.flatMap(({ id, gutter }) => (gutter === undefined ? [] : [[id, gutter]])),
  )
}

export const gutterGroup = (): HTMLElement => screen.getByRole('group', { name: 'Gutters' })
