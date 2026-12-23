import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn, waitFor } from 'storybook/test'
import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import { LengthField } from './length-field'
import { rejectedOutcome } from './rejected-outcome-test-support'

const meta: Meta<typeof LengthField> = {
  title: 'Editor/LengthField',
  component: LengthField,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof LengthField>

// The metric entry unit defaults to metres, so "1.2" commits 1200 mm.
const ENTERED_VALUE = '1.2'

export const Metric: Story = {
  args: {
    inputId: 'opening-width-o1',
    label: 'Width',
    valueMm: 900,
    preferences: DEFAULT_METRIC_PREFERENCES,
    onCommitMm: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    // The entry unit lives in the picker, so the field's label is just "Width".
    const input = screen.getByLabelText('Width')
    await userEvent.clear(input)
    await userEvent.type(input, `${ENTERED_VALUE}{Enter}`)

    await expect(args.onCommitMm).toHaveBeenCalledTimes(1)
    await expect(args.onCommitMm).toHaveBeenCalledWith(1200)
  },
}

const LIVE_WIDTH = {
  inputId: 'chimney-width',
  label: 'Width',
  valueMm: 900,
  preferences: DEFAULT_METRIC_PREFERENCES,
}
const REFUSED_VALUE = '0'
const REFUSAL_SENTENCE = 'Chimney width and depth must be greater than zero'

export const LiveEdit: Story = {
  args: { ...LIVE_WIDTH, onCommitMm: fn(), liveEdit: { commit: fn(), cancel: fn() } },
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Width')
    await userEvent.clear(input)
    await userEvent.type(input, ENTERED_VALUE)

    await waitFor(() => expect(args.onCommitMm).toHaveBeenCalledWith(1200))
    await expect(args.liveEdit?.commit).not.toHaveBeenCalled()
    await expect(input).toHaveValue(ENTERED_VALUE)
  },
}

// Enter shows the sentence at once. Without it the sentence comes only after the pause, and a
// screenshot could be taken before that.
export const LiveEditRefused: Story = {
  args: {
    ...LIVE_WIDTH,
    onCommitMm: fn(() =>
      rejectedOutcome({
        rule: 'chimney/footprint-measure',
        message: REFUSAL_SENTENCE,
        detail: null,
      }),
    ),
    liveEdit: { commit: fn(), cancel: fn() },
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    const input = screen.getByLabelText('Width')
    await userEvent.clear(input)
    await userEvent.type(input, `${REFUSED_VALUE}{Enter}`)

    await expect(screen.getByRole('alert')).toHaveTextContent(REFUSAL_SENTENCE)
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(args.liveEdit?.commit).not.toHaveBeenCalled()
  },
}
