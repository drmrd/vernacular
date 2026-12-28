import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { EditorSessionProvider } from '../../bridge'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  assignSurfaceTreatment,
  builtinBrickSizes,
  builtinCladdingPatterns,
  builtinPalettes,
  createEmptyProject,
  exteriorRegionRef,
  getEntry,
  inBrickSize,
  motifUnitSize,
  patternTreatment,
  treatmentForPattern,
  type PatternFinish,
  type ProjectCommand,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { CladdingValues } from './cladding-values'

const SURFACE = exteriorRegionRef('wall-1', 'left')
const MORTAR = Object.values(builtinPalettes.entries)[0]!.colors[0]!

function finishOf(id: string) {
  const entry = getEntry(builtinCladdingPatterns, id)!
  return patternTreatment(id, motifUnitSize(entry.motif), entry.colors)
}

/** Flemish bond as a first pick stores it, in the modular brick. */
const FLEMISH = treatmentForPattern(
  getEntry(builtinCladdingPatterns, 'brick-flemish-bond')!,
) as PatternFinish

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

const meta: Meta<typeof CladdingValues> = {
  title: 'Editor/CladdingValues',
  component: CladdingValues,
  tags: ['autodocs'],
  decorators: [
    (story) => <EditorSessionProvider session={newSession()}>{story()}</EditorSessionProvider>,
  ],
}

export default meta

type Story = StoryObj<typeof CladdingValues>

export const CoursedStone: Story = {
  args: {
    surface: SURFACE,
    treatment: finishOf('coursed-stone'),
    recent: [],
    preferences: DEFAULT_METRIC_PREFERENCES,
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('textbox', { name: 'Course height' })).toHaveValue('350')

    const mortar = within(screen.getByRole('group', { name: 'Mortar' }))
    await userEvent.click(mortar.getByRole('button', { name: MORTAR.name }))

    const stone = getEntry(builtinCladdingPatterns, 'coursed-stone')!
    const colors = [stone.colors[0]!, MORTAR.color]
    const expected = assignSurfaceTreatment(
      SURFACE,
      patternTreatment('coursed-stone', motifUnitSize(stone.motif), colors),
    )
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
    const command = (args.dispatch as ReturnType<typeof fn>).mock.calls[0]?.[0] as ProjectCommand
    await expect(command.params).toEqual(expected.params)
  },
}

export const Clapboard: Story = {
  args: {
    surface: SURFACE,
    treatment: finishOf('clapboard'),
    recent: [],
    preferences: DEFAULT_IMPERIAL_PREFERENCES,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('textbox', { name: 'Exposure' })).toHaveValue('4.49')
    await expect(screen.queryByRole('group', { name: 'Mortar' })).not.toBeInTheDocument()
  },
}

export const FlemishBond: Story = {
  args: {
    surface: SURFACE,
    treatment: FLEMISH,
    recent: [],
    preferences: DEFAULT_METRIC_PREFERENCES,
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    const sizes = screen.getByRole('combobox', { name: 'Brick size' })
    await expect(sizes).toHaveDisplayValue('Modular')
    await expect(screen.getByRole('textbox', { name: 'Brick length' })).toHaveValue('194')
    await expect(screen.getByRole('textbox', { name: 'Course height' })).toHaveValue('68')
    await expect(screen.getByRole('textbox', { name: 'Joint width' })).toHaveValue('10')

    await userEvent.selectOptions(sizes, 'Norman')

    await expect(args.dispatch).toHaveBeenCalledTimes(1)
  },
}

export const OlderBrick: Story = {
  args: {
    surface: SURFACE,
    treatment: inBrickSize(FLEMISH, getEntry(builtinBrickSizes, 'roman-1889')!),
    recent: [],
    preferences: DEFAULT_IMPERIAL_PREFERENCES,
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('combobox', { name: 'Brick size' })).toHaveDisplayValue(
      'Roman, 1889',
    )
    await expect(screen.getByRole('textbox', { name: 'Course height' })).toHaveValue('1.75')
    await expect(screen.getByRole('textbox', { name: 'Joint width' })).toHaveValue('0.25')
  },
}
