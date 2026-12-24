import { describe, expect, it } from 'vitest'
import * as core from '../../core'
import { createFloor, type Floor } from '../../core'
import { ordinalLabel, planBasement, planUpperFloor, type PlannedFloor } from './floor-placement'

type PlanFromFloors = (floors: readonly Floor[]) => PlannedFloor

const planUpper = planUpperFloor as unknown as PlanFromFloors
const planBelow = planBasement as unknown as PlanFromFloors

function story(elevation: number, defaultCeilingHeight = 2438): Floor {
  return createFloor('Story', { elevation, defaultCeilingHeight })
}

describe('ordinalLabel', () => {
  it('labels small cardinals with their English ordinal suffix', () => {
    expect(ordinalLabel(1)).toBe('1st')
    expect(ordinalLabel(2)).toBe('2nd')
    expect(ordinalLabel(3)).toBe('3rd')
    expect(ordinalLabel(4)).toBe('4th')
  })

  it('uses "th" for the eleven-through-thirteen teens regardless of last digit', () => {
    expect(ordinalLabel(11)).toBe('11th')
    expect(ordinalLabel(12)).toBe('12th')
    expect(ordinalLabel(13)).toBe('13th')
    expect(ordinalLabel(111)).toBe('111th')
    expect(ordinalLabel(112)).toBe('112th')
    expect(ordinalLabel(113)).toBe('113th')
  })

  it('resumes the st/nd/rd pattern past the teens', () => {
    expect(ordinalLabel(21)).toBe('21st')
    expect(ordinalLabel(22)).toBe('22nd')
    expect(ordinalLabel(23)).toBe('23rd')
    expect(ordinalLabel(101)).toBe('101st')
  })
})

describe('planUpperFloor', () => {
  it('names the first floor above the ground "2nd Floor" and stands it on a 250 mm structure', () => {
    expect(planUpper([story(0)])).toEqual({ name: '2nd Floor', elevation: 2688 })
  })

  it('keeps counting upward and stacks above the highest existing floor', () => {
    expect(planUpper([story(0), story(2688)])).toEqual({ name: '3rd Floor', elevation: 5376 })
  })

  it('ignores basements when numbering and placing the next upper floor', () => {
    expect(planUpper([story(-2688), story(0)])).toEqual({ name: '2nd Floor', elevation: 2688 })
  })

  it('stands the new floor on the ceiling of a story that was spaced further apart', () => {
    expect(planUpper([story(0), story(3000)]).elevation).toBe(5688)
  })

  it('clears a 3048 mm ceiling', () => {
    expect(planUpper([story(0, 3048)]).elevation).toBe(3298)
  })

  it.each([
    { listed: 'first', floors: [story(0, 3048), story(0, 2438)] },
    { listed: 'second', floors: [story(0, 2438), story(0, 3048)] },
  ])('clears the taller of two top ceilings when it is listed $listed', ({ floors }) => {
    expect(planUpper(floors).elevation).toBe(3298)
  })

  it('clears a lower ceiling that reaches past the top floor', () => {
    expect(planUpper([story(0, 6000), story(3000)]).elevation).toBe(6250)
  })
})

describe('planBasement', () => {
  it('ends the default ceiling of the "Basement" 250 mm under the lowest floor', () => {
    const { defaultCeilingHeight } = createFloor('Basement')

    expect(planBelow([story(0)])).toEqual({
      name: 'Basement',
      elevation: -(defaultCeilingHeight + 250),
    })
  })

  it('does not take the height of the basement from the ceiling above it', () => {
    expect(planBelow([story(0, 3048)]).elevation).toBe(-2688)
  })

  it('names the next level down "Sub-basement" and drops it a further story', () => {
    expect(planBelow([story(0), story(-2688)])).toEqual({
      name: 'Sub-basement',
      elevation: -5376,
    })
  })

  it('prefixes each additional level downward with another "Sub-"', () => {
    expect(planBelow([story(0), story(-2688), story(-5376)])).toEqual({
      name: 'Sub-sub-basement',
      elevation: -8064,
    })
  })
})

describe('the public surface of core', () => {
  it('offers no fixed floor-to-floor height', () => {
    expect(core).not.toHaveProperty('DEFAULT_FLOOR_TO_FLOOR_MM')
  })
})
