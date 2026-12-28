import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ROOF_KIND_ID, removeRoof, type Roof } from '../../../core'
import { hip, withSides } from '../../../core/roof/ends-joining-another-roof-test-support'
import { TERNE_GUTTER, withGutters } from './roof-gutter-inspector-test-support'
import {
  UPPER_FLOOR_ID,
  chooseForm,
  renderRoofInspector,
} from './roof-inspector-two-plane-test-support'
import { mainRoof, mansardMain } from './roof-shape-change-test-support'

afterEach(cleanup)

const NORTH_END_IS_A_GABLE_WITHOUT_ITS_GUTTER =
  'Also changed: the north end of Roof 2 is now a gable, and its box gutter is gone.'
const NORTH_END_IS_A_GABLE = 'Also changed: the north end of Roof 2 is now a gable.'
const NORTH_END_IS_AN_EAVE = 'Also changed: the north end of Roof 2 is now an eave.'

const wideWing = (): Roof => hip('wing', [2000, -2000, 10000, 5400])
const wingFromTheSouth = (): Roof =>
  withSides(hip('south-wing', [1000, -3000, 5000, 5400]), { south: 'gable' })
const wingFromTheNorth = (): Roof =>
  withSides(hip('north-wing', [7000, 600, 11000, 9000]), { north: 'gable' })

function renderMain(main: Roof, ...otherRoofs: Roof[]) {
  return renderRoofInspector(main, { period: 'victorian', otherRoofs })
}

const linesIn = (region: HTMLElement) => [...region.children].map((line) => line.textContent)
// A notice about a gable above another roof is a status of its own, with plain text and no lines.
const shownLines = () => screen.getAllByRole('status').flatMap(linesIn)

async function turnRidge() {
  await userEvent.setup().click(screen.getByRole('button', { name: 'Turn ridge' }))
}

describe('Roof inspector lines about the other roofs that a press changed', () => {
  it('fill a status region that stands before the press, one press after the other', async () => {
    const gutters = { east: TERNE_GUTTER, north: TERNE_GUTTER, west: TERNE_GUTTER }
    renderMain(mainRoof(), withGutters(withSides(wideWing(), { south: 'gable' }), gutters))
    const region = screen.getByRole('status')
    expect(region).toBeEmptyDOMElement()

    await chooseForm('Mansard')
    expect(linesIn(region)).toEqual([NORTH_END_IS_A_GABLE_WITHOUT_ITS_GUTTER])

    await chooseForm('Hip')
    expect(linesIn(region)).toEqual([NORTH_END_IS_AN_EAVE])
    expect(screen.getByRole('status')).toBe(region)
  })

  it('are none when the press leaves the other roof as it is', async () => {
    const flankGables = withSides(wideWing(), { east: 'gable', west: 'gable' })
    const gutters = { south: TERNE_GUTTER, north: TERNE_GUTTER }
    renderMain(mansardMain(), withGutters(flankGables, gutters))

    await chooseForm('Gable')
    expect(shownLines()).toEqual([])

    await chooseForm('Hip')
    expect(shownLines()).toEqual([])
  })

  it('are one for each changed roof, in the order of the element list', async () => {
    renderMain(mainRoof(), wingFromTheSouth(), wingFromTheNorth())

    await chooseForm('Mansard')

    expect(shownLines()).toEqual([
      NORTH_END_IS_A_GABLE,
      'Also changed: the south end of Roof 3 is now a gable.',
    ])
  })
})

describe('Roof inspector lines about another roof go away', () => {
  const renderPressedMain = async () => {
    const rendered = renderMain(mainRoof(), wingFromTheSouth())
    await chooseForm('Mansard')
    expect(shownLines()).toEqual([NORTH_END_IS_A_GABLE])
    return rendered
  }

  it('when the press is undone', async () => {
    const { session } = await renderPressedMain()

    act(() => void session.undo())

    expect(shownLines()).toEqual([])
  })

  it('when another command changes the project', async () => {
    const { session } = await renderPressedMain()

    act(() => void session.dispatch(removeRoof(UPPER_FLOOR_ID, 'south-wing')))

    expect(shownLines()).toEqual([])
  })

  it('when the next press changes no other roof', async () => {
    await renderPressedMain()

    await chooseForm('Gambrel')
    expect(shownLines()).toEqual([])

    await turnRidge()
    expect(shownLines()).toEqual([])
  })

  it('when another roof is selected, and stay away when the first one is selected again', async () => {
    const { select } = await renderPressedMain()

    select({ kind: ROOF_KIND_ID, id: 'south-wing' })
    expect(shownLines()).toEqual([])

    select({ kind: ROOF_KIND_ID, id: 'main' })
    expect(shownLines()).toEqual([])
  })
})
