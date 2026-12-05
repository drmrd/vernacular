import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import type { RecoveryCopy } from '../../session'
import { RecoveryCopyList } from './recovery-copy-list'

const COPY_THAT_OPENS: RecoveryCopy = {
  path: '.house-autosave/snapshot-1764000000000.json',
  kind: 'rolling-snapshot',
  keptAt: '2026-11-24T16:00:00.000Z',
  digest: 'aaa',
  verdict: { opens: true },
}

const COPY_THAT_DOES_NOT_OPEN: RecoveryCopy = {
  path: '.house-backups/unreadable-previous-v0-bbb.json',
  kind: 'unreadable-previous',
  keptAt: '2026-11-20T08:30:00.000Z',
  digest: 'bbb',
  verdict: { opens: false, reason: 'unreadable' },
}

const meta: Meta<typeof RecoveryCopyList> = {
  title: 'Editor/RecoveryCopyList',
  component: RecoveryCopyList,
  tags: ['autodocs'],
  args: {
    view: { state: 'listed', copies: [COPY_THAT_OPENS, COPY_THAT_DOES_NOT_OPEN] },
    onOpen: fn(),
  },
}

export default meta

type Story = StoryObj<typeof RecoveryCopyList>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('heading', { name: 'Recovery copies' })).toBeVisible()
    await expect(screen.getAllByRole('button', { name: 'Open as a new project' })).toHaveLength(1)
    await expect(screen.getByText('This copy does not open.')).toBeVisible()
  },
}

export const Reading: Story = {
  args: { view: { state: 'reading' } },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText('Reading the recovery copies.')).toBeVisible()
    await expect(screen.queryByRole('list')).toBeNull()
  },
}

export const ReadFailed: Story = {
  args: { view: { state: 'failed' } },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByText('The recovery copies could not be read.')).toBeVisible()
  },
}

export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Open as a new project' })).toBeDisabled()
  },
}
