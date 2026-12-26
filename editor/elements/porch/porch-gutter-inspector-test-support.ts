import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorSession } from '../../../bridge'
import type { PeriodId, Porch, RoofGutter } from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { porchEditor } from './porch-editor'
import {
  PORCH_FLOOR_ID,
  PORCH_REF,
  projectWithPorches,
  storedPorch,
} from './porch-inspector-test-support'

/** The gutter that the preset of the Victorian period gives. */
export const VICTORIAN: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }

/** Renders the porch on a floor with its own period, in a project of another period. */
export function renderPorchOfPeriod(porch: Porch, period: PeriodId) {
  const project = projectWithPorches([porch])
  project.floors = project.floors.map((floor) => ({ ...floor, periodOverride: period }))
  return renderElementInspector(porchEditor, {
    project,
    element: PORCH_REF,
    activeFloorId: PORCH_FLOOR_ID,
  })
}

export const roofGroup = (): HTMLElement => screen.getByRole('group', { name: 'Roof' })

/** The "Gutters" group inside the Roof group of the porch inspector. */
export const gutterGroup = (): HTMLElement =>
  within(roofGroup()).getByRole('group', { name: 'Gutters' })

export const allEavesBox = (): HTMLElement =>
  within(gutterGroup()).getByRole('checkbox', { name: 'Box gutters on all eaves' })

export async function pressAllEaves(): Promise<void> {
  await userEvent.setup().click(allEavesBox())
}

/** The same gutter on each open side of the sample porch. */
export const onEveryOpenSide = (gutter: RoofGutter): Record<string, RoofGutter> => ({
  south: gutter,
  east: gutter,
  west: gutter,
})

/** The gutters the porch stores now, by edge id; an edge without one has no entry. */
export function storedGutters(session: EditorSession): Record<string, RoofGutter> {
  const outline = storedPorch(session)?.outline ?? []
  return Object.fromEntries(
    outline.flatMap(({ id, gutter }) => (gutter === undefined ? [] : [[id, gutter]])),
  )
}
