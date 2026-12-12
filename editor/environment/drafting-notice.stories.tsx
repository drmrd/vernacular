import type { Meta, StoryObj } from '@storybook/react-vite'
import { DraftingNotice } from './drafting-notice'

const meta: Meta<typeof DraftingNotice> = {
  title: 'Editor/DraftingNotice',
  component: DraftingNotice,
  tags: ['autodocs'],
  args: {
    id: 'drafting-notice',
  },
}

export default meta

type Story = StoryObj<typeof DraftingNotice>

export const Default: Story = {}
