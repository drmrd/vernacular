import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  colorFromHex,
  patternTreatment,
  roomSurfaceKey,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type Color,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { DISTINCT_COLORS, LEFT, claddingOf, paintOf } from './cladding-values-fixtures-test-support'
import { renderCladdingValues, renderRoomWallValues } from './cladding-values-test-support'
import { PatternPicker } from './pattern-picker'
import { TexturePicker } from './texture-picker'
import { BRICK, GRASS, newPaintDispatcher } from './texture-picker-test-support'

/** A color whose text no build can read, with the OKLab value that it shows instead. */
const UNREADABLE = { ...colorFromHex('#c8a070'), srgbHex: 'tan' }
const COURSE_MM = 420
const TILE_MM = 75
const NEW_MORTAR = DISTINCT_COLORS[0]!
const BRICK_IMAGE = tiledImageTreatment(BRICK.reference, { tint: UNREADABLE })

afterEach(cleanup)

/** The finish pickers of a surface that holds `finish`, and what the surface holds now. */
function renderPickers(finish: SurfaceTreatment) {
  const { project, dispatcher } = newPaintDispatcher()
  dispatcher.dispatch(assignSurfaceTreatment(LEFT, finish))
  const target = {
    surface: LEFT,
    treatment: finish,
    dispatch: dispatcher.dispatch.bind(dispatcher),
  }
  render(
    <>
      <PatternPicker {...target} />
      <TexturePicker {...target} textures={[GRASS, BRICK]} />
    </>,
  )
  return { stored: () => project.paint?.[surfaceKey(LEFT)] }
}

async function chooseRadio(name: string): Promise<void> {
  await userEvent.setup().click(screen.getByRole('radio', { name }))
}

describe('a finish color that cannot be read keeps its stored text', () => {
  it('when another color is chosen for the mortar', async () => {
    const stone = claddingOf('coursed-stone', COURSE_MM, [UNREADABLE])
    const { stored } = renderCladdingValues({ paint: { [surfaceKey(LEFT)]: stone } })
    const mortar = within(screen.getByRole('group', { name: 'Mortar' }))

    await userEvent.setup().click(mortar.getByRole('button', { name: NEW_MORTAR.name }))

    const kept = patternTreatment('coursed-stone', COURSE_MM, [UNREADABLE, NEW_MORTAR.color])
    expect(stored()).toStrictEqual(kept)
  })

  it('when another grout is chosen for one room, which shows the tile of its story', async () => {
    const story: SurfaceRef = { kind: 'story-walls', floorId: GROUND_FLOOR_ID }
    const tileWith = (grout: Color) => patternTreatment('subway-tile', TILE_MM, [UNREADABLE, grout])
    const paint = paintOf([story, tileWith(DISTINCT_COLORS[1]!.color)])
    const { session } = renderRoomWallValues(paint)
    const grout = within(screen.getByRole('group', { name: 'Grout' }))

    await userEvent.setup().click(grout.getByRole('button', { name: NEW_MORTAR.name }))

    const [recordId = ''] = (session.getProject().roomRecords ?? []).map(({ id }) => id)
    expect(session.getProject().paint).toStrictEqual({
      ...paint,
      [roomSurfaceKey('room-walls', recordId)]: tileWith(NEW_MORTAR.color),
    })
  })

  it('when the image over it is turned', async () => {
    const { stored } = renderPickers(BRICK_IMAGE)

    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Rotation' }), '90')

    expect(stored()).toStrictEqual({ ...BRICK_IMAGE, rotation: 90 })
  })

  it('when another image is chosen', async () => {
    const { stored } = renderPickers(BRICK_IMAGE)

    await chooseRadio('Mown grass')

    expect(stored()).toStrictEqual(tiledImageTreatment(GRASS.reference, { tint: UNREADABLE }))
  })

  it('when the image over it is taken off', async () => {
    const { stored } = renderPickers(BRICK_IMAGE)

    await chooseRadio('No image')

    expect(stored()).toMatchObject({ kind: 'solid', color: UNREADABLE })
  })

  it('when the pattern in it becomes a plain color', async () => {
    const { stored } = renderPickers(claddingOf('coursed-stone', COURSE_MM, [UNREADABLE]))

    await chooseRadio('Plain color')

    expect(stored()).toMatchObject({ kind: 'solid', color: UNREADABLE })
  })

  it('when an image is laid over a plain color', async () => {
    const { stored } = renderPickers(solidTreatment(UNREADABLE, 'matte'))

    await chooseRadio('Red brick')

    expect(stored()).toStrictEqual(BRICK_IMAGE)
  })
})
