import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addWall } from '../../../core'
import { at } from '../../../core/roof/sides-against-walls-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'
import {
  ALL_EAVES,
  chooseShape,
  drawByCorners,
  drawRectangle,
  kindsAlong,
  mountRoofToolOver,
  OPEN_GROUND_CORNERS,
  UPPER_FLOOR_ID,
  wingRoomAlone,
} from './roof-tool-sides-test-support'
import { coverStory } from './roof-tool-test-support'

describe('a roof placed away from every wall that rises above it', () => {
  it('keeps every side of a rectangle an eave and says only that the roof was placed', async () => {
    const mounted = await mountRoofToolOver()

    drawRectangle(mounted, OPEN_GROUND_CORNERS)

    expect(kindsAlong(mounted.roofs()[0]!, OPEN_GROUND_CORNERS)).toEqual(ALL_EAVES)
    expect(liveRegionText()).toBe('Roof placed')
  })

  it('keeps every side of a roof drawn by its corners an eave and says only that the roof was placed', async () => {
    const mounted = await mountRoofToolOver()
    await chooseShape('Corners')

    drawByCorners(mounted, OPEN_GROUND_CORNERS)

    expect(kindsAlong(mounted.roofs()[0]!, OPEN_GROUND_CORNERS)).toEqual(ALL_EAVES)
    expect(liveRegionText()).toBe('Roof placed')
  })

  it('keeps every side of a story cover an eave beside no taller wall and keeps its sentence', async () => {
    const mounted = await mountRoofToolOver(wingRoomAlone())

    await coverStory()

    expect(mounted.roofs()).toHaveLength(1)
    expect(mounted.roofs()[0]!.outline.map((edge) => edge.kind)).toEqual(ALL_EAVES)
    expect(liveRegionText()).toBe('Story covered with 1 roof')
  })
})

describe('a wall the user draws after a roof is placed', () => {
  it('changes no side of the roof, because the sides are set only at the placement', async () => {
    const mounted = await mountRoofToolOver()
    drawRectangle(mounted, OPEN_GROUND_CORNERS)

    act(() => mounted.session.dispatch(addWall(UPPER_FLOOR_ID, at(13_900, 900), at(13_900, 4100))))

    expect(mounted.roofs()[0]!.outline.map((edge) => edge.kind)).toEqual(ALL_EAVES)
  })
})
