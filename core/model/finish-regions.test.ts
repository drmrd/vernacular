import { describe, expect, it } from 'vitest'
import { finishRegionsOfRoom, finishRegionsOfStoryExterior } from '../index'
import type { FinishRegion, FinishRegionScope } from '../index'

const PARLOR: FinishRegionScope = { kind: 'room', roomRecordId: 'parlor' }
const HALL: FinishRegionScope = { kind: 'room', roomRecordId: 'hall' }
const GROUND_OUTSIDE: FinishRegionScope = { kind: 'story-exterior', floorId: 'ground' }
const UPPER_OUTSIDE: FinishRegionScope = { kind: 'story-exterior', floorId: 'upper' }

function region(id: string, scope: FinishRegionScope): FinishRegion {
  return { id, scope, parts: [] }
}

/** Regions of two rooms and of the outside of two stories, mixed and not in the order of their ids. */
const project = {
  finishRegions: [
    region('wainscot', PARLOR),
    region('base', GROUND_OUTSIDE),
    region('hall-stripe', HALL),
    region('frieze', PARLOR),
    region('upper-band', UPPER_OUTSIDE),
    region('accent', PARLOR),
    region('belt', GROUND_OUTSIDE),
  ],
}

function idsOf(regions: readonly FinishRegion[]): string[] {
  return regions.map(({ id }) => id)
}

describe('the finish regions of a room', () => {
  it('are those of its record alone, in the order of the list', () => {
    expect(idsOf(finishRegionsOfRoom(project, 'parlor'))).toEqual(['wainscot', 'frieze', 'accent'])
    expect(idsOf(finishRegionsOfRoom(project, 'hall'))).toEqual(['hall-stripe'])
  })

  it('are none for a project with no list of regions', () => {
    expect(finishRegionsOfRoom({}, 'parlor')).toEqual([])
  })
})

describe('the finish regions of the outside of a story', () => {
  it('are those of that story alone, in the order of the list', () => {
    expect(idsOf(finishRegionsOfStoryExterior(project, 'ground'))).toEqual(['base', 'belt'])
    expect(idsOf(finishRegionsOfStoryExterior(project, 'upper'))).toEqual(['upper-band'])
  })

  it('are none for a project with no list of regions', () => {
    expect(finishRegionsOfStoryExterior({}, 'ground')).toEqual([])
  })
})
