import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { AlongRef, FaceSpan, FinishRegionPart, WallFaceId } from '../../core'
import { typeAndPause } from '../elements/live-inspector-test-support'
import { areaOf, bandOf, EAST, SOUTH, WALLS } from './finish-areas-section-fixtures-test-support'
import { renderAreas } from './finish-areas-section-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'

installFakeClock()

type Side = WallFaceId['side']
type Anchor = AlongRef['from']

const along = (from: Anchor, mm: number): AlongRef => ({ from, mm })
const MIDDLE_PANEL = { from: along('center', -600), to: along('center', 600) }

/** An area on a stretch of the south wall and on the whole east wall, each seen from one side. */
function renderStretch(side: Side, ends: Pick<FaceSpan, 'from' | 'to'> = MIDDLE_PANEL) {
  const spans = [
    { ...SOUTH, side, ...ends },
    { ...EAST, side },
  ]
  const run = { kind: 'faces' as const, spans }
  const walls = WALLS.map(({ face, name }) => ({ face: { ...face, side }, name }))
  return renderAreas({ areas: [areaOf('dado', 'Dado', bandOf({ run }))], walls })
}

const distance = (label: 'from' | 'to') =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `South wall, ${label}` })
const reference = (label: 'from' | 'to') =>
  screen.getByRole<HTMLSelectElement>('combobox', {
    name: new RegExp(`^South wall, ${label}\\b`),
  })

/** What the two ends of the stretch read, as a number with what it is measured from. */
function shownEnds(): string[] {
  return (['from', 'to'] as const).map((label) => {
    const chosen = reference(label).selectedOptions[0]?.textContent
    return `${distance(label).value} ${chosen ?? ''}`
  })
}

type Update = readonly [string, { parts?: readonly FinishRegionPart[] }]

/** The two ends that the last update stores for the south wall. */
function sentEnds(calls: readonly Update[]): (AlongRef | undefined)[] {
  const part = calls.at(-1)?.[1].parts?.[0]
  if (part?.kind !== 'band' || part.run.kind !== 'faces') throw new Error('no walls were sent')
  const south = part.run.spans.find((span) => span.wallId === SOUTH.wallId)
  return [south?.from, south?.to]
}

describe('the stretch of a chosen wall', () => {
  it('has a "From" and a "To" along the wall under the name of the wall', () => {
    renderStretch('left')

    for (const label of ['from', 'to'] as const) {
      expect(distance(label)).toBeInTheDocument()
      expect(screen.getByText(`South wall, ${label}`)).toBeVisible()
      const offered = Array.from(reference(label).options, (option) => option.textContent)
      expect(offered).toEqual(
        expect.arrayContaining(['from the left', 'from the right', 'from the middle']),
      )
    }
  })

  it.each<[Side, string, string]>([
    ['left', '450 from the left', '300 from the right'],
    ['right', '300 from the left', '450 from the right'],
  ])('reads the ends of a %s side as a person who faces it sees them', (side, first, second) => {
    renderStretch(side, { from: along('start', 300), to: along('end', 450) })

    expect(shownEnds()).toEqual([first, second])
  })

  it.each<{ side: Side; choice: string; changed: 'from' | 'to'; stored: Anchor[] }>([
    { side: 'left', choice: 'from the left', changed: 'to', stored: ['center', 'end'] },
    { side: 'right', choice: 'from the left', changed: 'from', stored: ['start', 'center'] },
    { side: 'left', choice: 'from the right', changed: 'to', stored: ['center', 'start'] },
    { side: 'right', choice: 'from the right', changed: 'from', stored: ['end', 'center'] },
  ])(
    'on a $side side stores "From" taken $choice as the stored "$changed" end',
    async ({ side, choice, stored }) => {
      const { onUpdate } = renderStretch(side)

      await typingUser().selectOptions(reference('from'), choice)

      expect(sentEnds(onUpdate.mock.calls).map((ref) => ref?.from)).toEqual(stored)
    },
  )

  it.each<[Side, string, string]>([
    ['left', '-200 from the middle', '600 from the middle'],
    ['right', '-600 from the middle', '200 from the middle'],
  ])('shows the places from the middle of a %s side', (side, first, second) => {
    renderStretch(side, { from: along('center', -600), to: along('center', 200) })

    expect(shownEnds()).toEqual([first, second])
  })

  it.each<[Side, number, number]>([
    ['left', -600, 200],
    ['right', -200, 600],
  ])(
    'stores "From" typed to the left of the middle of a %s side as %d to %d',
    async (side, fromMm, toMm) => {
      const { onUpdate } = renderStretch(side)

      await typeAndPause(distance('from'), '-200')

      expect(sentEnds(onUpdate.mock.calls)).toEqual([
        along('center', fromMm),
        along('center', toMm),
      ])
    },
  )
})
