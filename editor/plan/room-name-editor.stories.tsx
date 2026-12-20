import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { setRoomName, type ProjectCommand, type RoomTarget, type SET_ROOM_NAME } from '../../core'
import { RoomNameEditor } from './room-name-editor'

const meta: Meta<typeof RoomNameEditor> = {
  title: 'Editor/RoomNameEditor',
  component: RoomNameEditor,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof RoomNameEditor>

const TARGET: RoomTarget = { roomId: 'room:record:parlor', recordId: 'parlor' }
const ENTERED_NAME = 'Front Parlor'

export const Default: Story = {
  args: { target: TARGET, name: 'Parlor', dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    const input = screen.getByLabelText(/name/i)
    await expect(input).toHaveValue('Parlor')

    await userEvent.clear(input)
    await userEvent.type(input, `${ENTERED_NAME}{Enter}`)

    const expected = setRoomName(TARGET, ENTERED_NAME)
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
    const command = (args.dispatch as ReturnType<typeof fn>).mock.calls[0]?.[0] as ProjectCommand<
      typeof SET_ROOM_NAME
    >
    await expect(command.type).toBe(expected.type)
    await expect(command.params).toEqual(expected.params)
  },
}
