import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  assignSurfaceTreatment,
  builtinCladdingPatterns,
  getEntry,
  solidTreatment,
  treatmentForPattern,
  type PatternFinish,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import { BRICK_FIELDS, field, sizeList } from '../../paint/cladding-values-brick-size-test-support'
import {
  brickColorChip,
  chosenMortarSwatches,
  chosenSwatches,
  distinctSwatches,
  mortarChip,
  renderFinishSection,
  stack,
} from './chimney-inspector-test-support'

afterEach(cleanup)

const [FIRST, SECOND, THIRD] = distinctSwatches()
const STACK = { ...stack(), id: 'c7' }
const SURFACE: SurfaceRef = { kind: 'chimney', chimneyId: 'c7' }

function firstPickOf(patternId: string): SurfaceTreatment {
  return treatmentForPattern(getEntry(builtinCladdingPatterns, patternId)!)
}

/** The cladding in the first color, with the second one as its mortar. */
function mortared(patternId: string): PatternFinish {
  return { ...(firstPickOf(patternId) as PatternFinish), colors: [FIRST.color, SECOND.color] }
}

const FLEMISH = mortared('brick-flemish-bond')

function renderStackFinish(treatment?: SurfaceTreatment) {
  const dispatch = vi.fn<(command: ProjectCommand) => void>()
  renderFinishSection({ chimney: STACK, treatment, dispatch })
  return dispatch
}

const masonry = () => screen.getByRole('group', { name: 'Masonry' })
const radio = (name: string) => screen.getByRole('radio', { name })

function expectInDocumentOrder(elements: HTMLElement[]): void {
  elements.slice(1).forEach((element, index) => {
    expect(elements[index]!.compareDocumentPosition(element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
}

function expectAssigned(
  dispatch: ReturnType<typeof renderStackFinish>,
  treatment: SurfaceTreatment,
) {
  expect(dispatch).toHaveBeenCalledTimes(1)
  expect(dispatch.mock.calls[0]?.[0].type).toBe('paint/assign')
  expect(dispatch.mock.calls[0]?.[0].params).toEqual(
    assignSurfaceTreatment(SURFACE, treatment).params,
  )
}

describe('the Finish section of a stack with no finish', () => {
  it('shows the masonry choices, plain color checked, above the color swatches', () => {
    renderStackFinish()

    expectInDocumentOrder([screen.getByText('Finish'), masonry(), brickColorChip(FIRST.name)])
    expect(radio('Plain color')).toBeChecked()
    expect(screen.queryByRole('group', { name: 'Mortar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('textbox')).toEqual([])
  })

  it('assigns a masonry cladding chosen for the stack to that stack', async () => {
    const dispatch = renderStackFinish()

    await userEvent.setup().click(radio('Flemish bond'))

    expectAssigned(dispatch, firstPickOf('brick-flemish-bond'))
  })
})

describe('the Finish section of a stack in a brick bond', () => {
  it('puts the mortar color, the brick size, and its lengths after the color swatches', () => {
    renderStackFinish(FLEMISH)

    expect(radio('Flemish bond')).toBeChecked()
    expectInDocumentOrder([
      masonry(),
      brickColorChip(FIRST.name),
      screen.getByRole('group', { name: 'Mortar' }),
      sizeList(),
      ...BRICK_FIELDS.map(field),
    ])
  })

  it('shows the brick color and the mortar color as chosen, each in its own row', () => {
    renderStackFinish(FLEMISH)

    expect(chosenSwatches()).toEqual([FIRST.name])
    expect(chosenMortarSwatches()).toEqual([SECOND.name])
  })

  it.each([
    ['a brick color', brickColorChip, [THIRD.color, SECOND.color]],
    ['a mortar color', mortarChip, [FIRST.color, THIRD.color]],
  ])('keeps the bond, its size, and the other color on %s', async (_, chip, colors) => {
    const dispatch = renderStackFinish(FLEMISH)

    await userEvent.setup().click(chip(THIRD.name))

    expectAssigned(dispatch, { ...FLEMISH, colors })
  })

  it('turns to a solid color in the brick color on "Plain color"', async () => {
    const dispatch = renderStackFinish(FLEMISH)

    await userEvent.setup().click(radio('Plain color'))

    expectAssigned(dispatch, solidTreatment(FIRST.color, 'matte'))
  })
})

describe('the values that the Finish section of a stack offers', () => {
  it('are the mortar color and the course height alone for coursed stone', () => {
    renderStackFinish(mortared('coursed-stone'))

    expect(screen.getByRole('group', { name: 'Mortar' })).toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toEqual([field('Course height')])
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('are none for stucco', () => {
    renderStackFinish(firstPickOf('stucco'))

    expect(radio('Stucco')).toBeChecked()
    expect(screen.queryByRole('group', { name: 'Mortar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('textbox')).toEqual([])
  })

  it.each([
    ['no finish', undefined],
    ['a Flemish bond', FLEMISH],
    ['coursed stone', mortared('coursed-stone')],
    ['stucco', firstPickOf('stucco')],
  ])('never hold a scope, a siding size, or a way to clear, with %s', (_, treatment) => {
    renderStackFinish(treatment)

    expect(masonry()).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Applies to' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Exposure' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Board spacing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /same as|clear/i })).not.toBeInTheDocument()
  })
})
