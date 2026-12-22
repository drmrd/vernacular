import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { removePorch } from '../commands/handlers/porch-commands'
import {
  GROUND_FLOOR_ID,
  porchDispatcher,
  projectWithPorches,
} from '../commands/handlers/porch-commands-test-support'
import { isPorchPaintKey } from '../paint/porch-paint-keys'
import { samplePorch } from '../porch/porch-samples-test-support'
import { solidTreatment, surfaceKey } from './paint'

const upperPlaneKey = (): string =>
  surfaceKey({ kind: 'porch-roof', porchId: 'p', edgeId: 'south', tier: 1 })
const deckKey = (): string => surfaceKey({ kind: 'porch-roof-deck', porchId: 'p' })

describe('the paint keys of the upper planes and the deck of a porch roof', () => {
  it('names an upper plane by its porch, its edge, and its tier', () => {
    expect(upperPlaneKey()).toBe('porch-roof:p:south:upper-1')
  })

  it('names the deck by its porch alone', () => {
    expect(deckKey()).toBe('porch-roof-deck:p')
  })

  it('keeps the deck key apart from the key of a plane on an edge whose id is deck', () => {
    expect(deckKey()).not.toBe(surfaceKey({ kind: 'porch-roof', porchId: 'p', edgeId: 'deck' }))
  })

  it.each([
    ['an upper plane', upperPlaneKey],
    ['the deck', deckKey],
  ])('recognizes the key of %s as a key of its porch and of no other', (_name, keyOf) => {
    const key = keyOf()
    expect(isPorchPaintKey(key, 'p')).toBe(true)
    expect(isPorchPaintKey(key, 'p2')).toBe(false)
  })

  it('leaves neither key behind when the porch is removed', () => {
    const sage = solidTreatment(colorFromHex('#9aa583'), 'satin')
    const project = projectWithPorches({ ground: [samplePorch({ id: 'p' })] })
    project.paint = { [upperPlaneKey()]: sage, [deckKey()]: sage }

    porchDispatcher(project).dispatch(removePorch(GROUND_FLOOR_ID, 'p'))

    expect(Object.keys(project.paint ?? {})).toStrictEqual([])
  })
})
