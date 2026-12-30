import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { removeDimension } from './dimension-commands'
import { removeChimney } from './chimney-commands'
import { removeElements } from './element-commands'
import { removeFurniture } from './furniture-commands'
import { removeOpening } from './opening-commands'
import { removePorch } from './porch-commands'
import { removeRoof } from './roof-commands'
import { removeStair } from './stair-commands'
import { removeUnderlay } from './underlay-commands'
import {
  elementDispatcher,
  elementDocument,
  elementKeysOf,
  ids,
} from './element-commands-test-support'

const floor = ids.groundFloor

const SPARE_SURFACES: readonly SurfaceRef[] = [
  { kind: 'chimney', chimneyId: ids.spareChimney },
  { kind: 'roof-plane', roofId: ids.spareRoof },
  { kind: 'roof-plane', roofId: ids.spareRoof, edgeId: 'south', tier: 1 },
  { kind: 'roof-deck', roofId: ids.spareRoof },
  { kind: 'roof-trim', roofId: ids.spareRoof },
  { kind: 'roof-gutter', roofId: ids.spareRoof },
  { kind: 'porch-floor', porchId: ids.sparePorch },
  { kind: 'porch-part', porchId: ids.sparePorch, part: 'columns' },
  { kind: 'porch-gutter', porchId: ids.sparePorch },
]

/** The fixture plus paint on the surfaces of the spare chimney, roof, and porch. */
function paintedDocument(): Project {
  const document = elementDocument()
  const treatment = solidTreatment(colorFromHex('#aa5533'), 'matte')
  const spare = SPARE_SURFACES.map((ref) => [surfaceKey(ref), treatment] as const)
  return { ...document, paint: { ...document.paint, ...Object.fromEntries(spare) } }
}

function paintKeysOf(project: Project, id: string): string[] {
  return Object.keys(project.paint ?? {}).filter((key) => key.split(':').includes(id))
}

const PARITY_CASES: readonly (readonly [string, string, ProjectCommand])[] = [
  ['opening', ids.sideOpening, removeOpening(floor, ids.sideOpening)],
  ['dimension', ids.spareDimension, removeDimension(floor, ids.spareDimension)],
  ['furniture', ids.furniture, removeFurniture(floor, ids.furniture)],
  ['underlay', ids.spareUnderlay, removeUnderlay(floor, ids.spareUnderlay)],
  ['stair', ids.spareStair, removeStair(ids.spareStair)],
  ['chimney', ids.spareChimney, removeChimney(ids.spareChimney)],
  ['roof', ids.spareRoof, removeRoof(floor, ids.spareRoof)],
  ['porch', ids.sparePorch, removePorch(floor, ids.sparePorch)],
]

describe('elements/remove against the command of each kind', () => {
  it.each(PARITY_CASES)(
    'leaves the document that the %s command leaves',
    (kind, id, perKindCommand) => {
      const viaElements = paintedDocument()
      const viaKind = paintedDocument()

      elementDispatcher(viaElements).dispatch(removeElements([{ kind, id }]))
      elementDispatcher(viaKind).dispatch(perKindCommand)

      expect(elementKeysOf(viaElements)).not.toContain(`${kind}:${id}`)
      expect(paintKeysOf(viaElements, id)).toEqual([])
      // toEqual treats an emptied paint map left as `undefined` the same as a dropped key, and
      // nothing reads whether the key is present.
      expect(viaElements).toEqual(viaKind)
    },
  )
})
