import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { projectWithBays } from '../commands/handlers/bay-commands-test-support'
import { facetsLosingPaint } from './bay-facet-paint'
import { both, BRICK, CREAM, facetPaint, SAGE } from './bay-facet-paint-test-support'
import { sampleBay, sampleBowBay } from './bay-test-support'

/** A project whose ground floor holds the bays, with the paint. */
function painted(bays: Bay[], paint: Project['paint']): Project {
  const project = projectWithBays({ ground: bays })
  project.paint = paint
  return project
}

/** The count for a bow window of five facets, `bay-1`, with the paint, that becomes a box bay. */
function lostFromABowOfFive(paint: Project['paint']): number {
  const bow = sampleBowBay()
  return facetsLosingPaint(painted([bow], paint), bow, 'box-bay')
}

const BOW_PAINT = facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK), both(CREAM)])

const BOW_OF_FIVE_CASES = [
  {
    painted: 'one color on every facet',
    facets: [both(SAGE), both(SAGE), both(SAGE), both(SAGE), both(SAGE)],
    lost: 0,
  },
  {
    painted: 'cream beside a sage middle and on both ends',
    facets: [both(CREAM), both(CREAM), both(SAGE), both(CREAM), both(CREAM)],
    lost: 2,
  },
  {
    painted: 'sage on both sides of a bare middle',
    facets: [undefined, both(SAGE), undefined, both(SAGE)],
    lost: 2,
  },
  {
    painted: 'the first, middle, and last alone',
    facets: [both(SAGE), undefined, both(CREAM), undefined, both(BRICK)],
    lost: 0,
  },
  { painted: 'both faces of the second alone', facets: [undefined, both(SAGE)], lost: 1 },
]

describe('the facets of a bow window of five that lose their paint as a box bay', () => {
  it.each(BOW_OF_FIVE_CASES)('counts $lost with $painted', ({ facets, lost }) => {
    expect(lostFromABowOfFive(facetPaint('bay-1', facets))).toBe(lost)
  })

  it('counts a face that the front shows on its other face only', () => {
    const paint = facetPaint('bay-1', [undefined, { left: SAGE }, { right: SAGE }])

    expect(lostFromABowOfFive(paint)).toBe(1)
  })

  it('takes two equal treatments that are separate objects for the same paint', () => {
    const paint = facetPaint('bay-1', [
      undefined,
      both(structuredClone(SAGE)),
      both(SAGE),
      both(structuredClone(SAGE)),
    ])

    expect(lostFromABowOfFive(paint)).toBe(0)
  })
})

describe('the facets that lose their paint in other type changes', () => {
  it('counts the one of the two middle facets of a bow of six that the front does not show', () => {
    const bow = sampleBowBay({ segments: 6 })
    const paint = facetPaint('bay-1', [undefined, undefined, both(SAGE), both(CREAM)])

    expect(facetsLosingPaint(painted([bow], paint), bow, 'box-bay')).toBe(1)
  })

  it('counts none when the front of a new bow of five shows every color of the old front', () => {
    const bow = sampleBowBay({ segments: 7 })
    const paint = facetPaint('bay-1', [
      undefined,
      both(SAGE),
      both(BRICK),
      both(CREAM),
      both(SAGE),
      both(BRICK),
    ])

    expect(facetsLosingPaint(painted([bow], paint), bow, 'bow-window')).toBe(0)
  })

  it.each(['bow-window', 'box-bay'])('counts none when a canted bay becomes a %s', (type) => {
    const canted = sampleBay()
    const paint = facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK)])

    expect(facetsLosingPaint(painted([canted], paint), canted, type)).toBe(0)
  })
})

describe('the count of facets that lose their paint in a project', () => {
  it('counts none in a project with no paint', () => {
    expect(lostFromABowOfFive(undefined)).toBe(0)
  })

  it('does not count the paint of another bay', () => {
    const bow = sampleBowBay({ id: 'b1' })
    const other = sampleBowBay({ id: 'b10', position: 1500 })
    const project = painted([bow, other], facetPaint('b10', [undefined, both(SAGE), both(CREAM)]))

    expect(facetsLosingPaint(project, bow, 'box-bay')).toBe(0)
  })

  it('counts none when another bay, on another floor, has the same id', () => {
    const bow = sampleBowBay()
    const project = projectWithBays({ ground: [bow], upper: [sampleBowBay()] })
    project.paint = facetPaint('bay-1', [
      both(SAGE),
      both(CREAM),
      both(BRICK),
      both(CREAM),
      both(SAGE),
    ])

    expect(facetsLosingPaint(project, bow, 'box-bay')).toBe(0)
  })

  it('leaves the project as it was', () => {
    const bow = sampleBowBay()
    const project = painted([bow], BOW_PAINT)
    const copy = structuredClone(project)

    expect(facetsLosingPaint(project, bow, 'box-bay')).toBe(2)
    expect(project).toEqual(copy)
  })
})
