import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { preferencesForUnits } from '../../core'
import type { TextureItem } from '../../session'
import { TextureSwatch, type TextureSwatchProps } from './texture-swatch'
import { tileSizeLabel } from './texture-swatch-text'
import { textureItem } from './texture-test-support'

afterEach(cleanup)

const UNITS = preferencesForUnits('metric')
const HINT_ID = 'swatch-hint'
const HINT = 'Select a wall or floor to apply a texture'

function renderSwatch(overrides: Partial<TextureSwatchProps> = {}): {
  onChoose: (item: TextureItem) => void
} {
  const onChoose = vi.fn<(item: TextureItem) => void>()
  render(
    <>
      <p id={HINT_ID}>{HINT}</p>
      <TextureSwatch
        item={textureItem()}
        image={{ status: 'none' }}
        units={UNITS}
        pressed={false}
        canApply
        onChoose={onChoose}
        {...overrides}
      />
    </>,
  )
  return { onChoose }
}

function swatchButton(): HTMLElement {
  return screen.getByRole('button')
}

describe('TextureSwatch', () => {
  it('is a button named by the texture name and tile size', () => {
    const item = textureItem({ name: 'Red brick', tileSize: { width: 600, height: 300 } })
    renderSwatch({ item })

    expect(
      screen.getByRole('button', { name: `Red brick, ${tileSizeLabel(item.tileSize, UNITS)}` }),
    ).toBeInTheDocument()
  })

  it('names the tile size in the project units', () => {
    const item = textureItem({ tileSize: { width: 1200, height: 600 } })
    renderSwatch({ item, units: preferencesForUnits('imperial') })

    expect(swatchButton()).toHaveAccessibleName(
      `Mown grass, ${tileSizeLabel(item.tileSize, preferencesForUnits('imperial'))}`,
    )
  })

  it('shows the texture name and the tile size as visible text', () => {
    const item = textureItem({ name: 'Red brick', tileSize: { width: 600, height: 300 } })
    renderSwatch({ item })

    expect(within(swatchButton()).getByText('Red brick')).toBeVisible()
    expect(within(swatchButton()).getByText(tileSizeLabel(item.tileSize, UNITS))).toBeVisible()
  })

  it('is described by its license and attribution', () => {
    renderSwatch({ item: textureItem({ license: 'CC-BY-4.0', attribution: 'Ada Archivist' }) })

    expect(swatchButton()).toHaveAccessibleDescription('CC-BY-4.0 · Ada Archivist')
  })

  it('shows the image when one is ready', () => {
    renderSwatch({ image: { status: 'ready', url: 'blob:swatch-1', from: 'thumbnail' } })

    const image = swatchButton().querySelector('img')
    expect(image).toHaveAttribute('src', 'blob:swatch-1')
    expect(image).toHaveAttribute('alt', '')
    expect(swatchButton()).toHaveAttribute('data-swatch-image', 'thumbnail')
  })

  it('marks an image that came from the texture itself', () => {
    renderSwatch({ image: { status: 'ready', url: 'blob:swatch-2', from: 'texture' } })

    expect(swatchButton()).toHaveAttribute('data-swatch-image', 'texture')
  })

  it.each([
    ['loading', { status: 'loading' }],
    ['none', { status: 'none' }],
  ] as const)('shows a neutral block while the image is %s', (marker, image) => {
    renderSwatch({ image })

    expect(swatchButton().querySelector('img')).toBeNull()
    expect(swatchButton()).toHaveAttribute('data-swatch-image', marker)
  })

  it('is pressed when it is the texture of the active surface', () => {
    renderSwatch({ pressed: true })

    expect(swatchButton()).toHaveAttribute('aria-pressed', 'true')
  })

  it('is not pressed when another texture is on the active surface', () => {
    renderSwatch({ pressed: false })

    expect(swatchButton()).toHaveAttribute('aria-pressed', 'false')
  })

  it('calls onChoose with the item when clicked', async () => {
    const item = textureItem({ name: 'Red brick' })
    const { onChoose } = renderSwatch({ item })

    await userEvent.click(swatchButton())

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(item)
  })

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('calls onChoose with the item when %s is pressed', async (_name, keys) => {
    const item = textureItem()
    const { onChoose } = renderSwatch({ item })

    await userEvent.tab()
    await userEvent.keyboard(keys)

    expect(onChoose).toHaveBeenCalledExactlyOnceWith(item)
  })

  it('with no surface to apply to it is aria-disabled and described by the hint', () => {
    renderSwatch({ canApply: false, hintId: HINT_ID })

    expect(swatchButton()).toHaveAttribute('aria-disabled', 'true')
    expect(swatchButton()).toHaveAccessibleDescription(expect.stringContaining(HINT))
    expect(swatchButton()).toHaveAccessibleDescription(
      expect.stringContaining('CC0-1.0 · Vernacular project'),
    )
  })

  it('does not call onChoose when clicked while it cannot apply', async () => {
    const { onChoose } = renderSwatch({ canApply: false, hintId: HINT_ID })

    await userEvent.click(swatchButton())

    expect(onChoose).not.toHaveBeenCalled()
  })

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('does not call onChoose when %s is pressed while it cannot apply', async (_name, keys) => {
    const { onChoose } = renderSwatch({ canApply: false, hintId: HINT_ID })

    await userEvent.tab()
    await userEvent.keyboard(keys)

    expect(onChoose).not.toHaveBeenCalled()
  })

  it('is not aria-disabled when it can apply', () => {
    renderSwatch({ canApply: true, hintId: HINT_ID })

    expect(swatchButton()).not.toHaveAttribute('aria-disabled', 'true')
    expect(swatchButton()).not.toHaveAccessibleDescription(expect.stringContaining(HINT))
  })

  it('stays focusable when it cannot apply', async () => {
    renderSwatch({ canApply: false, hintId: HINT_ID })

    await userEvent.tab()

    expect(swatchButton()).toHaveFocus()
    expect(swatchButton()).not.toBeDisabled()
  })
})
