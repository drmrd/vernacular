import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { translateElements } from '../commands/handlers/element-commands'
import {
  elementDispatcher,
  elementDocument,
  ids,
} from '../commands/handlers/element-commands-test-support'
import type { Point, Project } from '../model/types'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'
import { createElementKindRegistry } from './element-kind'
import { testElementKind } from './element-kind-test-support'
import type { ElementRef } from './element-ref'

const DELTA: Point = { x: 250, y: -125 }
const LEDGE = 'ledge-1'

/** An invented kind that hangs on the main wall and slides when it is translated on its own. */
function ledgeKind(translated: string[]) {
  return testElementKind({
    id: 'ledge',
    hostOf: (_project: Project, id: string): ElementRef | undefined =>
      id === LEDGE ? { kind: 'wall', id: ids.mainWall } : undefined,
    translate: (project: Project, named: readonly string[]): Project => {
      translated.push(...named)
      return project
    },
  })
}

function dispatchWithLedge(refs: readonly ElementRef[]): string[] {
  const translated: string[] = []
  const registry = createElementKindRegistry([
    ...BUILTIN_ELEMENT_KINDS.kinds,
    ledgeKind(translated),
  ])

  elementDispatcher(elementDocument(), registry).dispatch(translateElements(refs, DELTA))

  return translated
}

describe('the shared translate command and the kinds that are hosted', () => {
  it('does not also translate an element that stands on a host it moves', () => {
    const translated = dispatchWithLedge([
      { kind: 'wall', id: ids.mainWall },
      { kind: 'ledge', id: LEDGE },
    ])

    expect(translated).toEqual([])
  })

  it('translates an element that is named alone, or with a host that is not its own', () => {
    expect(dispatchWithLedge([{ kind: 'ledge', id: LEDGE }])).toEqual([LEDGE])
    expect(
      dispatchWithLedge([
        { kind: 'wall', id: ids.sideWall },
        { kind: 'ledge', id: LEDGE },
      ]),
    ).toEqual([LEDGE])
  })
})

describe('the shared translate command on a wall and its bay', () => {
  const WALL: ElementRef = { kind: 'wall', id: 'south' }
  const BAY: ElementRef = { kind: 'bay', id: 'bay-1' }

  function house(): Project {
    return houseProject(houseFloor([southBay()]))
  }

  it('moves the wall once and keeps the bay at its distance along the wall', () => {
    const project = house()
    const bayBefore = structuredClone(project.floors[0]?.bays)

    elementDispatcher(project).dispatch(translateElements([WALL, BAY], { x: 1000, y: -125 }))

    const wall = project.floors[0]?.walls.find(({ id }) => id === 'south')
    expect(wall?.start).toEqual({ x: 1000, y: -125 })
    expect(wall?.end).toEqual({ x: 9000, y: -125 })
    expect(project.floors[0]?.bays).toEqual(bayBefore)
  })

  it('slides the bay along its wall when the wall is not moved with it', () => {
    const project = house()
    const north: ElementRef = { kind: 'wall', id: 'north' }

    elementDispatcher(project).dispatch(translateElements([north, BAY], { x: 1000, y: 0 }))

    expect(project.floors[0]?.bays?.[0]?.position).toBe(5000)
  })

  it('restores the wall and the bay together with one undo', () => {
    const project = house()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(translateElements([WALL, BAY], DELTA))
    dispatcher.undo()

    expect(project).toEqual(before)
  })
})
