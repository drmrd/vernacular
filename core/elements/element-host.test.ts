import { describe, expect, it } from 'vitest'
import { removeElements } from '../commands/handlers/element-commands'
import {
  elementDispatcher,
  elementDocument,
  elementKeysOf,
  ids,
} from '../commands/handlers/element-commands-test-support'
import { createOpening, createWall } from '../model/factories'
import type { Opening, Project } from '../model/types'
import { openingKind } from '../scene/opening-kind'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'
import { createElementKindRegistry } from './element-kind'
import { testElementKind } from './element-kind-test-support'
import { floorWith, projectWith } from './edit-test-support'
import type { ElementRef } from './element-ref'

/** An invented kind that hangs on a wall: the furniture piece of the fixture stands for its record. */
function ledgeKind(received: ElementRef[][]) {
  return testElementKind({
    id: 'ledge',
    withoutHosted: (project: Project, removed: readonly ElementRef[]): Project => {
      received.push([...removed])
      const wallGone = removed.some((ref) => ref.kind === 'wall' && ref.id === ids.mainWall)
      if (!wallGone) return project
      return {
        ...project,
        floors: project.floors.map((floor) => ({
          ...floor,
          furniture: floor.furniture.filter((piece) => piece.id !== ids.furniture),
        })),
      }
    },
  })
}

function withLedgeKind(received: ElementRef[][]) {
  return createElementKindRegistry([...BUILTIN_ELEMENT_KINDS.kinds, ledgeKind(received)])
}

describe('the shared remove command and the kinds that are hosted', () => {
  it('lets a kind drop what stood on a removed wall, in the same undo step', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project, withLedgeKind([]))

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: ids.mainWall }]))

    expect(elementKeysOf(project)).not.toContain(`wall:${ids.mainWall}`)
    expect(elementKeysOf(project)).not.toContain(`furniture:${ids.furniture}`)
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('gives each kind the references that the command removed, in their order', () => {
    const received: ElementRef[][] = []
    const refs = [
      { kind: 'wall', id: ids.mainWall },
      { kind: 'dimension', id: ids.spareDimension },
    ]

    elementDispatcher(elementDocument(), withLedgeKind(received)).dispatch(removeElements(refs))

    expect(received).toEqual([refs])
  })

  it('leaves what stood on other walls when the removed wall hosts nothing of that kind', () => {
    const project = elementDocument()
    const dispatcher = elementDispatcher(project, withLedgeKind([]))

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: ids.sideWall }]))

    expect(elementKeysOf(project)).toContain(`furniture:${ids.furniture}`)
  })
})

describe('the opening kind as a hosted kind', () => {
  function door(id: string, hostWallId: string): Opening {
    return createOpening({ id, type: 'door', hostWallId, position: 1000 })
  }

  function without(project: Project, ...removed: ElementRef[]): Project {
    const result = openingKind.withoutHosted?.(project, removed)
    if (result === undefined) throw new Error('the opening kind has no withoutHosted')
    return result
  }

  it('drops the openings hosted on a removed wall and keeps the others as the same objects', () => {
    const kept = door('d3', 'b')
    const project = projectWith([
      floorWith('ground', {
        walls: [createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'a' })],
        openings: [door('d1', 'a'), door('d2', 'a'), kept],
      }),
    ])

    const floor = without(project, { kind: 'wall', id: 'a' }).floors[0]

    expect(floor?.openings).toEqual([kept])
    expect(floor?.openings[0]).toBe(kept)
  })

  it('drops the openings of a removed wall on a floor that is not the first', () => {
    const ground = floorWith('ground', { openings: [door('d2', 'b')] })
    const project = projectWith([ground, floorWith('upper', { openings: [door('d1', 'a')] })])

    const result = without(project, { kind: 'wall', id: 'a' })

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.openings).toEqual([])
  })

  it('ignores removed elements that are not walls and returns the project it received', () => {
    const project = projectWith([floorWith('ground', { openings: [door('d1', 'a')] })])

    expect(without(project, { kind: 'furniture', id: 'a' })).toBe(project)
  })
})
