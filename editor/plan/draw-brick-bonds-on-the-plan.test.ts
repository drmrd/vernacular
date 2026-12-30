import { describe, expect, it } from 'vitest'
import { colorFromHex, exteriorRegionRef, solidTreatment, surfaceTintHex } from '../../core'
import { houseFloor } from '../../core/bay/bay-house-test-support'
import { cladding } from '../../core/scene/opening-stones-test-support'
import {
  FINISHES,
  OUTDOORS,
  finishesAt,
  onEveryWall,
  planOf,
  storyCladding,
  stripsIn,
} from './cladding-on-the-plan-test-support'

const BONDS = [
  'brick-running-bond',
  'brick-one-third-running-bond',
  'brick-common-bond',
  'brick-english-bond',
  'brick-flemish-bond',
  'brick-stack-bond',
]
const BRICK = '#8e4a3a'
const MORTAR = '#cfc8b8'
const DARK_BRICK = '#4d2f2a'

const flat = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** English bond in dark brick, with the mortar that the bond starts with. */
function englishBondInDarkBrick() {
  const bond = cladding('brick-english-bond')
  if (bond.kind !== 'pattern') throw new Error('expected a pattern')
  return { ...bond, colors: [colorFromHex(DARK_BRICK), ...bond.colors.slice(1)] }
}

describe('a brick bond on the plan', () => {
  it.each(BONDS)('shows %s along each outdoor face in the color of its brick', (id) => {
    const plan = planOf(houseFloor(), [storyCladding(cladding(id))])

    expect(stripsIn(plan, flat(BRICK))).toHaveLength(4)
    expect(stripsIn(plan, flat(MORTAR))).toEqual([])
  })

  it('shows the brick that was picked for one wall over the cladding of the story', () => {
    const picked = englishBondInDarkBrick()

    const plan = planOf(houseFloor(), [
      storyCladding(FINISHES.stucco),
      [exteriorRegionRef('south', 'right'), picked],
    ])

    expect(surfaceTintHex(picked)).toBe(DARK_BRICK)
    expect(finishesAt(plan, OUTDOORS)).toEqual({ ...onEveryWall('stucco'), south: [] })
    expect(stripsIn(plan, flat(DARK_BRICK))).toHaveLength(1)
  })
})
