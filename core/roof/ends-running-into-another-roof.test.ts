import { describe, expect, it } from 'vitest'
import { roofEndsOnFloor } from '../index'
import type { Roof } from '../model/roof'
import { hip, raised, withSides } from './ends-joining-another-roof-test-support'
import { sampleFloor } from './joined-roof-samples-test-support'

const house = (): Roof => hip('house', [0, 0, 12000, 6000])
const wing = (): Roof => hip('wing', [4000, -3000, 8000, 5400])

interface Ends {
  runningIn: string[]
  joined: string[]
}

function endsOf(roof: Roof, others: Roof[]): Ends {
  const { runningIn, joined } = roofEndsOnFloor(
    roof,
    sampleFloor('ground', 0, { roofs: [roof, ...others] }),
  )
  return { runningIn: [...runningIn], joined: [...joined] }
}

describe('the ends of a roof on its floor', () => {
  it.each<{ name: string; roof: Roof; other: Roof; ends: Ends }>([
    {
      name: 'both run in and join where a gable would stand on the other roof',
      roof: wing(),
      other: house(),
      ends: { runningIn: ['north'], joined: ['north'] },
    },
    {
      name: 'run in but do not join where the other roof hides them',
      roof: wing(),
      other: { ...house(), pitch: 3 },
      ends: { runningIn: ['north'], joined: [] },
    },
    {
      name: 'run in but do not join where the plate is above the other roof',
      roof: raised(wing(), 1200),
      other: house(),
      ends: { runningIn: ['north'], joined: [] },
    },
    {
      name: 'do not run in where they stop short of the middle of the other roof',
      roof: hip('wing', [4000, -3000, 8000, 2900]),
      other: house(),
      ends: { runningIn: [], joined: [] },
    },
    {
      name: 'do not run in where the other roof runs into this larger one',
      roof: house(),
      other: wing(),
      ends: { runningIn: [], joined: [] },
    },
    {
      name: 'do not run in where they stand against a wall',
      roof: withSides(wing(), { north: 'abutting' }),
      other: house(),
      ends: { runningIn: [], joined: [] },
    },
  ])('$name', ({ roof, other, ends }) => {
    expect(endsOf(roof, [other])).toEqual(ends)
  })

  it('are none for a roof that the floor does not hold', () => {
    const { runningIn, joined } = roofEndsOnFloor(
      wing(),
      sampleFloor('ground', 0, { roofs: [house()] }),
    )

    expect([...runningIn, ...joined]).toEqual([])
  })
})
