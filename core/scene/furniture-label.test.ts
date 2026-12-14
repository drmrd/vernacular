import { describe, expect, it } from 'vitest'
import type { LabelContext } from '../elements/element-label'
import { furnitureLabel } from './furniture-label'
import type { FurnitureSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

function piece(id: string, contentHash: string, name?: string): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: `furniture:${id}`,
    kind: 'furniture',
    floorId: 'g',
    footprintCorners: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    elevationZ: 0,
    height: 800,
    assetRef: { scope: 'project', contentHash },
    ...(name === undefined ? {} : { name }),
  })
}

const siblings = [
  piece('named', 'hash-armchair', 'Reading Nook Chair'),
  piece('armchair-a', 'hash-armchair'),
  piece('unknown', 'hash-unknown'),
  piece('armchair-b', 'hash-armchair'),
]
const assetNames = new Map([['hash-armchair', 'Armchair']])
const context: LabelContext<FurnitureSceneNode> = { siblings, assetNames }
const withoutCatalog: LabelContext<FurnitureSceneNode> = { siblings }

describe('furnitureLabel', () => {
  it('gives the name of a named piece and uses no number', () => {
    expect(furnitureLabel(siblings[0]!, 0, context)).toBe('Reading Nook Chair')
  })

  it('names an unnamed piece by its catalog name and numbers it within that name', () => {
    expect(furnitureLabel(siblings[1]!, 1, context)).toBe('Armchair 1')
    expect(furnitureLabel(siblings[3]!, 3, context)).toBe('Armchair 2')
  })

  it('numbers a piece with neither a name nor a catalog name by its index from 1', () => {
    expect(furnitureLabel(siblings[2]!, 2, context)).toBe('Furniture 3')
  })

  it('numbers an unnamed piece by its index when the caller has no catalog names', () => {
    expect(furnitureLabel(siblings[1]!, 1, withoutCatalog)).toBe('Furniture 2')
  })

  it.each([
    ['whitespace-only', '   '],
    ['empty', ''],
  ])('numbers a piece with a %s name as if it had no name', (_description, name) => {
    const blankNamed = [piece('blank', 'hash-unknown', name)]

    expect(furnitureLabel(blankNamed[0]!, 0, { siblings: blankNamed })).toBe('Furniture 1')
  })
})
