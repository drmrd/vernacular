import { describe, expect, it } from 'vitest'
import type { Command } from '../command'
import { removeDimension } from './dimension-commands'
import { removeChimney } from './chimney-commands'
import { removeElements } from './element-commands'
import { removeFurniture } from './furniture-commands'
import { removeOpening } from './opening-commands'
import { removePorch } from './porch-commands'
import { removeRoof } from './roof-commands'
import { removeStair } from './stair-commands'
import { deleteEntities } from './transform-commands'
import { removeUnderlay } from './underlay-commands'
import {
  elementDispatcher,
  elementDocument,
  elementKeysOf,
  ids,
} from './element-commands-test-support'

const floor = ids.groundFloor

const PARITY_CASES: readonly (readonly [string, string, Command])[] = [
  ['opening', ids.sideOpening, removeOpening(floor, ids.sideOpening)],
  ['dimension', ids.spareDimension, removeDimension(floor, ids.spareDimension)],
  ['furniture', ids.furniture, removeFurniture(floor, ids.furniture)],
  ['underlay', ids.spareUnderlay, removeUnderlay(floor, ids.spareUnderlay)],
  ['stair', ids.spareStair, removeStair(ids.spareStair)],
  ['chimney', ids.spareChimney, removeChimney(ids.spareChimney)],
  ['roof', ids.spareRoof, removeRoof(floor, ids.spareRoof)],
  ['porch', ids.sparePorch, removePorch(floor, ids.sparePorch)],
  ['wall', ids.sideWall, deleteEntities(floor, [ids.sideWall])],
]

describe('elements/remove against the command of each kind', () => {
  it.each(PARITY_CASES)(
    'leaves the document that the %s command leaves',
    (kind, id, perKindCommand) => {
      const viaElements = elementDocument()
      const viaKind = elementDocument()

      elementDispatcher(viaElements).dispatch(removeElements([{ kind, id }]))
      elementDispatcher(viaKind).dispatch(perKindCommand)

      expect(elementKeysOf(viaElements)).not.toContain(`${kind}:${id}`)
      expect(viaElements).toEqual(viaKind)
    },
  )
})
