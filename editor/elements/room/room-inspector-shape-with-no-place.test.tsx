import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { installFakeClock } from '../../plan/live-field-test-support'
import { button } from '../../plan/room-finish-section-test-support'
import { click, onlyRegion, regionsOf } from './room-inspector-areas-test-support'
import {
  bandOf,
  IN_THE_SLIVER,
  IN_THE_THIN_ROOM,
  renderOnCeilingAreas,
  sliverHouse,
} from './room-inspector-ceiling-areas-test-support'

installFakeClock()

const NO_PLACE = 'The walls here leave no place for this shape.'

async function openShapesInTheSliverHouse(at = IN_THE_SLIVER) {
  const rendered = await renderOnCeilingAreas(sliverHouse(), at)
  await click(button('Add an area'))
  return rendered
}

const entry = (label: string) => screen.getByRole('menuitem', { name: new RegExp(`^${label}`) })

describe('a shape that the walls of a room leave no place for', () => {
  it('is unavailable in the menu with the reason, and "Border" is not', async () => {
    await openShapesInTheSliverHouse()

    expect(entry('Divide the ceiling')).toHaveAttribute('aria-disabled', 'true')
    expect(entry('Divide the ceiling')).toBeEnabled()
    expect(entry('Divide the ceiling')).toHaveAccessibleDescription(NO_PLACE)
    expect(entry('Border')).not.toHaveAttribute('aria-disabled')
    expect(entry('Border')).not.toHaveAccessibleDescription()
  })

  it.each([
    { room: 'the sliver between the walls', at: IN_THE_SLIVER },
    { room: 'the thin room beside it', at: IN_THE_THIN_ROOM },
  ])('leaves no place for a panel in $room', async ({ at }) => {
    await openShapesInTheSliverHouse(at)

    expect(entry('Panel')).toHaveAttribute('aria-disabled', 'true')
    expect(entry('Panel')).toHaveAccessibleDescription(NO_PLACE)
  })

  it('adds no area and leaves the menu open when it is pressed', async () => {
    const { current, session } = await openShapesInTheSliverHouse()

    await click(entry('Divide the ceiling'))

    expect(regionsOf(current())).toEqual([])
    expect(entry('Divide the ceiling')).toBeInTheDocument()

    await click(entry('Border'))

    expect(onlyRegion(current()).scope.kind).toBe('room')
    expect(bandOf(session).depthMm).toBe(450)
  })
})
