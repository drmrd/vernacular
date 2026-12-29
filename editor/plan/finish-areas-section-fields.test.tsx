import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { FaceRun, FinishRegionPart, HeightRef, WallFaceId } from '../../core'
import { press, textField, typeAndPause } from '../elements/live-inspector-test-support'
import {
  areaOf,
  bandOf,
  DADO_HEIGHT,
  EAST,
  LOST,
  NORTH,
  SOUTH,
  WEST,
} from './finish-areas-section-fixtures-test-support'
import { renderAreas, wallBox } from './finish-areas-section-test-support'
import { installFakeClock, typingUser } from './live-field-test-support'
import { button } from './room-finish-section-test-support'

installFakeClock()

const heightField = (label: 'From' | 'To') =>
  screen.getByRole<HTMLInputElement>('textbox', { name: label })
const reference = (label: 'From' | 'To') =>
  screen.getByRole('combobox', { name: new RegExp(`^${label}\\b`) })

const whole = (wall: WallFaceId) => ({ wallId: wall.wallId, side: wall.side })
const onWalls = (...walls: WallFaceId[]): FaceRun => ({ kind: 'faces', spans: walls.map(whole) })

function renderRun(run: FaceRun) {
  return renderAreas({ areas: [areaOf('dado', 'Dado', bandOf({ run }))] })
}

/** The run that the last update of the band holds, with its walls in the order of their ids. */
function sentRun(calls: readonly (readonly [string, { parts?: readonly FinishRegionPart[] }])[]) {
  const part = calls.at(-1)?.[1].parts?.[0]
  if (part?.kind !== 'band') throw new Error('no band was sent')
  const byWall = (walls: readonly WallFaceId[]) =>
    [...walls].sort((a, b) => a.wallId.localeCompare(b.wallId))
  return part.run.kind === 'all'
    ? { kind: 'all', except: byWall(part.run.except ?? []) }
    : { kind: 'faces', spans: byWall(part.run.spans) }
}

describe('the name of the chosen area', () => {
  it('is renamed in its own field', async () => {
    const { onUpdate } = renderAreas()

    await typeAndPause(textField('Name'), 'Chair rail')
    await press('{Enter}')

    expect(onUpdate).toHaveBeenLastCalledWith('dado', { name: 'Chair rail' })
  })
})

describe('the heights of a band', () => {
  it('shows where the band starts and ends and what each height is measured from', () => {
    renderAreas()

    expect(heightField('From')).toHaveValue('0')
    expect(heightField('To')).toHaveValue('900')
    expect(reference('From')).toHaveDisplayValue('above the floor')
    expect(reference('To')).toHaveDisplayValue('above the floor')
  })

  it('sends the new height of a band', async () => {
    const { onUpdate } = renderAreas()

    await typeAndPause(heightField('To'), '1000')

    const parts = [bandOf({ top: { from: 'bottom', mm: 1000 } })]
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts })
  })

  it.each([
    ['below the ceiling', 'top'],
    ['from the middle', 'center'],
  ])(
    'measures a height %s and keeps its number in a scope with no known height',
    async (choice, from) => {
      const { onUpdate } = renderAreas()

      await typingUser().selectOptions(reference('To'), choice)

      expect(onUpdate.mock.calls.at(-1)?.[1].parts?.[0]).toMatchObject({
        top: { from, mm: DADO_HEIGHT.mm },
      })
    },
  )

  it.each<[string, HeightRef, HeightRef]>([
    ['from the middle', { from: 'bottom', mm: 900 }, { from: 'center', mm: -300 }],
    ['below the ceiling', { from: 'center', mm: -300 }, { from: 'top', mm: 1500 }],
    ['above the floor', { from: 'top', mm: 450 }, { from: 'bottom', mm: 1950 }],
  ])('keeps the place in a scope of 2400 on a switch to "%s"', async (choice, top, measured) => {
    const areas = [areaOf('dado', 'Dado', bandOf({ top }))]
    const { onUpdate } = renderAreas({ areas, scopeHeightMm: 2400 })

    await typingUser().selectOptions(reference('To'), choice)

    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts: [bandOf({ top: measured })] })
  })

  it('takes a value below zero for a place under the middle', async () => {
    const top = { from: 'center', mm: 0 } as const
    const { onUpdate } = renderAreas({ areas: [areaOf('dado', 'Dado', bandOf({ top }))] })

    await typeAndPause(heightField('To'), '-150')

    const parts = [bandOf({ top: { from: 'center', mm: -150 } })]
    expect(onUpdate).toHaveBeenLastCalledWith('dado', { parts })
  })
})

describe('the walls of a band', () => {
  it('lists the walls of the room in order, all checked under "All walls"', () => {
    renderAreas()

    const names = ['South wall', 'East wall', 'North wall', 'West wall']
    expect(screen.getAllByRole('checkbox')).toEqual(names.map(wallBox))
    names.forEach((name) => expect(wallBox(name)).toBeChecked())
    expect(button('All walls')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Chosen walls')).toHaveAttribute('aria-pressed', 'false')
  })

  it('leaves a cleared wall out of "All walls"', async () => {
    const { onUpdate } = renderAreas()

    await typingUser().click(wallBox('South wall'))

    expect(sentRun(onUpdate.mock.calls)).toEqual({ kind: 'all', except: [SOUTH] })
  })

  it('stores a checked wall of "Chosen walls" as a span with no ends', async () => {
    const { onUpdate } = renderRun(onWalls(EAST))
    expect(wallBox('North wall')).not.toBeChecked()

    await typingUser().click(wallBox('North wall'))

    expect(sentRun(onUpdate.mock.calls)).toStrictEqual({
      kind: 'faces',
      spans: [whole(EAST), whole(NORTH)],
    })
  })

  it('keeps the covered walls on a switch to "Chosen walls"', async () => {
    const { onUpdate } = renderRun({ kind: 'all', except: [SOUTH] })

    await typingUser().click(button('Chosen walls'))

    const spans = [whole(EAST), whole(NORTH), whole(WEST)]
    expect(sentRun(onUpdate.mock.calls)).toStrictEqual({ kind: 'faces', spans })
  })

  it('keeps the covered walls on a switch to "All walls"', async () => {
    const { onUpdate } = renderRun(onWalls(EAST, NORTH))

    await typingUser().click(button('All walls'))

    expect(sentRun(onUpdate.mock.calls)).toEqual({ kind: 'all', except: [SOUTH, WEST] })
  })

  it('checks every wall on a switch to "Chosen walls" from a run on none of them', async () => {
    const { onUpdate } = renderRun({ kind: 'all', except: [SOUTH, EAST, NORTH, WEST] })

    await typingUser().click(button('Chosen walls'))

    const spans = [whole(EAST), whole(NORTH), whole(SOUTH), whole(WEST)]
    expect(sentRun(onUpdate.mock.calls)).toStrictEqual({ kind: 'faces', spans })
  })

  it('leaves no wall out on a switch to "All walls" from a run on none of them', async () => {
    const { onUpdate } = renderRun(onWalls(LOST))

    await typingUser().click(button('All walls'))

    expect(sentRun(onUpdate.mock.calls)).toEqual({ kind: 'all', except: [] })
  })

  it.each<[string, FaceRun]>([
    ['Chosen walls', onWalls(EAST)],
    ['All walls', { kind: 'all', except: [SOUTH, NORTH, WEST] }],
  ])('keeps the last wall of "%s" checked', async (_, run) => {
    const { onUpdate } = renderRun(run)

    await typingUser().click(wallBox('East wall'))

    expect(wallBox('East wall')).toBeChecked()
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('points at the wall whose row has the focus, until the focus leaves the list', async () => {
    const { onPointAtWall } = renderAreas()

    wallBox('East wall').focus()
    expect(onPointAtWall).toHaveBeenLastCalledWith(EAST)

    button('Add an area').focus()
    expect(onPointAtWall).toHaveBeenLastCalledWith(null)
  })

  it('points at the wall under the pointer, until the pointer leaves it', async () => {
    const { onPointAtWall } = renderAreas()
    const user = typingUser()

    await user.hover(wallBox('North wall'))
    expect(onPointAtWall).toHaveBeenLastCalledWith(NORTH)

    await user.unhover(wallBox('North wall'))
    expect(onPointAtWall).toHaveBeenLastCalledWith(null)
  })
})
