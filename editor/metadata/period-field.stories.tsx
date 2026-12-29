import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import {
  atInspectorContentWidth,
  expectPanelNotToScrollSideways,
} from '../elements/inspector-panel-width-story-support'
import { PeriodField, PeriodOverrideField } from './period-field'

const LABEL = 'Project period'
const HINT = 'Sets how new roofs and porches start. The ones already drawn stay as they are.'

const meta: Meta<typeof PeriodField> = {
  title: 'Editor/PeriodField',
  component: PeriodField,
  tags: ['autodocs'],
  decorators: [atInspectorContentWidth],
  args: {
    inputId: 'project-period',
    label: LABEL,
    onPick: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PeriodField>

export const Registered: Story = {
  args: { period: 'victorian', hint: HINT },
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByRole('combobox', { name: LABEL })
    await expect(select).toHaveValue('victorian')
    await expect(select).toHaveAccessibleDescription(HINT)
    await expectPanelNotToScrollSideways(canvasElement)
  },
}

export const UnknownPeriod: Story = {
  args: { period: 'modern' },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('combobox', { name: LABEL })).toHaveValue('modern')
    await expect(screen.getByRole('option', { selected: true })).toHaveTextContent(
      'Unknown (modern)',
    )
    await expectPanelNotToScrollSideways(canvasElement)
  },
}

export const Inherited: Story = {
  render: () => (
    <PeriodOverrideField
      inputId="floor-period"
      label="Floor period"
      override={undefined}
      inherited="victorian"
      onPick={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('combobox', { name: 'Floor period' })).toHaveValue('')
    await expect(screen.getByRole('option', { selected: true })).toHaveTextContent(
      'Inherit (Victorian)',
    )
    await expectPanelNotToScrollSideways(canvasElement)
  },
}
