import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { enter, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const TYPED_HEIGHT_MM = 1200

async function choose(label: string, option: string): Promise<void> {
  await userEvent.setup().selectOptions(screen.getByLabelText(label), option)
}

function expectPickedFacet(name: string): void {
  expect(screen.getByLabelText('Facet')).toHaveDisplayValue(name)
  expect(screen.getByLabelText('Window')).toBeChecked()
  expect(screen.getByLabelText('Window height')).toBeInTheDocument()
}

describe('the facet picker of a bay that loses facets', () => {
  it.each([
    // The index counts from the start of the wall, which is at the right of a bay on this side.
    { side: 'positive', picked: 'Facet 5', shown: 'Facet 3', index: 2 },
    { side: 'negative', picked: 'Facet 5', shown: 'Facet 3', index: 0 },
    { side: 'negative', picked: 'Facet 1', shown: 'Facet 1', index: 2 },
  ] as const)(
    'shows $shown after $picked was picked on a bow on the $side side that drops to 3 facets',
    async ({ side, picked, shown, index }) => {
      const { session } = renderBayInspector(sampleBowBay({ side }))
      await choose('Facet', picked)

      await choose('Number of facets', '3')

      expectPickedFacet(shown)
      await enter('Window height', `${TYPED_HEIGHT_MM} mm`)
      expect(storedBay(session)?.facets?.[index]?.window?.height).toBe(TYPED_HEIGHT_MM)
    },
  )

  it('shows the last facet that is left when an undo takes the picked one away', async () => {
    const { session } = renderBayInspector(sampleBowBay({ segments: 3 }))
    await choose('Number of facets', '5')
    await choose('Facet', 'Facet 5')

    act(() => session.undo())

    expectPickedFacet('Facet 3')
  })

  it('shows the picked facet again when an undo brings it back', async () => {
    const { session } = renderBayInspector(sampleBowBay())
    await choose('Facet', 'Facet 5')
    await choose('Number of facets', '3')
    expectPickedFacet('Facet 3')

    act(() => session.undo())

    expectPickedFacet('Facet 5')
  })

  it('shows the last side when a bow with its fifth facet picked becomes a canted bay', async () => {
    renderBayInspector(sampleBowBay())
    await choose('Facet', 'Facet 5')

    await choose('Type', 'Canted bay')

    expectPickedFacet('Right side')
  })
})
