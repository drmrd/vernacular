import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { createEditorSession } from '../../session/testing'
import {
  REMOVE_UNDERLAY,
  createEmptyProject,
  createFloor,
  createUnderlay,
  type AssetReference,
  type ProjectCommand,
  type Underlay,
} from '../../core'
import { withSession } from '../elements/element-inspector-story-support'
import { UnderlayRow } from './underlay-panel'

const FLOOR_ID = 'ground'
const IMAGE: AssetReference = { scope: 'project', contentHash: 'deadbeef' }
const ROW_LABEL = 'Plan scan'

function newUnderlay(): Underlay {
  return createUnderlay({ image: IMAGE, width: 1024, height: 768 })
}

const UNDERLAY = newUnderlay()

// The row records a drag of its opacity slider on the editor session.
const PROJECT = createEmptyProject({
  name: 'Sample plan',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})
PROJECT.floors = [{ ...createFloor('Ground', { id: FLOOR_ID }), underlays: [UNDERLAY] }]
const SESSION = createEditorSession(PROJECT)

const meta: Meta<typeof UnderlayRow> = {
  title: 'Editor/UnderlayRow',
  component: UnderlayRow,
  tags: ['autodocs'],
  decorators: [withSession(SESSION)],
}

export default meta

type Story = StoryObj<typeof UnderlayRow>

export const Default: Story = {
  args: {
    floorId: FLOOR_ID,
    underlay: UNDERLAY,
    label: ROW_LABEL,
    dispatch: fn(),
    onCalibrate: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    // The row shows its label and the four underlay controls.
    await expect(screen.getByText(ROW_LABEL)).toBeInTheDocument()
    await expect(screen.getByLabelText(/opacity/i)).toBeInTheDocument()
    await expect(screen.getByRole('checkbox', { name: /visible/i })).toBeInTheDocument()

    // Calibrate routes through the callback prop, not a dispatch.
    await userEvent.click(screen.getByRole('button', { name: /calibrate/i }))
    await expect(args.onCalibrate).toHaveBeenCalledTimes(1)
    await expect(args.onCalibrate).toHaveBeenCalledWith(UNDERLAY.id)
    await expect(args.dispatch).not.toHaveBeenCalled()

    // Remove dispatches the remove-underlay command for this floor and underlay.
    await userEvent.click(screen.getByRole('button', { name: /remove/i }))
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
    const command = (args.dispatch as ReturnType<typeof fn>).mock.calls[0]?.[0] as ProjectCommand<
      typeof REMOVE_UNDERLAY
    >
    await expect(command.type).toBe(REMOVE_UNDERLAY)
    await expect(command.params).toEqual({ floorId: FLOOR_ID, underlayId: UNDERLAY.id })
  },
}

export const WhileCalibrating: Story = {
  args: {
    ...Default.args,
    calibrating: true,
    knownDistance: { value: { text: '12' }, units: 'imperial', onChange: fn() },
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('textbox', { name: 'Known distance' })).toHaveValue('12')

    // A pick of another unit hands on the same length, and it edits no project.
    await userEvent.click(screen.getByRole('button', { name: 'in' }))
    await expect(args.knownDistance?.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ text: '144', pickedUnit: 'in' }),
    )
    await expect(args.dispatch).not.toHaveBeenCalled()
  },
}
