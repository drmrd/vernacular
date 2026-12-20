import { describe, expect, it } from 'vitest'

import { WIDE_ROOM, stackAt } from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildRoomShell } from '../scene/room-builder'
import { roomWith } from '../scene/room-cut-test-support'
import {
  floorContext,
  onlyObject,
  squareRoomNode,
  structureOf,
  WIDENED_ROOM_SPAN,
} from './element-builder-test-support'
import { roomBuilder } from './room-element-builder'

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

  it('has a top of 0', () => {
    const context = floorContext(new NeutralMaterialProvider())

    expect(roomBuilder.reconcile([squareRoomNode()], context, undefined).top).toBe(0)
  })
})
