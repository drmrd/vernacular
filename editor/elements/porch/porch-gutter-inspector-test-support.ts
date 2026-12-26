import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorSession } from '../../../bridge'
import type { RoofGutter } from '../../../core'
import { storedPorch } from './porch-inspector-test-support'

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
