import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, roomSurfaceRef } from '../../core'
import { PARTITION_WALL_ID, twoRoomProject } from '../../core/commands/testing/room-finish-fixtures'
import { indoorFaceBeside } from './indoor-wall-test-support'
import { indoorAppliesToOptions } from './wall-applies-to'

const graph = deriveSceneGraph(twoRoomProject())
const faceOfPartition = (side: 'left' | 'right') =>
  indoorFaceBeside(graph, { wallId: PARTITION_WALL_ID, side })

describe('indoorAppliesToOptions', () => {
  it.each(['left', 'right'] as const)(
    'offers the walls of the room on the %s side, and then that side of the wall',
    (side) => {
      const face = faceOfPartition(side)

      const options = indoorAppliesToOptions(face)

      expect(options.map(({ label, surface }) => ({ label, surface }))).toEqual([
        { label: 'All walls of the room', surface: roomSurfaceRef('room-walls', face.room) },
        { label: 'This wall', surface: { kind: 'wall-face', wallId: PARTITION_WALL_ID, side } },
      ])
    },
  )

  it('gives each option an id of its own, the same for every face', () => {
    const idsOf = (side: 'left' | 'right') =>
      indoorAppliesToOptions(faceOfPartition(side)).map((option) => option.id)

    expect(new Set(idsOf('left')).size).toBe(2)
    expect(idsOf('right')).toEqual(idsOf('left'))
  })
})
