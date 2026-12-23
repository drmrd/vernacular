import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { MAXIMUM_ROOF_PITCH } from '../../core'
import { pitchRangeMessage } from './pitch-entry'
import { PitchField } from './pitch-field'

const meta: Meta<typeof PitchField> = {
  title: 'Editor/Elements/PitchField',
  component: PitchField,
  tags: ['autodocs'],
  args: {
    inputId: 'roof-pitch-sample',
    label: 'Pitch',
    pitch: 0.5,
    onCommitPitch: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PitchField>

// A rise of 9 in 12 is a pitch of 0.75.
const ENTERED_RISE = '9'
const ENTERED_RISE_AS_PITCH = 0.75
// 45 degrees is a pitch of 1.
const ENTERED_DEGREES = '45'
const ENTERED_DEGREES_AS_PITCH = 1
const DEGREES_OUT_OF_RANGE = '90'
const CLOSE_DIGITS = 10
const INCHES_PER_FOOT = 12

export const Imperial: Story = {
  args: { units: 'imperial' },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByLabelText('Pitch')).toHaveValue('6')
    await expect(screen.getByText('in 12')).toBeVisible()
    await userEvent.clear(screen.getByLabelText('Pitch'))
    await userEvent.type(screen.getByLabelText('Pitch'), `${ENTERED_RISE}{Enter}`)

    await expect(args.onCommitPitch).toHaveBeenCalledTimes(1)
    await expect(args.onCommitPitch).toHaveBeenCalledWith(
      expect.closeTo(ENTERED_RISE_AS_PITCH, CLOSE_DIGITS),
    )
  },
}

export const Metric: Story = {
  args: { units: 'metric' },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByLabelText('Pitch')).toHaveValue('26.6')
    await userEvent.clear(screen.getByLabelText('Pitch'))
    await userEvent.type(screen.getByLabelText('Pitch'), `${ENTERED_DEGREES}{Enter}`)

    await expect(args.onCommitPitch).toHaveBeenCalledTimes(1)
    await expect(args.onCommitPitch).toHaveBeenCalledWith(
      expect.closeTo(ENTERED_DEGREES_AS_PITCH, CLOSE_DIGITS),
    )
  },
}

export const Refused: Story = {
  args: { units: 'imperial' },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await userEvent.clear(screen.getByLabelText('Pitch'))
    await userEvent.type(
      screen.getByLabelText('Pitch'),
      `${MAXIMUM_ROOF_PITCH * INCHES_PER_FOOT + 1}{Enter}`,
    )

    await expect(screen.getByText(pitchRangeMessage('imperial'))).toBeVisible()
    await expect(args.onCommitPitch).not.toHaveBeenCalled()
  },
}

export const LiveEditOutOfRange: Story = {
  args: { units: 'metric', liveEdit: { commit: fn(), cancel: fn() } },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    const input = screen.getByLabelText('Pitch')
    await userEvent.clear(input)
    await userEvent.type(input, `${DEGREES_OUT_OF_RANGE}{Enter}`)

    await expect(screen.getByRole('alert')).toHaveTextContent(pitchRangeMessage('metric'))
    await expect(args.onCommitPitch).not.toHaveBeenCalled()
    await expect(args.liveEdit?.commit).not.toHaveBeenCalled()
  },
}
