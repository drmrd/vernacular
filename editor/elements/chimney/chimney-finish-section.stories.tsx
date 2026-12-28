import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { EditorSessionProvider } from '../../../bridge'
import {
  DEFAULT_METRIC_PREFERENCES,
  assignSurfacePaint,
  builtinCladdingPatterns,
  builtinPalettes,
  createChimney,
  createEmptyProject,
  getEntry,
  solidTreatment,
  treatmentForPattern,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { ChimneyFinishSection } from './chimney-finish-section'

const CHIMNEY = createChimney({ id: 'c1', position: { x: 2000, y: 1500 }, baseFloorId: 'ground' })
const [FIRST_COLOR, SECOND_COLOR] = Object.values(builtinPalettes.entries)[0]!.colors

function finishOf(patternId: string) {
  return treatmentForPattern(getEntry(builtinCladdingPatterns, patternId)!)
}

function newSession() {
  return createEditorSession(
    createEmptyProject({
      name: 'Sample cottage',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
  )
}

const meta: Meta<typeof ChimneyFinishSection> = {
  title: 'Editor/Elements/ChimneyFinishSection',
  component: ChimneyFinishSection,
  tags: ['autodocs'],
  args: {
    chimney: CHIMNEY,
    treatment: undefined,
    preferences: DEFAULT_METRIC_PREFERENCES,
    dispatch: fn(),
  },
  decorators: [
    (story) => <EditorSessionProvider session={newSession()}>{story()}</EditorSessionProvider>,
  ],
}

export default meta

type Story = StoryObj<typeof ChimneyFinishSection>

export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    const chip = screen.getByRole('button', { name: FIRST_COLOR!.name })
    await expect(chip).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(chip)
    await expect(args.dispatch).toHaveBeenCalledWith(
      assignSurfacePaint({ kind: 'chimney', chimneyId: 'c1' }, FIRST_COLOR!.color, 'matte'),
    )
  },
}

export const WithAChosenColor: Story = {
  args: { treatment: solidTreatment(SECOND_COLOR!.color, 'matte') },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(
      screen.getByRole('button', { name: SECOND_COLOR!.name, pressed: true }),
    ).toBeVisible()
    await expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1)
  },
}

export const InCommonBond: Story = {
  args: { treatment: finishOf('brick-common-bond') },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('radio', { name: 'Common bond' })).toBeChecked()
    await expect(screen.getByRole('group', { name: 'Mortar' })).toBeVisible()
    await expect(screen.getByRole('combobox', { name: 'Brick size' })).toHaveDisplayValue('Modular')
    await expect(screen.getByRole('textbox', { name: 'Course height' })).toHaveValue('68')
  },
}

export const InCoursedStone: Story = {
  args: { treatment: finishOf('coursed-stone') },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('radio', { name: 'Coursed stone' })).toBeChecked()
    await expect(screen.getByRole('group', { name: 'Mortar' })).toBeVisible()
    await expect(screen.getByRole('textbox', { name: 'Course height' })).toHaveValue('350')
    await expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  },
}
