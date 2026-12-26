import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { SAMPLE_PLATE_HEIGHT_MM, samplePorch } from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import {
  atInspectorPanelWidth,
  expectPanelNotToScrollSideways,
  expectSelectTextNotCutOff,
} from '../inspector-panel-width-story-support'
import { PorchDeckFields } from './porch-deck-fields'

const meta: Meta<typeof PorchDeckFields> = {
  title: 'Editor/Elements/PorchDeckFields',
  component: PorchDeckFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    porch: samplePorch(),
    units: 'imperial',
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
    onCommit: fn(),
    onPress: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PorchDeckFields>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Deck drop')).toBeVisible()
    await expect(screen.getByLabelText('Plate height')).toBeVisible()
    await expect(screen.getByRole('button', { name: 'Column' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

const HIDDEN_DECK_NOTICE =
  'The deck is at or below the ground, so the ground hides it. Lower the ground level in the Site settings. The steps have no risers.'

export const HiddenDeck: Story = {
  args: { hiddenDeckNotice: HIDDEN_DECK_NOTICE },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('status')).toHaveTextContent(HIDDEN_DECK_NOTICE)
  },
}

export const MasonryDeck: Story = {
  args: { porch: samplePorch({ deckMaterial: 'masonry' }) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('combobox', { name: 'Deck material' })).toHaveDisplayValue(
      'Masonry',
    )
  },
}

export const UnknownDeckMaterial: Story = {
  args: { porch: samplePorch({ deckMaterial: 'made-up' }) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const select = screen.getByRole('combobox', { name: 'Deck material' })
    await expect(select).toHaveDisplayValue('Unknown material (made-up)')
    await document.fonts.ready
    await expectPanelNotToScrollSideways(canvasElement)
    await expectSelectTextNotCutOff(select)
  },
}
