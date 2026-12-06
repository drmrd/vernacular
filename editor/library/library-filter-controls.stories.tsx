import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'

import { EraChips, FilterStatus, SearchField, StyleChips } from './library-filter-controls'
import { useFilterState } from './use-filter-state'

function FilterControls({ noMatches }: { noMatches: boolean }) {
  const { filters, setFilters } = useFilterState(undefined)
  return (
    <div className="library-panel">
      <SearchField label="Search" filters={filters} setFilters={setFilters} />
      <EraChips filters={filters} eras={['Edwardian', 'Victorian']} setFilters={setFilters} />
      <StyleChips filters={filters} styles={['Queen Anne']} setFilters={setFilters} />
      <FilterStatus filters={filters} setFilters={setFilters} noMatches={noMatches} />
    </div>
  )
}

const meta: Meta<typeof FilterControls> = {
  title: 'Editor/Library Filter Controls',
  component: FilterControls,
  tags: ['autodocs'],
  args: { noMatches: false },
}

export default meta

type Story = StoryObj<typeof FilterControls>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: 'Victorian' }))

    await expect(canvas.getByRole('button', { name: 'Victorian' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const NoMatches: Story = {
  args: { noMatches: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.type(canvas.getByRole('searchbox', { name: 'Search' }), 'zzz')
    await userEvent.click(canvas.getByRole('button', { name: 'Clear filters' }))

    await expect(canvas.getByRole('searchbox', { name: 'Search' })).toHaveValue('')
  },
}
