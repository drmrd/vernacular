import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'
import {
  atInspectorPanelWidth,
  expectPanelNotToScrollSideways,
  expectSelectTextNotCutOff,
} from '../inspector-panel-width-story-support'
import { PorchMaterialField } from './porch-material-field'

const meta: Meta<typeof PorchMaterialField> = {
  title: 'Editor/Elements/PorchMaterialField',
  component: PorchMaterialField,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: {
    selectId: 'porch-material',
    label: 'Material',
    material: undefined,
    onChange: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PorchMaterialField>

function materialSelectIn(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('combobox', { name: 'Material' })
}

export const NoMaterial: Story = {
  play: async ({ canvasElement }) => {
    const select = materialSelectIn(canvasElement)
    await expect(select).toHaveDisplayValue('Wood')
    await expect(select).not.toHaveAccessibleDescription()
  },
}

export const Masonry: Story = {
  args: { material: 'masonry' },
  play: async ({ canvasElement }) => {
    const select = materialSelectIn(canvasElement)
    await expect(select).toHaveDisplayValue('Masonry')
    await expect(select).not.toHaveAccessibleDescription()
  },
}

export const UnknownMaterial: Story = {
  args: { material: 'made-up' },
  play: async ({ canvasElement }) => {
    const select = materialSelectIn(canvasElement)
    const options = within(select).getAllByRole('option')
    await expect(options.map((option) => option.textContent)).toEqual([
      'Unknown material (made-up)',
      'Wood',
      'Masonry',
      'Stone',
    ])
    await expect(select).toHaveDisplayValue('Unknown material (made-up)')
    await expect(select).toHaveAccessibleDescription('Drawn as wood')
    await document.fonts.ready
    await expectPanelNotToScrollSideways(canvasElement)
    await expectSelectTextNotCutOff(select)
  },
}
