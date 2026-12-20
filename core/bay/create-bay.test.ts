import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { createBay } from './create-bay'

const WINDOW_SETTING = { type: 'double-hung-window', height: 1500, sillHeight: 600 }
const GLAZING = { ...WINDOW_SETTING, jamb: 150 }

function onTheSouthWall(overrides: Partial<Parameters<typeof createBay>[0]> = {}): Bay {
  return createBay({
    id: 'bay-1',
    hostWallId: 'south',
    position: 4000,
    side: 'negative',
    ...overrides,
  })
}

describe('creating a bay on a wall', () => {
  it('takes the canted bay at 45 degrees when no type is named', () => {
    expect(onTheSouthWall()).toEqual({
      id: 'bay-1',
      type: 'canted-bay',
      hostWallId: 'south',
      position: 4000,
      side: 'negative',
      width: 2400,
      depth: 600,
      sideAngle: 45,
      glazing: GLAZING,
      facets: [{ window: WINDOW_SETTING }, { window: WINDOW_SETTING }, { window: WINDOW_SETTING }],
    })
  })

  it('applies the values of a named preset', () => {
    const bay = onTheSouthWall({ type: 'canted-bay', preset: 'degrees-30' })

    expect([bay.width, bay.depth, bay.sideAngle]).toEqual([2400, 450, 30])
  })

  it('marks an oriel preset as standing on brackets', () => {
    const bay = onTheSouthWall({ type: 'canted-bay', preset: 'oriel' })

    expect([bay.width, bay.depth, bay.sideAngle, bay.support]).toEqual([1800, 450, 45, 'bracket'])
  })

  it('leaves the side angle and the support out of a box bay on the ground', () => {
    const bay = onTheSouthWall({ type: 'box-bay', preset: 'on-the-ground' })

    expect(bay).toMatchObject({ type: 'box-bay', width: 1800, depth: 450 })
    expect(bay).not.toHaveProperty('sideAngle')
    expect(bay).not.toHaveProperty('support')
  })

  it('gives a box bay three facets that each hold the default window', () => {
    const bay = onTheSouthWall({ type: 'box-bay' })

    expect(bay.facets).toEqual([
      { window: WINDOW_SETTING },
      { window: WINDOW_SETTING },
      { window: WINDOW_SETTING },
    ])
  })

  it('gives each facet its own copy of the default window', () => {
    const bay = onTheSouthWall()
    const [first, second] = bay.facets ?? []

    expect(first?.window).not.toBe(second?.window)
    expect(first?.window).not.toBe(bay.glazing)
    expect(bay.glazing).toEqual(GLAZING)
  })

  it('gives each bay an id of its own when none is passed', () => {
    const first = createBay({ hostWallId: 'south', position: 4000, side: 'negative' })
    const second = createBay({ hostWallId: 'south', position: 4000, side: 'negative' })

    expect(first.id).not.toBe('')
    expect(first.id).not.toBe(second.id)
  })

  it('refuses a type that the registry does not hold, naming it', () => {
    expect(() => onTheSouthWall({ type: 'hexagon-bay' })).toThrow(/hexagon-bay/)
  })

  it('refuses a preset that the type does not offer, naming it', () => {
    expect(() => onTheSouthWall({ type: 'box-bay', preset: 'degrees-45' })).toThrow(/degrees-45/)
  })
})
