import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { typeAndPause } from '../live-inspector-test-support'
import { click } from '../room/room-inspector-areas-test-support'
import {
  addShape,
  chooseAnArea,
  renderWalls,
  roomWithAFourMeterSouthWall,
} from './wall-inspector-areas-test-support'

installFakeClock()

type Side = 'left' | 'right'
type End = 'from' | 'to'

/** The south wall clicked on its face toward the room, with a new area of the shape. */
async function addedOnTheSouthWall(shape: string, side: Side = 'left') {
  const rendered = renderWalls(roomWithAFourMeterSouthWall(side === 'left' ? 'east' : 'west'))
  rendered.selectWall('south', { kind: 'wall-face', wallId: 'south', side })
  await chooseAnArea()
  await addShape(shape)
  return rendered
}

/** A wainscot, changed to chosen walls, so that each wall has a whole stretch with fields. */
async function onChosenWalls(side: Side = 'left') {
  await addedOnTheSouthWall('Wainscot', side)
  await click(screen.getByRole('button', { name: 'Chosen walls' }))
}

const distance = (end: End) =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `South wall, ${end}` })
const reference = (end: End) =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: new RegExp(`^South wall, ${end}\\b`) })

/** What the two ends of the stretch on the south wall read. */
function shownEnds(): string[] {
  return (['from', 'to'] as const).map((end) => {
    return `${distance(end).value} ${reference(end).selectedOptions[0]?.textContent ?? ''}`
  })
}

async function measureFrom(end: End, choice: string): Promise<void> {
  await typingUser().selectOptions(reference(end), choice)
}

const oneWallList = () => screen.queryByRole('combobox', { name: 'Wall' })

describe.each<Side>(['left', 'right'])(
  'an accent panel on the %s side of a 4000 mm wall, measured from elsewhere',
  (side) => {
    const PANEL = ['-600 from the middle', '600 from the middle'] as const

    it.each<[End, string, string]>([
      ['from', 'from the left', '1400 from the left'],
      ['from', 'from the right', '2600 from the right'],
      ['to', 'from the left', '2600 from the left'],
      ['to', 'from the right', '1400 from the right'],
    ])('keeps the place of "%s" taken %s', async (end, choice, shown) => {
      await addedOnTheSouthWall('Accent panel', side)
      expect(shownEnds()).toEqual(PANEL)

      await measureFrom(end, choice)

      expect(shownEnds()).toEqual(end === 'from' ? [shown, PANEL[1]] : [PANEL[0], shown])
    })
  },
)

describe('a whole chosen wall of 4000 mm, measured from elsewhere', () => {
  const WHOLE = ['0 from the left', '0 from the right'] as const

  it.each<[End, string, string]>([
    ['from', 'from the right', '4000 from the right'],
    ['from', 'from the middle', '-2000 from the middle'],
    ['to', 'from the left', '4000 from the left'],
    ['to', 'from the middle', '2000 from the middle'],
  ])('keeps the place of "%s" taken %s', async (end, choice, shown) => {
    await onChosenWalls()
    expect(shownEnds()).toEqual(WHOLE)

    await measureFrom(end, choice)

    expect(shownEnds()).toEqual(end === 'from' ? [shown, WHOLE[1]] : [WHOLE[0], shown])
  })
})

describe('an end of a stretch typed back to 0', () => {
  it.each<End>(['from', 'to'])(
    'keeps a wrap around the corners on its one wall after "%s" was moved',
    async (end) => {
      await addedOnTheSouthWall('Wrap around the corners')
      await typeAndPause(distance(end), '100')
      expect(oneWallList()).not.toBeInTheDocument()

      await typeAndPause(distance(end), '0')

      expect(oneWallList()).toBeInTheDocument()
    },
  )

  it.each<End>(['from', 'to'])(
    'keeps a whole chosen wall on the checklist after "%s" was moved',
    async (end) => {
      await onChosenWalls()
      for (const name of ['East wall', 'North wall', 'West wall']) {
        await click(screen.getByRole('checkbox', { name }))
      }
      await typeAndPause(distance(end), '100')

      await typeAndPause(distance(end), '0')

      expect(screen.getByRole('checkbox', { name: 'South wall' })).toBeChecked()
      expect(oneWallList()).not.toBeInTheDocument()
    },
  )
})
