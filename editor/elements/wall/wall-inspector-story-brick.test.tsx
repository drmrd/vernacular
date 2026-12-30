import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { exteriorRegionRef, type SurfaceRef } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseWithUpperFloor,
} from '../../../core/bay/bay-house-test-support'
import {
  bondOf,
  field,
  inSize,
  sizeList,
} from '../../paint/cladding-values-brick-size-test-support'
import { paintOf } from '../../paint/cladding-values-fixtures-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { scopeOption } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { typeAndPause } from '../live-inspector-test-support'
import { inspect, storyProject } from './wall-inspector-live-test-support'

afterEach(cleanup)

const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = story(HOUSE_FLOOR_ID)
const SOUTH_FACE = exteriorRegionRef('south', 'right')

const STORY_BOND = inSize(bondOf('brick-flemish-bond'), 'roman-1889')
const WALL_BOND = inSize(bondOf('brick-common-bond'), 'norman')

const press = async (name: string) => userEvent.setup().click(screen.getByRole('button', { name }))

describe('the story actions of the wall inspector with a brick bond', () => {
  it('apply the bond of this story to every story with the same brick', async () => {
    const project = { ...houseWithUpperFloor(), paint: paintOf([STORY, STORY_BOND]) }
    const { paint } = inspect('south', project)

    await userEvent.setup().click(scopeOption('This story'))
    await press('Apply to every story')

    expect(paint()).toStrictEqual(paintOf([STORY, STORY_BOND], [story(UPPER_FLOOR_ID), STORY_BOND]))
  })

  it("show the story's brick size again once a wall gives up its own bond", async () => {
    const own = paintOf([STORY, STORY_BOND], [SOUTH_FACE, WALL_BOND])
    const { paint } = inspect('south', { ...storyProject(), paint: own })
    expect(sizeList()).toHaveDisplayValue('Norman')

    await press("Use the story's cladding")

    expect(paint()).toStrictEqual(paintOf([STORY, STORY_BOND]))
    expect(sizeList()).toHaveDisplayValue('Roman, 1889')
  })
})

describe('a brick length typed for a wall that shows the bond of its story', () => {
  installFakeClock()

  it('gives the wall a bond of its own and keeps the focus in the same field', async () => {
    const project = { ...storyProject(), paint: paintOf([STORY, STORY_BOND]) }
    const { paint } = inspect('south', project)
    await typingUser().click(scopeOption('This wall'))
    const input = field('Brick length')

    await typeAndPause(input, '250')

    const own = { ...STORY_BOND, brick: { ...STORY_BOND.brick!, length: 250 } }
    expect(paint()).toStrictEqual(paintOf([STORY, STORY_BOND], [SOUTH_FACE, own]))
    expect(field('Brick length')).toBe(input)
    expect(input).toHaveFocus()
  })
})

describe('a joint refused on a wall with a bond of its own', () => {
  installFakeClock()

  it("gives way to the story's joint, also when the wall had the same bond and joint", async () => {
    const story = inSize(bondOf('brick-flemish-bond'), 'modular')
    const own = inSize(bondOf('brick-flemish-bond'), 'norman')
    const both = paintOf([STORY, story], [SOUTH_FACE, own])
    const { paint } = inspect('south', { ...storyProject(), paint: both })
    await typingUser().click(scopeOption('This wall'))
    await typeAndPause(field('Joint width'), '80')
    await typingUser().tab()
    expect(field('Joint width')).toHaveAttribute('aria-invalid', 'true')

    await typingUser().click(screen.getByRole('button', { name: "Use the story's cladding" }))

    expect(paint()).toStrictEqual(paintOf([STORY, story]))
    expect(sizeList()).toHaveDisplayValue('Modular')
    expect(field('Joint width')).toHaveValue('10')
    expect(field('Joint width')).not.toHaveAttribute('aria-invalid')
  })
})
