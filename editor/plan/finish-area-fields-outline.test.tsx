import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import type { OutlineCorner } from '../../core'
import { typeAndPause } from '../elements/live-inspector-test-support'
import {
  ALCOVE,
  corner,
  distanceField,
  originChoice,
  outlineOn,
  renderOutline,
} from './finish-area-fields-outline-test-support'
import { EAST, SOUTH } from './finish-areas-section-fixtures-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'
import { button } from './room-finish-section-test-support'

installFakeClock()

const CROSSES = 'This shape crosses itself, so it is not drawn.'

/** One corner measured from each place. */
const CORNERS = [
  corner(['start', 0], ['bottom', 0]),
  corner(['end', 300], ['top', 200]),
  corner(['center', -500], ['bottom', 1000]),
  corner(['start', 700], ['center', 100]),
]

/** The corners with the one at the index replaced. */
const withCorner = (index: number, changed: OutlineCorner): OutlineCorner[] =>
  CORNERS.map((one, at) => (at === index ? changed : one))

const wallChoice = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Wall' })

describe('the fields of an outline', () => {
  it('name the wall of the outline, with no checklist of walls', () => {
    renderOutline(CORNERS)

    expect(wallChoice()).toHaveDisplayValue('South wall')
    const offered = within(wallChoice()).getAllByRole('option')
    expect(offered.map((option) => option.textContent)).toEqual([
      'South wall',
      'East wall',
      'North wall',
      'West wall',
      'Alcove wall',
    ])
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByText(CROSSES)).not.toBeInTheDocument()
  })

  it.each<[string, string]>([
    ['Corner 1, from the right', '0'],
    ['Corner 1, above the floor', '0'],
    ['Corner 2, from the left', '300'],
    ['Corner 2, below the ceiling', '200'],
    ['Corner 3, from the middle', '500'],
    ['Corner 3, above the floor', '1000'],
    ['Corner 4, from the right', '700'],
    ['Corner 4, from the middle of the height', '100'],
  ])('show "%s" in a table as a person who faces the wall sees it', (name, value) => {
    renderOutline(CORNERS)

    const table = within(screen.getByRole('table'))

    expect(table.getByRole('textbox', { name })).toHaveValue(value)
  })

  it('name the two middles of one corner apart, for its lengths and for their choices', () => {
    renderOutline(withCorner(0, corner(['center', -500], ['center', 100])))

    expect(distanceField('Corner 1, from the middle')).toHaveValue('-500')
    expect(distanceField('Corner 1, from the middle of the height')).toHaveValue('100')
    expect(originChoice('Corner 1, from the middle')).toHaveValue('center')
    expect(originChoice('Corner 1, from the middle of the height')).toHaveValue('center')
  })

  it('read the start of a wall on the left for its right side', () => {
    renderOutline(CORNERS, ALCOVE)

    expect(distanceField('Corner 1, from the left')).toHaveValue('0')
    expect(distanceField('Corner 2, from the right')).toHaveValue('300')
    expect(distanceField('Corner 3, from the middle')).toHaveValue('-500')
  })

  it.each<[string, number, OutlineCorner]>([
    ['Corner 1, from the right', 0, corner(['start', 250], ['bottom', 0])],
    ['Corner 2, from the left', 1, corner(['end', 250], ['top', 200])],
    ['Corner 2, below the ceiling', 1, corner(['end', 300], ['top', 250])],
    ['Corner 3, from the middle', 2, corner(['center', -250], ['bottom', 1000])],
  ])('send what is typed in "%s"', async (name, index, typed) => {
    const { sentParts } = renderOutline(CORNERS)

    await typeAndPause(distanceField(name), '250')

    expect(sentParts()).toEqual([outlineOn(SOUTH, withCorner(index, typed))])
  })

  it.each<[[name: string, choice: string], number, OutlineCorner]>([
    [['Corner 2, from the left', 'from the right'], 1, corner(['start', 3700], ['top', 200])],
    [['Corner 1, above the floor', 'below the ceiling'], 0, corner(['start', 0], ['top', 2400])],
  ])('keep the place when %j is chosen for a field', async ([name, choice], index, measured) => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().selectOptions(originChoice(name), choice)

    expect(sentParts()).toEqual([outlineOn(SOUTH, withCorner(index, measured))])
  })
})

describe('the corners of an outline in its table', () => {
  it('gain one with "Add a corner", between the last and the first, measured as the last', async () => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().click(button('Add a corner'))

    const added = corner(['start', 350], ['center', -550])
    expect(sentParts()).toEqual([outlineOn(SOUTH, [...CORNERS, added])])
  })

  it('lose the one that "Remove corner 2" names', async () => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().click(button('Remove corner 2'))

    expect(sentParts()).toEqual([
      outlineOn(
        SOUTH,
        CORNERS.filter((_, index) => index !== 1),
      ),
    ])
  })
})

describe('another wall chosen for an outline', () => {
  it('keeps the anchors on a wall of the same side', async () => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().selectOptions(wallChoice(), 'East wall')

    expect(sentParts()).toEqual([outlineOn(EAST, CORNERS)])
  })

  it('changes start and end on a wall of the other side, as a person sees them', async () => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().selectOptions(wallChoice(), 'Alcove wall')

    const seenAlike = [
      corner(['end', 0], ['bottom', 0]),
      corner(['start', 300], ['top', 200]),
      corner(['center', 500], ['bottom', 1000]),
      corner(['end', 700], ['center', 100]),
    ]
    expect(sentParts()).toEqual([outlineOn(ALCOVE, seenAlike)])
  })
})

const DIAGONAL = [
  corner(['start', 0], ['bottom', 0]),
  corner(['end', 0], ['bottom', 0]),
  corner(['start', 0], ['top', 0]),
]

describe('"Mirror" and "Flip"', () => {
  it('"Mirror" swaps start and end in every corner', async () => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().click(button('Mirror'))

    const mirrored = [
      corner(['end', 0], ['bottom', 0]),
      corner(['start', 300], ['top', 200]),
      corner(['center', 500], ['bottom', 1000]),
      corner(['end', 700], ['center', 100]),
    ]
    expect(sentParts()).toEqual([outlineOn(SOUTH, mirrored)])
  })

  it('"Flip" swaps bottom and top in every corner', async () => {
    const { sentParts } = renderOutline(CORNERS)

    await typingUser().click(button('Flip'))

    const flipped = [
      corner(['start', 0], ['top', 0]),
      corner(['end', 300], ['bottom', 200]),
      corner(['center', -500], ['top', 1000]),
      corner(['start', 700], ['center', -100]),
    ]
    expect(sentParts()).toEqual([outlineOn(SOUTH, flipped)])
  })

  it('reach the four triangles of a diagonal', async () => {
    const { sentParts, follow } = renderOutline(DIAGONAL)
    const triangles: (readonly OutlineCorner[])[] = []

    for (const name of ['Mirror', 'Flip', 'Mirror']) {
      await typingUser().click(button(name))
      const [part] = sentParts()
      triangles.push(part?.kind === 'outline' ? part.corners : [])
      follow()
    }

    expect(triangles).toEqual([
      [
        corner(['end', 0], ['bottom', 0]),
        corner(['start', 0], ['bottom', 0]),
        corner(['end', 0], ['top', 0]),
      ],
      [
        corner(['end', 0], ['top', 0]),
        corner(['start', 0], ['top', 0]),
        corner(['end', 0], ['bottom', 0]),
      ],
      [
        corner(['start', 0], ['top', 0]),
        corner(['end', 0], ['top', 0]),
        corner(['start', 0], ['bottom', 0]),
      ],
    ])
  })
})

describe('an outline that crosses itself', () => {
  it('says so and keeps its fields', () => {
    const { showAgain } = renderOutline(CORNERS)
    const area = {
      region: {
        id: 'dado',
        name: 'Dado',
        scope: { kind: 'room' as const, roomRecordId: 'parlor' },
        parts: [outlineOn(SOUTH, CORNERS)],
      },
      problems: [{ regionId: 'dado', partIndex: 0, problem: 'outline-crosses-itself' as const }],
    }

    showAgain({ areas: [area] })

    expect(screen.getByText(CROSSES)).toBeVisible()
    expect(distanceField('Corner 2, from the left')).toHaveValue('300')
    expect(button('Mirror')).toBeEnabled()
  })
})
