import { describe, expect, it, vi } from 'vitest'
import { createElementKindRegistry } from '../../elements/element-kind'
import { testElementKind } from '../../elements/element-kind-test-support'
import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import type { Project } from '../../model/types'
import { registerElementCommands, removeElements } from './element-commands'
import {
  elementDispatcher,
  elementDocument,
  elementKeysOf,
  expectCauseToMatch,
  ids,
} from './element-commands-test-support'

const FIVE_KINDS = [
  { kind: 'wall', id: ids.sideWall },
  { kind: 'furniture', id: ids.furniture },
  { kind: 'stair', id: ids.spareStair },
  { kind: 'chimney', id: ids.spareChimney },
  { kind: 'roof', id: ids.spareRoof },
]
const FIVE_KEYS = FIVE_KINDS.map((ref) => `${ref.kind}:${ref.id}`)

function topLevelSlices(project: Project): Record<string, unknown> {
  return { ...project }
}

describe('the elements/remove command', () => {
  it('removes a wall, a furniture piece, a stair, a chimney stack, and a roof, and one undo restores the document', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(removeElements(FIVE_KINDS))

    for (const key of FIVE_KEYS) {
      expect(elementKeysOf(project)).not.toContain(key)
    }
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('removes the same elements again on redo after an undo', () => {
    const project = elementDocument()
    const dispatcher = elementDispatcher(project)
    dispatcher.dispatch(removeElements(FIVE_KINDS))
    const removed = structuredClone(project)

    dispatcher.undo()
    dispatcher.redo()

    expect(project).toEqual(removed)
  })

  it('removes a wall and its opening together, with the same result for the kinds in reverse order', () => {
    const refs = [
      { kind: 'wall', id: ids.sideWall },
      { kind: 'opening', id: ids.sideOpening },
    ]
    const builtIn = elementDocument()
    const reversed = elementDocument()

    elementDispatcher(builtIn).dispatch(removeElements(refs))
    elementDispatcher(
      reversed,
      createElementKindRegistry([...BUILTIN_ELEMENT_KINDS.kinds].reverse()),
    ).dispatch(removeElements(refs))

    expect(elementKeysOf(builtIn)).not.toContain(`wall:${ids.sideWall}`)
    expect(elementKeysOf(builtIn)).not.toContain(`opening:${ids.sideOpening}`)
    expect(reversed).toEqual(builtIn)
  })

  it('skips a reference whose kind has no remove and removes the others', () => {
    const project = elementDocument()

    elementDispatcher(project).dispatch(
      removeElements([
        { kind: 'room', id: ids.roomKey },
        { kind: 'wall', id: ids.sideWall },
      ]),
    )

    expect(elementKeysOf(project)).not.toContain(`wall:${ids.sideWall}`)
    expect(project.roomRecords).toEqual(elementDocument().roomRecords)
  })

  it('throws for a reference whose kind is not registered and leaves the document unchanged', () => {
    const project = elementDocument()
    const before = structuredClone(project)

    expectCauseToMatch(
      () =>
        elementDispatcher(project).dispatch(
          removeElements([
            { kind: 'wall', id: ids.sideWall },
            { kind: 'unregistered', id: 'x' },
          ]),
        ),
      /unregistered/,
    )

    expect(project).toEqual(before)
  })

  it('changes no top-level slice when its references name nothing', () => {
    const project = elementDocument()
    const slices = topLevelSlices(project)

    elementDispatcher(project).dispatch(
      removeElements([
        { kind: 'wall', id: 'missing' },
        { kind: 'stair', id: 'missing' },
        { kind: 'chimney', id: 'missing' },
        { kind: 'roof', id: 'missing' },
      ]),
    )

    for (const [key, slice] of Object.entries(slices)) {
      expect(project[key as keyof Project]).toBe(slice)
    }
  })

  it('keeps the slices that no kind changed as the same objects', () => {
    const project = elementDocument()
    const { meta, stairs } = project

    elementDispatcher(project).dispatch(removeElements([{ kind: 'wall', id: ids.sideWall }]))

    expect(project.meta).toBe(meta)
    expect(project.stairs).toBe(stairs)
  })

  it('leaves no chimneys key after the last chimney stack goes, and undo brings the key back', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(
      removeElements([
        { kind: 'chimney', id: ids.mainChimney },
        { kind: 'chimney', id: ids.spareChimney },
      ]),
    )

    expect(Object.hasOwn(project, 'chimneys')).toBe(false)
    dispatcher.undo()
    expect(Object.hasOwn(project, 'chimneys')).toBe(true)
    expect(project).toEqual(before)
  })

  it('hands a kind exactly its own ids in the order of the references, and the project', () => {
    const remove = vi.fn((project: Project) => project)
    const kinds = createElementKindRegistry([testElementKind({ id: 'thing', remove })])
    const project = elementDocument()
    const registry = new CommandRegistry<Project, ProjectCommandMap>()
    registerElementCommands(registry, kinds)

    const things = ['b', 'a', 'c'].map((id) => ({ kind: 'thing', id }))
    new Dispatcher(project, registry).dispatch(removeElements(things))

    expect(remove).toHaveBeenCalledTimes(1)
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ meta: project.meta }), [
      'b',
      'a',
      'c',
    ])
  })
})
