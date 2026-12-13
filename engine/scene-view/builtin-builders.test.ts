import { describe, expect, it } from 'vitest'

import type { ElementSceneNode } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { horizontalWall } from '../scene/wall-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { chimneyBuilder } from './chimney-element-builder'
import { chairNode, doorNode, floorContext, squareRoomNode } from './element-builder-test-support'
import { furnitureBuilder } from './furniture-element-builder'
import { openingBuilder } from './opening-element-builder'
import { porchBuilder } from './porch-element-builder'
import { roofBuilder } from './roof-element-builder'
import { roomBuilder } from './room-element-builder'
import { wallBuilder } from './wall-element-builder'

describe('BUILTIN_ELEMENT_BUILDERS', () => {
  it('lists the builders in the order the floor build adds its sub-groups', () => {
    expect(BUILTIN_ELEMENT_BUILDERS.builders.map((builder) => builder.kind)).toEqual([
      'wall',
      'room',
      'opening',
      'furniture',
      'roof',
      'chimney',
      'porch',
    ])
  })

  it('registers the exported wall, room, opening, furniture, roof, chimney, and porch builders', () => {
    const expected = [
      wallBuilder,
      roomBuilder,
      openingBuilder,
      furnitureBuilder,
      roofBuilder,
      chimneyBuilder,
      porchBuilder,
    ]

    expect(BUILTIN_ELEMENT_BUILDERS.builders).toHaveLength(expected.length)
    expect(BUILTIN_ELEMENT_BUILDERS.builders.every((builder, i) => builder === expected[i])).toBe(
      true,
    )
    expect(BUILTIN_ELEMENT_BUILDERS.builder('room')).toBe(roomBuilder)
    expect(BUILTIN_ELEMENT_BUILDERS.builder('roof')).toBe(roofBuilder)
    expect(BUILTIN_ELEMENT_BUILDERS.builder('chimney')).toBe(chimneyBuilder)
    expect(BUILTIN_ELEMENT_BUILDERS.builder('porch')).toBe(porchBuilder)
  })

  it('reports a top of 0 for every builder on a floor with no roof, no stack, and no porch', () => {
    const nodesByKind: Record<string, readonly ElementSceneNode[]> = {
      wall: [horizontalWall()],
      room: [squareRoomNode()],
      opening: [doorNode()],
      furniture: [chairNode()],
    }
    const context = floorContext(new NeutralMaterialProvider(), nodesByKind)

    const tops = BUILTIN_ELEMENT_BUILDERS.builders.map(
      (builder) => builder.reconcile(nodesByKind[builder.kind] ?? [], context, undefined).top,
    )

    expect(tops).toEqual(BUILTIN_ELEMENT_BUILDERS.builders.map(() => 0))
  })
})
