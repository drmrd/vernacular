import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MAX_BOW_SEGMENTS, type Project } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import { expectInOrder } from '../../plan/document-order-test-support'
import { scopeOption } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import {
  CLAD_STORY,
  FRONT,
  LEFT,
  NEIGHBOR_ROOM,
  RIGHT,
  STORY,
  drawWalls,
  facetOption,
  outsideOf,
  patterns,
  press,
  renderSection,
} from './bay-finish-section-test-support'

afterEach(cleanup)

const SHINGLES = claddingOf('shingle-siding', 180)
const STUCCO = claddingOf('stucco')
const CLAPBOARD = claddingOf('clapboard')
const SHINGLED_FRONT = paintOf([STORY, CLAPBOARD], [outsideOf(FRONT), SHINGLES])
const ALL_SHINGLED = paintOf(
  [STORY, CLAPBOARD],
  [outsideOf(RIGHT), SHINGLES],
  [outsideOf(FRONT), SHINGLES],
  [outsideOf(LEFT), SHINGLES],
)

const applyButton = () => screen.getByRole('button', { name: 'Apply finish to all facets' })

/** The section under "This facet" with this facet shown. */
async function renderFacet(name: string, paint?: Project['paint'], bay = southBay()) {
  const section = renderSection(bay, paint)
  await press(scopeOption('This facet'))
  await press(facetOption(name))
  return { ...section, paint: () => section.session.getProject().paint }
}

describe('"Apply finish to all facets"', () => {
  it('gives every facet a copy of the cladding shown, as one undo step', async () => {
    const { session, paint, undo } = await renderFacet('Front', SHINGLED_FRONT)
    expectInOrder([screen.getByRole('button', { name: "Use the story's cladding" }), applyButton()])

    await press(applyButton())

    expect(paint()).toEqual(ALL_SHINGLED)
    expect(applyButton()).toBeDisabled()
    undo()
    expect(paint()).toEqual(SHINGLED_FRONT)
    expect(session.canUndo()).toBe(false)
  })

  it('takes their own cladding off the others while the facet shown has none', async () => {
    const { paint } = await renderFacet(
      'Front',
      paintOf([STORY, CLAPBOARD], [outsideOf(LEFT), STUCCO]),
    )

    await press(applyButton())

    expect(paint()).toEqual(paintOf([STORY, CLAPBOARD]))
  })

  it.each([
    { when: 'no facet has a cladding of its own', paint: CLAD_STORY },
    { when: 'every facet has the same one', paint: ALL_SHINGLED },
  ])('is disabled when $when', async ({ paint }) => {
    await renderFacet('Front', paint)

    expect(applyButton()).toBeDisabled()
  })

  it('reaches a facet that has no outdoor face now', async () => {
    const { session, paint } = await renderFacet('Front', SHINGLED_FRONT)
    drawWalls(session, NEIGHBOR_ROOM)

    await press(applyButton())

    expect(paint()).toEqual(ALL_SHINGLED)
  })

  it('writes the nine facets of the widest bow in one step', async () => {
    const bow = sampleBowBay({ side: 'negative', segments: MAX_BOW_SEGMENTS })
    const one = paintOf([outsideOf(0), SHINGLES])
    const { session, stored, undo } = await renderFacet('Facet 9', one, bow)

    await press(applyButton())

    const all = Array.from({ length: MAX_BOW_SEGMENTS }, (_, index) => outsideOf(index))
    expect(stored()).toEqual(
      patterns(...all.map((surface): [typeof surface, string] => [surface, 'shingle-siding'])),
    )
    undo()
    expect(stored()).toEqual(patterns([outsideOf(0), 'shingle-siding']))
    expect(session.canUndo()).toBe(false)
  })

  it('stands beside the window button under "This facet", and is gone under "This story"', async () => {
    await renderFacet('Front')
    expect(applyButton()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply to all facets' })).toBeInTheDocument()

    await press(scopeOption('This story'))

    expect(
      screen.queryByRole('button', { name: 'Apply finish to all facets' }),
    ).not.toBeInTheDocument()
  })
})
