import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  colorFromHex,
  solidTreatment,
  tiledImageTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
  type ProjectCommand,
} from '../../core'
import { TexturePicker } from './texture-picker'
import { BRICK, GRASS } from './texture-picker-test-support'

const REF: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const COLOR = colorFromHex('#9aa583')
const SOLID: SurfaceTreatment = solidTreatment(COLOR, 'matte')

afterEach(cleanup)

function renderPicker(
  treatment: SurfaceTreatment | undefined,
  textures = [GRASS, BRICK],
): ReturnType<typeof vi.fn> {
  const dispatch = vi.fn()
  render(
    <TexturePicker surface={REF} treatment={treatment} textures={textures} dispatch={dispatch} />,
  )
  return dispatch
}

function choiceNames(radios: HTMLElement[]): (string | null | undefined)[] {
  return radios.map((radio) => (radio as HTMLInputElement).labels?.[0]?.textContent)
}

function expectDispatchedOnce(dispatch: ReturnType<typeof vi.fn>, expected: ProjectCommand): void {
  const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand
  expect(dispatch).toHaveBeenCalledTimes(1)
  expect(sent.type).toBe(expected.type)
  expect(sent.params).toEqual(expected.params)
}

const REMOVED = { scope: BRICK.reference.scope, contentHash: 'removed-hash' }

describe('TexturePicker', () => {
  it('lists the installed textures by name with a No image choice', () => {
    renderPicker(SOLID)

    const group = screen.getByRole('group', { name: 'Image texture' })
    expect(choiceNames(within(group).getAllByRole('radio'))).toEqual([
      'No image',
      'Mown grass',
      'Red brick',
    ])
  })

  it('marks the texture of the current finish as chosen', () => {
    renderPicker(tiledImageTreatment(BRICK.reference, { tint: COLOR }))

    expect(screen.getByRole('radio', { name: 'Red brick' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'No image' })).not.toBeChecked()
  })

  it('choosing a texture assigns a tiled-image finish with the surface present color as tint', async () => {
    const dispatch = renderPicker(SOLID)

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Mown grass' }))

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(REF, tiledImageTreatment(GRASS.reference, { tint: COLOR })),
    )
  })

  it('choosing a texture dispatches exactly one command', async () => {
    const dispatch = renderPicker(undefined)

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Red brick' }))

    expect(dispatch).toHaveBeenCalledTimes(1)
  })

  it('choosing No image returns the surface to a solid finish of its tint', async () => {
    const dispatch = renderPicker(tiledImageTreatment(BRICK.reference, { tint: COLOR }))

    await userEvent.setup().click(screen.getByRole('radio', { name: 'No image' }))

    expectDispatchedOnce(dispatch, assignSurfacePaint(REF, COLOR))
  })

  it('changing the rotation assigns the same texture at the new rotation', async () => {
    const dispatch = renderPicker(tiledImageTreatment(BRICK.reference, { tint: COLOR }))

    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Rotation' }), '90')

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(
        REF,
        tiledImageTreatment(BRICK.reference, { tint: COLOR, rotation: 90 }),
      ),
    )
  })

  it('keeps the chosen rotation when switching from one texture to another', async () => {
    const dispatch = renderPicker(
      tiledImageTreatment(BRICK.reference, { tint: COLOR, rotation: 90 }),
    )

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Mown grass' }))

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(
        REF,
        tiledImageTreatment(GRASS.reference, { tint: COLOR, rotation: 90 }),
      ),
    )
  })

  it('keeps both the rotation and a tint other than the present color when switching textures', async () => {
    const tint = colorFromHex('#c0392b')
    const dispatch = renderPicker(tiledImageTreatment(BRICK.reference, { tint, rotation: 90 }))

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Mown grass' }))

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(REF, tiledImageTreatment(GRASS.reference, { tint, rotation: 90 })),
    )
  })

  it('does not show the Rotation select while No image is chosen', () => {
    renderPicker(SOLID)

    expect(screen.queryByRole('combobox', { name: 'Rotation' })).not.toBeInTheDocument()
  })

  it('names the rotation options with the degree sign while their values stay numeric', () => {
    renderPicker(tiledImageTreatment(BRICK.reference, { tint: COLOR }))

    const rotation = screen.getByRole('combobox', { name: 'Rotation' })
    const options = within(rotation).getAllByRole('option') as HTMLOptionElement[]
    expect(options.map((option) => [option.textContent, option.value])).toEqual([
      ['0°', '0'],
      ['90°', '90'],
    ])
  })

  it('offers a checked Unavailable image choice when the current texture is not listed', () => {
    renderPicker(tiledImageTreatment(REMOVED, { tint: COLOR }))

    expect(screen.getByRole('radio', { name: 'Unavailable image' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'No image' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Mown grass' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Red brick' })).not.toBeChecked()
  })

  it('choosing a listed texture off Unavailable image dispatches once and keeps the rotation', async () => {
    const dispatch = renderPicker(tiledImageTreatment(REMOVED, { tint: COLOR, rotation: 90 }))

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Mown grass' }))

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(
        REF,
        tiledImageTreatment(GRASS.reference, { tint: COLOR, rotation: 90 }),
      ),
    )
  })

  it('re-assigns the unavailable image at the new rotation while it is unavailable', async () => {
    const dispatch = renderPicker(tiledImageTreatment(REMOVED, { tint: COLOR }))

    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Rotation' }), '90°')

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(REF, tiledImageTreatment(REMOVED, { tint: COLOR, rotation: 90 })),
    )
  })

  it('clicking the checked Unavailable image choice dispatches nothing', async () => {
    const dispatch = renderPicker(tiledImageTreatment(REMOVED, { tint: COLOR }))

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Unavailable image' }))

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('offers no Unavailable image choice when the current texture is listed', () => {
    renderPicker(tiledImageTreatment(BRICK.reference, { tint: COLOR }))

    expect(screen.queryByRole('radio', { name: 'Unavailable image' })).not.toBeInTheDocument()
  })

  it('shows only No image when no texture is installed', () => {
    renderPicker(SOLID, [])

    expect(choiceNames(screen.getAllByRole('radio'))).toEqual(['No image'])
  })
})

describe('TexturePicker with a stored rotation that the list leaves out', () => {
  it('shows it after the listed ones, and takes the first of those in one step', async () => {
    const dispatch = renderPicker(
      tiledImageTreatment(BRICK.reference, { tint: COLOR, rotation: 45 }),
    )
    const rotation = screen.getByRole('combobox', { name: 'Rotation' })

    expect(rotation).toHaveDisplayValue('45°')
    expect(within(rotation).getAllByRole('option').at(-1)).toHaveTextContent('45°')
    expect(dispatch).not.toHaveBeenCalled()

    await userEvent.setup().selectOptions(rotation, '0°')

    expectDispatchedOnce(
      dispatch,
      assignSurfaceTreatment(
        REF,
        tiledImageTreatment(BRICK.reference, { tint: COLOR, rotation: 0 }),
      ),
    )
  })
})
