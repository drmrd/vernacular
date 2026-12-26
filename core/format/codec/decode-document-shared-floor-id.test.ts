import { describe, expect, it } from 'vitest'
import {
  SHARED_FLOOR_ID,
  groundStory,
  planFileBytes,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import type { Floor } from '../../model/types'
import { decodeDocument } from './decode-document'

function floorsRead(...floors: Floor[]): readonly Floor[] {
  const result = decodeDocument(planFileBytes(projectWithFloors(...floors)))
  if (!result.ok) throw new Error(`Expected a project: ${JSON.stringify(result.failure)}`)
  return result.value.project.floors
}

describe('decoding a plan file whose floors share an id', () => {
  it('gives the later floor an id of its own and keeps all else of both stories', () => {
    const [ground, upper] = floorsRead(groundStory(), upperStory())

    expect(ground).toEqual(groundStory())
    expect(upper?.id).not.toBe(SHARED_FLOOR_ID)
    expect(upper).toEqual({ ...upperStory(), id: upper?.id })
  })

  it('gives every floor of three with one id an id of its own', () => {
    const floors = floorsRead(groundStory(), upperStory(), upperStory('Attic'))

    expect(floors.map((floor) => floor.name)).toEqual(['Ground floor', 'Upper floor', 'Attic'])
    expect(new Set(floors.map((floor) => floor.id)).size).toBe(floors.length)
  })

  it('passes over an id that a floor of the file already has', () => {
    const stored = { ...upperStory('Attic'), id: `${SHARED_FLOOR_ID}-2` }

    const floors = floorsRead(groundStory(), upperStory(), stored)

    expect(floors.map((floor) => floor.id)).toEqual([
      SHARED_FLOOR_ID,
      `${SHARED_FLOOR_ID}-3`,
      `${SHARED_FLOOR_ID}-2`,
    ])
  })

  // A file that is opened and not saved is repaired again at the next open.
  it('gives the same ids at each read of the same bytes', () => {
    const stored = [groundStory(), upperStory()]

    expect(floorsRead(...stored)).toEqual(floorsRead(...stored))
  })

  it('reads floors with ids of their own as they are stored', () => {
    const stored = [groundStory(), { ...upperStory(), id: 'floor-upper' }]

    expect(floorsRead(...stored)).toEqual(stored)
  })
})
