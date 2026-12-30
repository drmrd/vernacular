import { describe, expect, it } from 'vitest'
import { act } from '@testing-library/react'
import { finishRegionRef, type SurfaceRef } from '../../../core'
import { houseProject } from '../../../core/bay/bay-house-test-support'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { frontPorch, houseWithPorch } from '../../../core/scene/walls-beside-porches-test-support'
import { installFakeClock } from '../../plan/live-field-test-support'
import { scopeOption } from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { pressedParts } from '../porch/porch-finish-section-test-support'
import { areaRow } from '../room/room-inspector-areas-test-support'
import {
  AN_AREA,
  addShape,
  chooseAnArea,
  newestRegion,
  renderWalls,
} from './wall-inspector-areas-test-support'

installFakeClock()

const BEHIND_THE_PORCH: SurfaceRef = {
  kind: 'wall-face',
  wallId: 'south',
  side: 'right',
  region: 'exterior',
}
const DECK: SurfaceRef = { kind: 'porch-floor', porchId: 'porch' }
const BEAM_TRIM: SurfaceRef = { kind: 'porch-part', porchId: 'porch', part: 'trim' }

/** The wall behind the porch with a base around the house, which is the active surface. */
async function baseBehindThePorch() {
  const rendered = renderWalls(houseProject(houseWithPorch(frontPorch())))
  rendered.selectWall('south', BEHIND_THE_PORCH)
  await chooseAnArea()
  await addShape('Base')
  const base = finishRegionRef(newestRegion(rendered.session))
  const selectPorch = () => act(() => rendered.selection.select(elementRefOf('porch:porch')))
  return { ...rendered, base, selectPorch }
}

describe('an area on the wall behind a porch', () => {
  it('gives way to the deck when the porch is selected, and comes back with a click on it', async () => {
    const { base, selectPorch, selectWall, surfaceSelection } = await baseBehindThePorch()
    expect(surfaceSelection.getActiveSurface()).toEqual(base)

    selectPorch()

    expect(surfaceSelection.getActiveSurface()).toEqual(DECK)
    expect(pressedParts()).toEqual(['Deck'])
    selectWall('south', base)
    expect(surfaceSelection.getActiveSurface()).toEqual(base)
    expect(scopeOption(AN_AREA)).toHaveAttribute('aria-pressed', 'true')
    expect(areaRow('Base')).toBeInTheDocument()
  })

  it('leaves the part of the porch that a click aims at as the target', async () => {
    const { selectPorch, surfaceSelection } = await baseBehindThePorch()

    act(() => surfaceSelection.select(BEAM_TRIM))
    expect(surfaceSelection.getActiveSurface()).toEqual(BEAM_TRIM)
    selectPorch()

    expect(surfaceSelection.getActiveSurface()).toEqual(BEAM_TRIM)
    expect(pressedParts()).toEqual(['Trim'])
  })
})
