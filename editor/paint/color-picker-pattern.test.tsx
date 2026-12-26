import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  builtinPalettes,
  colorFromHex,
  exteriorRegionRef,
  patternTreatment,
  shadowColor,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
} from '../../core'
import { ColorPicker } from './color-picker'

const CHIP = Object.values(builtinPalettes.entries)[0]!.colors[0]!
const OLD_FIELD = colorFromHex('#8a3b2e')
const LINE = colorFromHex('#2f5d50')
const SCALE_MM = 150

interface PatternedSurface {
  what: string
  surface: SurfaceRef
  patternId: string
  /** The line color the pattern has after its field takes the color of the chip. */
  lineAfter: Color
}

const PATTERNED: PatternedSurface[] = [
  {
    what: 'a floor in planks',
    surface: { kind: 'floor', floorId: 'floor-1' },
    patternId: 'plank',
    lineAfter: LINE,
  },
  {
    what: 'a roof in slate',
    surface: { kind: 'roof-plane', roofId: 'roof-1' },
    patternId: 'slate',
    lineAfter: LINE,
  },
  {
    what: 'an outdoor face in clapboard',
    surface: exteriorRegionRef('wall-1', 'left'),
    patternId: 'clapboard',
    lineAfter: shadowColor(CHIP.color),
  },
]

afterEach(cleanup)

async function clickTheChipOver(surface: SurfaceRef, patternId: string, field: Color) {
  const dispatch = vi.fn<(command: ProjectCommand) => void>()
  render(
    <ColorPicker
      surface={surface}
      finishId="matte"
      treatment={patternTreatment(patternId, SCALE_MM, [field, LINE])}
      recent={[]}
      dispatch={dispatch}
    />,
  )
  await userEvent.setup().click(screen.getByRole('button', { name: CHIP.name }))
  return dispatch
}

describe('ColorPicker on a surface with a pattern', () => {
  it.each(PATTERNED)(
    'keeps the pattern of $what and gives it the new color',
    async ({ surface, patternId, lineAfter }) => {
      const dispatch = await clickTheChipOver(surface, patternId, OLD_FIELD)

      const treatment = patternTreatment(patternId, SCALE_MM, [CHIP.color, lineAfter])
      expect(dispatch).toHaveBeenCalledTimes(1)
      expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
      expect(dispatch.mock.calls[0]?.[0].params).toEqual(
        assignSurfaceTreatment(surface, treatment).params,
      )
    },
  )

  it.each(PATTERNED)(
    'presses the chip of the field color of $what, and a click on it dispatches nothing',
    async ({ surface, patternId }) => {
      const dispatch = await clickTheChipOver(surface, patternId, CHIP.color)

      expect(screen.getByRole('button', { name: CHIP.name })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(dispatch).not.toHaveBeenCalled()
    },
  )
})
