import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { roomSurfaceRef, type FinishRegion, type Project } from '../../core'
import { border } from '../../core/scene/finish-region-ceiling-covers-test-support'
import { WIDE_ROOM, stackAt } from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import {
  BORDER_CM2,
  LEFT_CEILING_CM2,
  borderHouse,
  ceilingAreas,
  roomContext,
  roomsOf,
} from '../scene/ceiling-regions-test-support'
import { RecordingProvider, materialNameOf } from '../scene/recording-provider-test-support'
import { buildRoomShell } from '../scene/room-builder'
import { roomWith, slabMeshesOf } from '../scene/room-cut-test-support'
import {
  floorContext,
  onlyObject,
  squareRoomNode,
  structureOf,
  WIDENED_ROOM_SPAN,
} from './element-builder-test-support'
import type { KindBuild } from './element-builder'
import { roomBuilder } from './room-element-builder'

const SLAB_MM = 362
const DEEPER_SLAB_MM = 562

describe('roomBuilder', () => {
  it('has the room kind', () => {
    expect(roomBuilder.kind).toBe('room')
  })

  it('builds the object buildRoomShell gives for the room', () => {
    const materials = new NeutralMaterialProvider()

    const build = roomBuilder.reconcile([squareRoomNode()], floorContext(materials), undefined)

    const expected = structureOf(buildRoomShell(squareRoomNode(), materials))
    expect(structureOf(onlyObject(build))).toEqual(expected)
    expect(expected.length).toBeGreaterThan(1)
  })

  it('keeps the object of a new room node that roomSceneNodeEqual accepts', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const previous = roomBuilder.reconcile([squareRoomNode()], context, undefined)

    const next = roomBuilder.reconcile([squareRoomNode()], context, previous)

    expect(onlyObject(next)).toBe(onlyObject(previous))
    expect(next.retired).toEqual([])
  })

  it('rebuilds the object of a room whose outline changed and retires the old one', () => {
    const materials = new NeutralMaterialProvider()
    const context = floorContext(materials)
    const previous = roomBuilder.reconcile([squareRoomNode()], context, undefined)

    const next = roomBuilder.reconcile([squareRoomNode(WIDENED_ROOM_SPAN)], context, previous)

    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
    expect(structureOf(onlyObject(next))).toEqual(
      structureOf(buildRoomShell(squareRoomNode(WIDENED_ROOM_SPAN), materials)),
    )
  })

  it('rebuilds a room whose stack moved within it, so no hole stays where the stack was', () => {
    const materials = new NeutralMaterialProvider()
    const context = floorContext(materials)
    const before = roomWith(WIDE_ROOM, [stackAt({ x: 2000, y: 2000 })])
    const after = roomWith(WIDE_ROOM, [stackAt({ x: 4000, y: 2000 })])
    const previous = roomBuilder.reconcile([before], context, undefined)

    const next = roomBuilder.reconcile([after], context, previous)

    expect(after.area).toBe(before.area)
    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
    expect(structureOf(onlyObject(next))).toEqual(structureOf(buildRoomShell(after, materials)))
  })

  it('deepens the slab of a room whose slab thickness alone changed', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const shallow = { ...squareRoomNode(), slabThickness: SLAB_MM }
    const previous = roomBuilder.reconcile([shallow], context, undefined)

    const next = roomBuilder.reconcile(
      [{ ...shallow, slabThickness: DEEPER_SLAB_MM }],
      context,
      previous,
    )

    const slab = new THREE.Box3()
    for (const mesh of slabMeshesOf(onlyObject(next))) slab.expandByObject(mesh)
    expect(next.retired).toEqual([onlyObject(previous)])
    expect(slab.min.y).toBeCloseTo(-DEEPER_SLAB_MM)
  })

  it('has a top of 0', () => {
    const context = floorContext(new NeutralMaterialProvider())

    expect(roomBuilder.reconcile([squareRoomNode()], context, undefined).top).toBe(0)
  })
})

/** The left room of the house with a border, built with one list of regions and then another. */
function borderedBuilder() {
  const { project, region } = borderHouse()
  const { left } = roomsOf(project)
  const materials = new RecordingProvider()
  const ceiling = materialNameOf('base', roomSurfaceRef('room-ceiling', left))
  const border = materialNameOf('base', region)
  const stored = project.finishRegions![0]!
  const build = (regions: Project['finishRegions'], previous?: KindBuild) =>
    roomBuilder.reconcile([left], roomContext(project, { materials, regions }), previous)
  const first = () => {
    const built = build([stored])
    expect(ceilingAreas(onlyObject(built))).toEqual({
      [ceiling]: LEFT_CEILING_CM2 - BORDER_CM2,
      [border]: BORDER_CM2,
    })
    return { built, object: onlyObject(built) }
  }
  return { stored, ceiling, border, build, first }
}

/** The left ceiling less a rectangle 1200 mm narrower and shorter. */
const DEEPER_BORDER_CM2 = 102_000

describe('roomBuilder with a ceiling region', () => {
  it.each<[string, (region: FinishRegion) => FinishRegion]>([
    ['equal regions', (region) => structuredClone(region)],
    ['a new name', (region) => ({ ...region, name: 'Cornice' })],
  ])('keeps the room for a new list with %s', (_what, changed) => {
    const { stored, build, first } = borderedBuilder()
    const { built, object } = first()

    const next = build([changed(stored)], built)

    expect(onlyObject(next)).toBe(object)
    expect(next.retired).toEqual([])
  })

  it('builds the room again when the depth of the border changes and the paint does not', () => {
    const { stored, ceiling, border: name, build, first } = borderedBuilder()
    const { built, object } = first()

    const next = build([{ ...stored, parts: [border(600)] }], built)

    expect(next.retired).toEqual([object])
    expect(ceilingAreas(onlyObject(next))).toEqual({
      [ceiling]: LEFT_CEILING_CM2 - DEEPER_BORDER_CM2,
      [name]: DEEPER_BORDER_CM2,
    })
  })

  it('builds the room again, with its whole ceiling, once the region is gone', () => {
    const { ceiling, build, first } = borderedBuilder()
    const { built, object } = first()

    const next = build([], built)

    expect(next.retired).toEqual([object])
    expect(ceilingAreas(onlyObject(next))).toEqual({ [ceiling]: LEFT_CEILING_CM2 })
  })
})
