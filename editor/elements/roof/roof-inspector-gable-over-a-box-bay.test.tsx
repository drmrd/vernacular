import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ROOF_KIND_ID,
  colorFromHex,
  exteriorRegionRef,
  patternTreatment,
  storyExteriorRef,
  surfaceKey,
  type Project,
  type Roof,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWalls,
} from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { roofOfCorners } from '../../../core/roof/joined-roof-samples-test-support'
import {
  DISTINCT_COLORS,
  claddingOf,
  paintOf,
} from '../../paint/cladding-values-fixtures-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

afterEach(cleanup)

const ROOF_ID = 'roof-bay'
const STORY = storyExteriorRef(HOUSE_FLOOR_ID)
const FRONT_OF_BAY = exteriorRegionRef('bay:bay-1:facet:1', 'right')
const STONE = claddingOf('coursed-stone')
const SHINGLES = claddingOf('shingle-siding')
const SAME_AS_BELOW = 'Same as the wall below'

/** A roof with a gable along the outer face of the front of the bay below. */
function roofOverTheBay(): Roof {
  return roofOfCorners(ROOF_ID, [
    { point: { x: 2725, y: -675 }, kind: 'gable' },
    { point: { x: 5275, y: -675 }, kind: 'eave' },
    { point: { x: 5275, y: 3000 }, kind: 'gable' },
    { point: { x: 2725, y: 3000 }, kind: 'eave' },
  ])
}

/** An invented house with a box bay, 2400 wide and 600 deep, in the middle of its south wall. */
function houseWithAGableOverItsBay(paint: Project['paint']): Project {
  const bay = sampleBoxBay({ side: 'negative', width: 2400, depth: 600 })
  const floor = houseFloor([bay], { walls: houseWalls(), roofs: [roofOverTheBay()] })
  return { ...houseProject(floor), paint }
}

const radio = (name: string) => screen.getByRole('radio', { name })
const button = (name: string) => screen.getByRole('button', { name })

async function inspectTheGable(paint: Project['paint']) {
  const user = userEvent.setup()
  const project = houseWithAGableOverItsBay(paint)
  const { session } = renderElementInspector(roofEditor, {
    project,
    element: { kind: ROOF_KIND_ID, id: ROOF_ID },
  })
  await user.click(button('South gable'))
  return { user, paintNow: () => session.getProject().paint }
}

describe('the finish of a gable over a box bay in the roof inspector', () => {
  it('shows the cladding of the front of the bay, takes its own, and gives it back', async () => {
    const paint = paintOf([STORY, SHINGLES], [FRONT_OF_BAY, STONE])
    const { user, paintNow } = await inspectTheGable(paint)
    expect(radio('Coursed stone')).toBeChecked()

    await user.click(radio('Shingle siding'))
    expect(radio('Shingle siding')).toBeChecked()
    expect(paintNow()?.[surfaceKey(FRONT_OF_BAY)]).toStrictEqual(STONE)
    await user.click(button(SAME_AS_BELOW))

    expect(paintNow()).toStrictEqual(paint)
    expect(radio('Coursed stone')).toBeChecked()
  })

  it('shows the cladding of the story over a bay with no finish of its own', async () => {
    await inspectTheGable(paintOf([STORY, SHINGLES]))

    expect(radio('Shingle siding')).toBeChecked()
  })

  it('keeps the stored text of a color of the bay that cannot be read', async () => {
    const unreadable = { ...colorFromHex('#c8a070'), srgbHex: 'tan' }
    const stone = claddingOf('coursed-stone', 420, [unreadable])
    const { user, paintNow } = await inspectTheGable(paintOf([FRONT_OF_BAY, stone]))
    const mortar = DISTINCT_COLORS[0]!

    const colors = within(screen.getByRole('group', { name: 'Mortar' }))
    await user.click(colors.getByRole('button', { name: mortar.name }))

    const kept = patternTreatment('coursed-stone', 420, [unreadable, mortar.color])
    const { [surfaceKey(FRONT_OF_BAY)]: ofTheBay, ...others } = paintNow() ?? {}
    expect(ofTheBay).toStrictEqual(stone)
    expect(Object.values(others)).toStrictEqual([kept])
  })
})
