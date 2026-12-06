import { describe, expect, it } from 'vitest'
import { gableEndWalls } from './gable-end-walls'
import { roofBody, roofFootprint } from './roof-body'
import { roofEaves } from './roof-eaves'
import { roofFaces } from './roof-faces'
import { deriveRoofGeometry } from './roof-geometry'
import { roofLines } from './roof-lines'
import {
  GABLE_KINDS,
  SAMPLE_PLATE_HEIGHT_MM,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

describe('deriveRoofGeometry', () => {
  const roof = sampleRoof(GABLE_KINDS)
  const body = roofBody(roof, FLOOR)
  const geometry = deriveRoofGeometry(roof, FLOOR)

  it('names the roof and takes its plate height from the roof', () => {
    expect(geometry.roofId).toBe(roof.id)
    expect(geometry.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('takes the plate height from the floor when the roof stores none', () => {
    const unstored = deriveRoofGeometry(sampleRoofWithoutPlateHeight(GABLE_KINDS), FLOOR)

    expect(unstored.plateHeight).toBe(FLOOR.defaultCeilingHeight)
  })

  it('holds the footprint of the roof', () => {
    expect(geometry.footprint).toEqual(roofFootprint(roof))
  })

  it('holds the faces, the lines, and the gable end walls of the roof body', () => {
    expect(geometry.faces).toEqual(roofFaces(body))
    expect(geometry.lines).toEqual(roofLines(body))
    expect(geometry.gableEndWalls).toEqual(gableEndWalls(body))
  })

  it('holds the soffits and the fascias of the roof body', () => {
    const eaves = roofEaves(body)

    expect(geometry.soffits).toEqual(eaves.soffits)
    expect(geometry.fascias).toEqual(eaves.fascias)
  })
})
