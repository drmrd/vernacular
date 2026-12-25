import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import {
  assignSurfaceTreatment,
  builtinFloorPatterns,
  builtinRoofingPatterns,
  colorFromHex,
  getEntry,
  motifUnitSize,
  patternTreatment,
  type ProjectCommand,
  type SurfaceRef,
} from '../../core'
import { PatternPicker } from './pattern-picker'

const meta: Meta<typeof PatternPicker> = {
  title: 'Editor/PatternPicker',
  component: PatternPicker,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof PatternPicker>

const FLOOR: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const ROOF_PLANE: SurfaceRef = { kind: 'roof-plane', roofId: 'roof-1' }

function finishIn(registry: typeof builtinFloorPatterns, id: string, hexes?: string[]) {
  const entry = getEntry(registry, id)!
  const colors = hexes?.map((hex) => colorFromHex(hex)) ?? entry.colors
  return patternTreatment(id, motifUnitSize(entry.motif), colors)
}

export const Floor: Story = {
  args: {
    surface: FLOOR,
    treatment: finishIn(builtinFloorPatterns, 'plank'),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await userEvent.click(screen.getByRole('radio', { name: 'Parquet' }))

    const parquet = getEntry(builtinFloorPatterns, 'parquet')
    const expected = assignSurfaceTreatment(
      FLOOR,
      patternTreatment('parquet', motifUnitSize(parquet!.motif), parquet!.colors),
    )
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
    const command = (args.dispatch as ReturnType<typeof fn>).mock.calls[0]?.[0] as ProjectCommand
    await expect(command.type).toBe(expected.type)
    await expect(command.params).toEqual(expected.params)
  },
}

export const RoofPlane: Story = {
  args: {
    surface: ROOF_PLANE,
    treatment: finishIn(builtinRoofingPatterns, 'wood-shingles'),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await userEvent.click(screen.getByRole('radio', { name: 'Slate' }))

    const slate = getEntry(builtinRoofingPatterns, 'slate')
    const expected = assignSurfaceTreatment(
      ROOF_PLANE,
      patternTreatment('slate', motifUnitSize(slate!.motif), slate!.colors),
    )
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
    const command = (args.dispatch as ReturnType<typeof fn>).mock.calls[0]?.[0] as ProjectCommand
    await expect(command.type).toBe(expected.type)
    await expect(command.params).toEqual(expected.params)
  },
}

export const RoofPlaneInStoredColors: Story = {
  args: {
    surface: ROOF_PLANE,
    treatment: finishIn(builtinRoofingPatterns, 'slate', ['#8a3b2e', '#2f5d50']),
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('radio', { name: 'Slate' })).toBeChecked()
  },
}
