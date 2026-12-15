import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { DEFAULT_ENVIRONMENT_STATE, type EnvironmentState, type Site } from '../../core'
import { EnvironmentPanel } from './environment-panel'

const SITE_WITH_TIMEZONE: Site = {
  latLong: { latitude: 42.36, longitude: -71.06 },
  timezone: 'America/New_York',
}

const SITE_WITHOUT_TIMEZONE: Site = {
  latLong: { latitude: 42.36, longitude: -71.06 },
}

const DAYLIGHT: EnvironmentState = { ...DEFAULT_ENVIRONMENT_STATE, style: 'daylight' }
const DRAFTING: EnvironmentState = { ...DEFAULT_ENVIRONMENT_STATE, style: 'drafting' }

const meta: Meta<typeof EnvironmentPanel> = {
  title: 'Editor/EnvironmentPanel',
  component: EnvironmentPanel,
  tags: ['autodocs'],
  args: {
    site: SITE_WITH_TIMEZONE,
    environment: DEFAULT_ENVIRONMENT_STATE,
    onEnvironmentChange: fn(),
  },
}

export default meta

type Story = StoryObj<typeof EnvironmentPanel>

// A project opens in daylight, so the play step switches to Drafting, a real change of style.
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.click(screen.getByRole('button', { name: 'Drafting' }))
    await expect(args.onEnvironmentChange).toHaveBeenCalledWith(
      expect.objectContaining({ style: 'drafting' }),
    )
  },
}

export const Drafting: Story = {
  args: { environment: DRAFTING },
}

export const SampleDaylight: Story = {
  args: { site: undefined, environment: DAYLIGHT },
}

export const MissingTimezone: Story = {
  args: { site: SITE_WITHOUT_TIMEZONE, environment: DAYLIGHT },
}
