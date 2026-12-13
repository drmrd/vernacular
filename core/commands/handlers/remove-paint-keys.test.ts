import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { createEmptyProject } from '../../model/factories'
import { solidTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import { removePaintKeys } from './remove-paint-keys'

const treatment = solidTreatment(colorFromHex('#4a4f55'), 'slate')

function projectWith(paint?: Project['paint']): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return paint === undefined ? project : { ...project, paint }
}

describe('removing paint keys from a project', () => {
  it('reassigns the paint map without the keys that match', () => {
    const state = projectWith({ gone: treatment, kept: treatment })

    removePaintKeys(state, (key) => key === 'gone')

    expect(Object.keys(state.paint ?? {})).toEqual(['kept'])
  })

  it('keeps the same paint map when no key matches', () => {
    const paint = { kept: treatment }
    const state = projectWith(paint)

    removePaintKeys(state, () => false)

    expect(state.paint).toBe(paint)
  })

  it('leaves the paint undefined when the last key goes', () => {
    const state = projectWith({ gone: treatment })

    removePaintKeys(state, () => true)

    expect(state.paint).toBeUndefined()
  })

  it('leaves absent paint undefined', () => {
    const state = projectWith()

    removePaintKeys(state, () => true)

    expect(state.paint).toBeUndefined()
  })
})
