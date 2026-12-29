import { describe, expect, it } from 'vitest'

import { FLOOR_NODE_PREFIX, deriveSceneGraph, finishRegionRef, surfaceKey } from '../../core'
import type { SurfaceImages } from '../materials/surface-image'
import { addStoryRegion } from '../scene/region-wall-sections-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { addRoomRegion, twoStoryPartitionedHouse } from './finish-regions-test-support'
import { floorRequestOf } from './floor-build'

/** A two-story house with an image for a region of each story and of each scope. */
function imagedRegions() {
  const project = twoStoryPartitionedHouse()
  const regions = {
    groundRoom: finishRegionRef(addRoomRegion(project, 'ground-wainscot')),
    groundOutside: addStoryRegion(project, { id: 'ground-base' }),
    upperRoom: finishRegionRef(addRoomRegion(project, 'upper-wainscot', { floorId: 'upper' })),
  }
  const keys = {
    groundRoom: surfaceKey(regions.groundRoom),
    groundOutside: surfaceKey(regions.groundOutside),
    upperRoom: surfaceKey(regions.upperRoom),
  }
  const images: SurfaceImages = Object.fromEntries(
    Object.values(keys).map((key) => [key, { appearance: undefined as never, rotationDeg: 0 }]),
  )
  return { project, keys, images }
}

function imageKeysOf(floorId: string, house: ReturnType<typeof imagedRegions>): string[] {
  const { project, images } = house
  const graph = deriveSceneGraph(project)
  const floorNode = graph.nodes.find(({ id }) => id === `${FLOOR_NODE_PREFIX}${floorId}`)!
  const inputs = {
    graph,
    paint: project.paint!,
    images,
    finishRegions: project.finishRegions,
    models: { get: () => undefined },
    builders: BUILTIN_ELEMENT_BUILDERS,
  }
  return Object.keys(floorRequestOf(floorNode, inputs, undefined).images).sort()
}

describe('the images of a floor build with finish regions', () => {
  it('keeps those of a region of a room of the floor and of the outside of the floor', () => {
    const house = imagedRegions()

    expect(imageKeysOf('ground', house)).toEqual(
      [house.keys.groundRoom, house.keys.groundOutside].sort(),
    )
  })

  it('drops those of a region of another floor', () => {
    const house = imagedRegions()

    expect(imageKeysOf('upper', house)).toEqual([house.keys.upperRoom])
  })
})
