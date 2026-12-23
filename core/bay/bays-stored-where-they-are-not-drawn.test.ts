import { describe, expect, it } from 'vitest'
import { createOpening } from '../model/factories'
import type { Floor, Opening } from '../model/types'
import { expandBays } from './bay-expansion'
import { houseFloor, houseWall, southBay } from './bay-house-test-support'

/** A door on the south wall from `from` to `to` millimeters along it. */
function doorFrom(from: number, to: number): Opening {
  return createOpening({
    id: 'door-1',
    type: 'door',
    hostWallId: 'south',
    position: (from + to) / 2,
    width: to - from,
  })
}

describe('expandBays for two bays of a file that overlap on a wall of 8000 where neither slides', () => {
  // Each bay is 2400 wide. Bay a stands from 1800 to 4200, bay b from 2800 to 5200, and bay c from
  // 4200 to 6600, so a and c touch and b overlaps both.
  const bayA = southBay({ id: 'bay-a', position: 3000 })
  const bayB = southBay({ id: 'bay-b', position: 4000 })
  const bayC = southBay({ id: 'bay-c', position: 5400 })

  it.each([
    { order: 'a then b', bays: [bayA, bayB], setAside: ['bay-b'], stretches: [[1800, 4200]] },
    { order: 'b then a', bays: [bayB, bayA], setAside: ['bay-a'], stretches: [[2800, 5200]] },
    {
      order: 'a then c, which touch',
      bays: [bayA, bayC],
      setAside: [],
      stretches: [
        [1800, 4200],
        [4200, 6600],
      ],
    },
  ])('sets aside the later bay and keeps the earlier one: $order', (kase) => {
    const { bays, setAside, stretches } = kase

    const expansion = expandBays(houseFloor(bays))

    expect(expansion.setAsideBayIds).toEqual(setAside)
    expect(expansion.openStretches.get('south')).toEqual(
      stretches.map(([from, to]) => ({ from, to })),
    )
    expect(expansion.walls).toHaveLength(3 * stretches.length)
  })
})

describe('expandBays for a bay of a file that stands on an opening where it does not slide', () => {
  // The bay stands from 2800 to 5200 on a wall of 8000.
  it.each([
    { label: 'across the middle of it', door: doorFrom(3550, 4450), setAside: ['bay-1'] },
    { label: 'across its west end by 1 mm', door: doorFrom(2000, 2801), setAside: ['bay-1'] },
    { label: 'touching its east end', door: doorFrom(5200, 6100), setAside: [] },
    { label: 'touching its west end', door: doorFrom(2000, 2800), setAside: [] },
  ])('sets it aside or keeps it for a door $label', ({ door, setAside }) => {
    const floor: Floor = { ...houseFloor([southBay()]), openings: [door] }

    const { setAsideBayIds, walls } = expandBays(floor)

    expect(setAsideBayIds).toEqual(setAside)
    expect(walls).toHaveLength(setAside.length === 0 ? 3 : 0)
  })
})

describe('expandBays for a bay and an opening that was stored past the end of a shortened wall', () => {
  // The south wall is 5000 long with a thickness of 150, so the bay, 2400 wide, slides back to
  // stand from 2450 to 4850. A door that is stored from 5550 to 6450 is drawn kept on the wall
  // and as wide as it is, from 4100 to 5000 when it is 900 wide.
  function withDoor(widthMm: number): Floor {
    const floor = houseFloor([southBay()])
    const south = houseWall('south', { x: 0, y: 0 }, { x: 5000, y: 0 })
    const stored = createOpening({
      id: 'door-1',
      type: 'door',
      hostWallId: 'south',
      position: 6000,
      width: widthMm,
    })
    return {
      ...floor,
      walls: floor.walls.map((wall) => (wall.id === 'south' ? south : wall)),
      openings: [stored],
    }
  }

  it('sets the bay aside when the door, where it is drawn, overlaps the bay, where it is drawn', () => {
    const { setAsideBayIds, openStretches } = expandBays(withDoor(900))

    expect(setAsideBayIds).toEqual(['bay-1'])
    expect(openStretches.size).toBe(0)
  })

  it('keeps the bay when the door is drawn from 4850 to 5000, touching the bay', () => {
    const { setAsideBayIds, openStretches } = expandBays(withDoor(150))

    expect(setAsideBayIds).toEqual([])
    expect(openStretches.get('south')).toEqual([{ from: 2450, to: 4850 }])
  })
})
