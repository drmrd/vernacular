import { describe, expect, it } from 'vitest'
import { floorWith, projectWith } from '../elements/edit-test-support'
import { createOpening } from '../model/factories'
import type { Opening } from '../model/types'
import { openingKind } from './opening-kind'

function door(id: string, hostWallId: string): Opening {
  return createOpening({ id, type: 'door', hostWallId, position: 1000 })
}

describe('the host of an opening', () => {
  it('is the wall the opening stands on', () => {
    const project = projectWith([floorWith('ground', { openings: [door('d1', 'a')] })])

    expect(openingKind.hostOf?.(project, 'd1')).toEqual({ kind: 'wall', id: 'a' })
  })

  it('is found on a floor that is not the first', () => {
    const project = projectWith([
      floorWith('ground', { openings: [door('d1', 'a')] }),
      floorWith('upper', { openings: [door('d2', 'b')] }),
    ])

    expect(openingKind.hostOf?.(project, 'd2')).toEqual({ kind: 'wall', id: 'b' })
  })

  it('is absent for an id that names no opening', () => {
    const project = projectWith([floorWith('ground', { openings: [door('d1', 'a')] })])

    expect(openingKind.hostOf).toBeDefined()
    expect(openingKind.hostOf?.(project, 'missing')).toBeUndefined()
  })
})
