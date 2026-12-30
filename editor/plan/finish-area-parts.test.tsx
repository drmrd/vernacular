import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import type { FinishRegionPart, FinishRegionProblem, FinishRegionScope } from '../../core'
import { startingShapes, type StartingShapeId } from '../paint/finish-area-shapes'
import { typeAndPause } from '../elements/live-inspector-test-support'
import { corner, outlineOn } from './finish-area-fields-outline-test-support'
import {
  areaOf,
  bandOf,
  EAST,
  LOST,
  NORTH,
  SOUTH,
  WALLS,
  WEST,
} from './finish-areas-section-fixtures-test-support'
import { areaRow, renderAreas } from './finish-areas-section-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'
import { button } from './room-finish-section-test-support'

installFakeClock()

const LOWER = bandOf()
const UPPER = bandOf({ bottom: { from: 'bottom', mm: 1500 }, top: { from: 'bottom', mm: 1800 } })
const MIDDLE_PANEL = {
  from: { from: 'center', mm: -600 },
  to: { from: 'center', mm: 600 },
} as const

const panelOn = (wall: typeof NORTH) =>
  bandOf({ run: { kind: 'faces', spans: [{ ...wall, ...MIDDLE_PANEL }] } })

const onWalls = (...spans: (typeof NORTH)[]) => bandOf({ run: { kind: 'faces', spans } })

const TRIANGLE = [
  corner(['start', 0], ['bottom', 0]),
  corner(['end', 0], ['bottom', 0]),
  corner(['start', 0], ['top', 0]),
]

const BY_THE_SOUTH_WALL = { ...SOUTH, along: { from: 'start', mm: 600 }, inMm: 900 } as const
const BY_THE_NORTH_WALL = { ...NORTH, along: { from: 'start', mm: 600 }, inMm: 900 } as const

/* eslint-disable @typescript-eslint/naming-convention -- the keys are kinds of part, which are data. */
const ONE_PART_OF_EACH_KIND = {
  band: LOWER,
  outline: outlineOn(NORTH, TRIANGLE),
  'ceiling-band': { kind: 'ceiling-band', run: { kind: 'all' }, depthMm: 600 },
  'ceiling-side': {
    kind: 'ceiling-side',
    lines: [{ from: BY_THE_SOUTH_WALL, to: BY_THE_NORTH_WALL }],
  },
  'ceiling-outline': {
    kind: 'ceiling-outline',
    corners: [BY_THE_SOUTH_WALL, BY_THE_NORTH_WALL, { ...WEST, along: { from: 'center', mm: 0 } }],
  },
} satisfies Record<FinishRegionPart['kind'], FinishRegionPart>
/* eslint-enable @typescript-eslint/naming-convention */

/** An area with these parts, and a wall that is not in the scope for each part that is named. */
function areaWith(
  parts: readonly FinishRegionPart[],
  { id = 'dado', name = 'Dado', notDrawn = [] as readonly number[] } = {},
) {
  const { region } = areaOf(id, name)
  const problems: FinishRegionProblem[] = notDrawn.map((partIndex) => ({
    regionId: id,
    partIndex,
    problem: 'wall-not-in-scope',
  }))
  return { region: { ...region, parts }, problems }
}

function partsShown() {
  return within(screen.getByRole('group', { name: 'Part' }))
}

const partButton = (number: number) =>
  partsShown().getByRole('button', { name: `Part ${String(number)}, a band on the walls` })

const heightField = (label: 'From' | 'To') =>
  screen.getByRole<HTMLInputElement>('textbox', { name: label })

async function addPart(label: string): Promise<void> {
  const user = typingUser()
  await user.click(button('Add a part'))
  await user.click(screen.getByRole('menuitem', { name: new RegExp(`^${label}`) }))
}

function shapeParts(id: StartingShapeId, face?: typeof NORTH): FinishRegionPart[] {
  const shape = startingShapes('room-walls').find((one) => one.id === id)
  return shape?.parts({ faces: WALLS, ...(face && { face }) }) ?? []
}

describe('an area with one part', () => {
  it('shows its fields and "Add a part", with no choice of a part and none to remove', () => {
    renderAreas()

    expect(heightField('From')).toHaveValue('0')
    expect(button('Add a part')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove this part' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Part' })).not.toBeInTheDocument()
  })
})

describe('an area with two parts', () => {
  it('numbers them in a group "Part", named by their kind, with the first one chosen', () => {
    renderAreas({ areas: [areaWith([LOWER, UPPER])] })

    expect(partsShown().getAllByRole('button')).toEqual([partButton(1), partButton(2)])
    expect(partButton(1)).toHaveTextContent('1')
    expect(partButton(2)).toHaveTextContent('2')
    expect(partButton(1)).toHaveAttribute('aria-pressed', 'true')
    expect(partButton(2)).toHaveAttribute('aria-pressed', 'false')
    expect(button('Remove this part')).toBeInTheDocument()
  })

  it('shows the fields of the chosen part and changes that part alone', async () => {
    const { onUpdate } = renderAreas({ areas: [areaWith([LOWER, UPPER])] })

    await typingUser().click(partButton(2))

    expect(partButton(2)).toHaveAttribute('aria-pressed', 'true')
    expect(heightField('From')).toHaveValue('1500')
    expect(heightField('To')).toHaveValue('1800')

    await typeAndPause(heightField('To'), '2000')

    const changed = { ...UPPER, top: { from: 'bottom', mm: 2000 } }
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts: [LOWER, changed] })
  })
})

describe('the name of a part button', () => {
  it('says in plain words what the part is, while the button shows its number', () => {
    renderAreas({ areas: [areaWith(Object.values(ONE_PART_OF_EACH_KIND))] })

    const buttons = partsShown().getAllByRole('button')
    const named = (name: string) => partsShown().getByRole('button', { name })
    expect(buttons).toEqual([
      named('Part 1, a band on the walls'),
      named('Part 2, a shape on a wall'),
      named('Part 3, a strip on the ceiling'),
      named('Part 4, a side of the ceiling'),
      named('Part 5, a panel on the ceiling'),
    ])
    expect(buttons.map((one) => one.textContent)).toEqual(['1', '2', '3', '4', '5'])
  })
})

describe('the chosen part', () => {
  it('is the first one again when another area becomes active', async () => {
    const dado = areaWith([LOWER, UPPER])
    const areas = [dado, areaWith([LOWER, UPPER], { id: 'rail', name: 'Rail' })]
    const { showAgain } = renderAreas({ areas })
    await typingUser().click(partButton(2))
    expect(partButton(2)).toHaveAttribute('aria-pressed', 'true')

    showAgain({ areas, activeAreaId: 'rail' })

    expect(areaRow('Rail')).toHaveAttribute('aria-pressed', 'true')
    expect(partButton(1)).toHaveAttribute('aria-pressed', 'true')
    expect(partButton(2)).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('"Add a part"', () => {
  it('offers the shapes of the list that the area stands in', async () => {
    const shapes = startingShapes('story-exterior')
    renderAreas({ shapes })

    await typingUser().click(button('Add a part'))

    const items = screen.getAllByRole('menuitem')
    expect(items).toHaveLength(shapes.length)
    shapes.forEach((shape, index) => {
      expect(items[index]).toHaveTextContent(shape.label)
    })
  })

  it('adds the chosen shape after the parts of the area', async () => {
    const { onUpdate } = renderAreas({ areas: [areaWith([LOWER, UPPER])] })

    await addPart('Stripe')

    const parts = [LOWER, UPPER, ...shapeParts('stripe')]
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts })
  })

  it('starts a shape of one wall on the wall of the first part', async () => {
    const parts = [panelOn(NORTH), panelOn(EAST)]
    const { onUpdate } = renderAreas({ areas: [areaWith(parts)], startFace: WEST })

    await addPart('Accent panel')

    const added = shapeParts('accent-panel', NORTH)
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts: [...parts, ...added] })
  })

  it.each<[string, StartingShapeId]>([
    ['Diagonal', 'diagonal'],
    ['Custom shape', 'custom-shape'],
    ['Accent panel', 'accent-panel'],
  ])('starts "%s" on the wall of a first part that is an outline', async (label, id) => {
    const parts = [outlineOn(NORTH, TRIANGLE)]
    const { onUpdate } = renderAreas({ areas: [areaWith(parts)], startFace: WEST })

    await addPart(label)

    const added = shapeParts(id, NORTH)
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts: [...parts, ...added] })
  })

  it('passes over the wall of an outline that is not there', async () => {
    const parts = [outlineOn(LOST, TRIANGLE)]
    const areas = [areaWith(parts, { notDrawn: [0] })]
    const { onUpdate } = renderAreas({ areas, startFace: WEST })

    await addPart('Accent panel')

    const added = shapeParts('accent-panel', WEST)
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts: [...parts, ...added] })
  })

  it('passes over a wall of the first part that is not there', async () => {
    const parts = [onWalls(LOST, NORTH)]
    const areas = [areaWith(parts, { notDrawn: [0] })]
    const { onUpdate } = renderAreas({ areas, startFace: WEST })

    await addPart('Accent panel')

    const added = shapeParts('accent-panel', NORTH)
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts: [...parts, ...added] })
  })
})

const IN_A_ROOM: FinishRegionScope = { kind: 'room', roomRecordId: 'parlor' }
const OUTSIDE: FinishRegionScope = { kind: 'story-exterior', floorId: 'ground' }

describe('a part that names a wall which its scope does not have', () => {
  it.each<[string, FinishRegionScope, RegExp]>([
    [
      'a room',
      IN_A_ROOM,
      /^This part names a wall that is not in this room, so it is not drawn there\.$/,
    ],
    ['the outside', OUTSIDE, /a wall that has no outside face on this story/],
  ])('says why it is not drawn in %s, and keeps its fields', (_, scope, line) => {
    const { region, problems } = areaWith([LOWER], { notDrawn: [0] })

    renderAreas({ areas: [{ region: { ...region, scope }, problems }] })

    expect(screen.getByText(line)).toBeVisible()
    expect(heightField('From')).toHaveValue('0')
    expect(heightField('To')).toHaveValue('900')
  })

  it('says so only while that part is chosen', async () => {
    renderAreas({ areas: [areaWith([LOWER, UPPER], { notDrawn: [1] })] })
    const line = () => screen.queryByText(/so it is not drawn there/)

    expect(partButton(1)).toHaveAttribute('aria-pressed', 'true')
    expect(line()).not.toBeInTheDocument()

    await typingUser().click(partButton(2))

    expect(line()).toBeVisible()
  })
})

describe('the row of an area', () => {
  it('reads "not drawn" beside the name when no part of the area is drawn', () => {
    const lost = areaWith([onWalls(LOST), onWalls(LOST)], { notDrawn: [0, 1] })
    const partly = areaWith([LOWER, onWalls(LOST)], { id: 'rail', name: 'Rail', notDrawn: [1] })

    renderAreas({ areas: [lost, partly] })

    expect(areaRow('Dado')).toHaveTextContent(/Dado.*not drawn/)
    expect(areaRow('Rail')).not.toHaveTextContent('not drawn')
  })

  it('does not read "not drawn" while one of its chosen walls still draws it', () => {
    renderAreas({ areas: [areaWith([onWalls(LOST, NORTH)], { notDrawn: [0] })] })

    expect(areaRow('Dado')).not.toHaveTextContent('not drawn')
  })
})
