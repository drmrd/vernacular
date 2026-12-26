import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { KnownDistanceField, type KnownDistanceEntry } from './known-distance-field'

const meta: Meta<typeof KnownDistanceField> = {
  title: 'Editor/KnownDistanceField',
  component: KnownDistanceField,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof KnownDistanceField>

function HeldField(props: KnownDistanceEntry & { inputId: string }): ReactElement {
  const [value, setValue] = useState(props.value)
  return <KnownDistanceField {...props} value={value} onChange={setValue} />
}

export const Metric: Story = {
  args: { inputId: 'known-distance', value: { text: '' }, units: 'metric', onChange: () => {} },
  render: (args) => <HeldField {...args} />,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const input = screen.getByRole('textbox', { name: 'Known distance' })

    await userEvent.type(input, '2.5')
    await userEvent.click(screen.getByRole('button', { name: 'cm' }))

    await expect(input).toHaveValue('250')
  },
}
