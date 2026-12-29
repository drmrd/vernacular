// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  NAMED_REGION_ID,
  projectWithFinishRegions,
  regionKey,
} from '../../commands/testing/finish-region-fixture'
import { GROUND_FLOOR_ID, PARLOR_RECORD_ID } from '../../commands/testing/room-record-fixtures'
import {
  colorFromHex,
  decodeDocument,
  encodeDocument,
  patternTreatment,
  roomSurfaceKey,
  ruleBreaksOf,
  solidTreatment,
  surfaceKey,
} from '../../index'
import type { Project, SurfaceTreatment } from '../../index'

/** A color whose text no build can read, with the OKLab value that it shows instead. */
const UNREADABLE = { ...colorFromHex('#c8a070'), srgbHex: 'tan' }
const PLAIN = solidTreatment(UNREADABLE, 'matte')
const TILE = patternTreatment('subway-tile', 75, [colorFromHex('#f4f1ea'), UNREADABLE])

/** One finish for each kind of surface that is newer than the rule for colors. */
const FINISHES: Record<string, SurfaceTreatment> = {
  [regionKey(NAMED_REGION_ID)]: TILE,
  [roomSurfaceKey('room-walls', PARLOR_RECORD_ID)]: TILE,
  [surfaceKey({ kind: 'story-walls', floorId: GROUND_FLOOR_ID })]: PLAIN,
  [surfaceKey({ kind: 'gable-wall', roofId: 'roof', edgeId: 'east', side: 'outside' })]: TILE,
  [surfaceKey({ kind: 'roof-trim', roofId: 'roof' })]: PLAIN,
  [surfaceKey({ kind: 'porch-floor', porchId: 'porch' })]: PLAIN,
}

const project: Project = { ...projectWithFinishRegions(), paint: FINISHES }

describe('finishes of regions, room walls, gables, trim, and porches with an unreadable color', () => {
  it('come back from a save and a reload as they were stored', () => {
    const decoded = decodeDocument(encodeDocument(project, undefined).bytes)

    expect(decoded.ok && decoded.value.project.paint).toStrictEqual(FINISHES)
    expect(decoded.ok && decoded.value.project.finishRegions).toStrictEqual(project.finishRegions)
  })

  it('are each one broken rule, which the open project reports', () => {
    const rules = ruleBreaksOf(project).map(({ rule }) => rule)

    expect(rules).toEqual(Object.keys(FINISHES).map(() => 'paint/readable-color'))
  })
})
