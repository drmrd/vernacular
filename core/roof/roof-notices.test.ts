import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  placedOf,
  SAMPLE_CEILING_HEIGHT_MM,
  shortGableRoof,
} from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { deriveRoofGeometry } from './roof-geometry'
import { gableEdgesAboveAnotherRoof } from './roof-notices'
import { GABLE_KINDS, sampleRoof } from './roof-samples-test-support'
import { othersOf } from './visible-roof-faces-test-support'

const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000
const FLOOR = { defaultCeilingHeight: SAMPLE_CEILING_HEIGHT_MM }

function joinedGeometryOf(gable: Roof) {
  const project = oneStory([mainRoof(), gable])
  const placed = placedOf(project, gable.id)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

describe('gableEdgesAboveAnotherRoof', () => {
  it('names no edge of a cross gable whose walls end on the main roof', () => {
    expect(gableEdgesAboveAnotherRoof(joinedGeometryOf(crossGableRoof()))).toEqual([])
  })

  it('names the north edge of a short gable whose wall rises out of the main roof', () => {
    expect(gableEdgesAboveAnotherRoof(joinedGeometryOf(shortGableRoof()))).toEqual(['north'])
  })

  it('names the north edge of a gable that reaches past the main ridge', () => {
    const geometry = joinedGeometryOf(crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM))

    expect(gableEdgesAboveAnotherRoof(geometry)).toEqual(['north'])
  })

  it('names no edge of a gable roof alone', () => {
    const geometry = deriveRoofGeometry(sampleRoof(GABLE_KINDS), FLOOR)

    expect(gableEdgesAboveAnotherRoof(geometry)).toEqual([])
  })
})
