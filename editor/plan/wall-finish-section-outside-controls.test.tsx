import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { solidTreatment, surfaceKey, type SurfaceTreatment } from '../../core'
import { DISTINCT_COLORS, claddingOf } from '../paint/cladding-values-fixtures-test-support'
import {
  OUTSIDE_RIGHT,
  SAMPLE,
  STORY,
  WHOLE_LEFT,
  WHOLE_RIGHT,
  option,
  outdoorWall,
} from './wall-finish-section-outside-fixtures-test-support'
import { renderOutsideSection } from './wall-finish-section-outside-test-support'

afterEach(cleanup)

const CHIP = DISTINCT_COLORS[0]!
const OLD = DISTINCT_COLORS[1]!
const CLAPBOARD = claddingOf('clapboard')
const HOUSE_WALL = outdoorWall('none', 'whole')
const OLD_COLOR = solidTreatment(OLD.color, 'matte')

const paintOf = (...entries: [typeof STORY, SurfaceTreatment][]) =>
  Object.fromEntries(entries.map(([ref, treatment]) => [surfaceKey(ref), treatment]))

const cladding = () => screen.getByRole('group', { name: 'Cladding' })
const colorChip = () => screen.getByRole('button', { name: CHIP.name })
const textures = () => screen.getByRole('group', { name: 'Image texture' })

/** The elements stand in the document in the order given. */
function expectInOrder(elements: Element[]): void {
  const all = Array.from(document.querySelectorAll('*'))
  const places = elements.map((element) => all.indexOf(element))
  expect(places).toEqual([...places].sort((first, second) => first - second))
}

describe('the controls under Outside', () => {
  it('are the cladding picker, colors, values, perceived color, and textures, in order', () => {
    renderOutsideSection({
      outdoor: HOUSE_WALL,
      paint: paintOf([OUTSIDE_RIGHT, CLAPBOARD]),
      sampledOn: OUTSIDE_RIGHT,
    })

    expectInOrder([
      cladding(),
      colorChip(),
      screen.getByRole('textbox', { name: 'Exposure' }),
      screen.getByText(SAMPLE.srgbHex),
      textures(),
    ])
    expect(screen.queryByRole('radio', { name: /satin/i })).not.toBeInTheDocument()
  })

  it('hold the "Finish" picker before the textures for a solid color', () => {
    renderOutsideSection({
      outdoor: HOUSE_WALL,
      paint: paintOf([OUTSIDE_RIGHT, OLD_COLOR]),
      sampledOn: OUTSIDE_RIGHT,
    })

    expectInOrder([
      cladding(),
      colorChip(),
      screen.getByText(SAMPLE.srgbHex),
      screen.getByRole('radio', { name: /satin/i }),
      textures(),
    ])
  })

  it('show no perceived color that was sampled for the whole side', () => {
    renderOutsideSection({ outdoor: HOUSE_WALL, sampledOn: WHOLE_RIGHT })

    expect(cladding()).toBeInTheDocument()
    expect(screen.queryByText(SAMPLE.srgbHex)).not.toBeInTheDocument()
  })

  it('give way under a letter to the controls of a whole side', async () => {
    const user = userEvent.setup()
    renderOutsideSection({
      outdoor: HOUSE_WALL,
      paint: paintOf([STORY, CLAPBOARD]),
      sampledOn: WHOLE_LEFT,
    })
    expect(cladding()).toBeInTheDocument()

    await user.click(option('A'))

    expect(screen.queryByRole('group', { name: 'Cladding' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Exposure' })).not.toBeInTheDocument()
    expectInOrder([colorChip(), screen.getByText(SAMPLE.srgbHex), textures()])
  })
})

describe('the finish that the controls under Outside show', () => {
  it.each<[string, string, ReturnType<typeof paintOf>]>([
    [
      'its own cladding over that of the story',
      'Stucco',
      paintOf([OUTSIDE_RIGHT, claddingOf('stucco')], [STORY, CLAPBOARD]),
    ],
    [
      'the story cladding over the whole side',
      'Clapboard siding',
      paintOf([STORY, CLAPBOARD], [WHOLE_RIGHT, OLD_COLOR]),
    ],
  ])('is %s', (_, name, paint) => {
    renderOutsideSection({ outdoor: HOUSE_WALL, paint })

    expect(screen.getByRole('radio', { name })).toBeChecked()
  })

  it('writes a copy of the story cladding in the new color to the wall alone', async () => {
    const user = userEvent.setup()
    const { entry } = renderOutsideSection({
      outdoor: HOUSE_WALL,
      paint: paintOf([STORY, CLAPBOARD]),
    })

    await user.click(colorChip())

    expect(entry(OUTSIDE_RIGHT)).toMatchObject({
      kind: 'pattern',
      patternId: 'clapboard',
      colors: expect.arrayContaining([CHIP.color]),
    })
    expect(entry(STORY)).toEqual(CLAPBOARD)
    expect(entry(WHOLE_RIGHT)).toBeUndefined()
  })

  it('presses the chip of an old whole-side color and leaves that entry as it is', async () => {
    const user = userEvent.setup()
    const { entry } = renderOutsideSection({
      outdoor: HOUSE_WALL,
      paint: paintOf([WHOLE_RIGHT, OLD_COLOR]),
    })
    expect(screen.getByRole('button', { name: OLD.name })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('radio', { name: /satin/i }))

    expect(entry(OUTSIDE_RIGHT)).toEqual(solidTreatment(OLD.color, 'satin'))
    expect(entry(WHOLE_RIGHT)).toEqual(OLD_COLOR)
  })
})
