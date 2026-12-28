import { describe, expect, it } from 'vitest'
import * as core from '../index'
import { builtinCladdingPatterns, builtinMasonryCladdings } from './claddings'

const MASONRY_IDS = [
  'stucco',
  'coursed-stone',
  'brick-running-bond',
  'brick-one-third-running-bond',
  'brick-common-bond',
  'brick-english-bond',
  'brick-flemish-bond',
  'brick-stack-bond',
]

describe('builtinMasonryCladdings', () => {
  it('lists stucco, coursed stone, and the six brick bonds in registry order', () => {
    expect(Object.keys(builtinMasonryCladdings.entries)).toEqual(MASONRY_IDS)
  })

  it('holds every cladding that is not wood, each as the same entry', () => {
    const notWood = Object.values(builtinCladdingPatterns.entries).filter(
      ({ material }) => material !== 'wood',
    )
    const masonry = Object.values(builtinMasonryCladdings.entries)

    expect(masonry).toHaveLength(notWood.length)
    masonry.forEach((entry, index) => {
      expect(entry).toBe(notWood[index])
    })
  })

  it('has the version of the claddings', () => {
    expect(builtinMasonryCladdings.version).toBe(builtinCladdingPatterns.version)
  })

  it('is exported from the core barrel', () => {
    expect(core.builtinMasonryCladdings).toBeDefined()
    expect(core.builtinMasonryCladdings).toBe(builtinMasonryCladdings)
  })
})
