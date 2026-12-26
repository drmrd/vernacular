import { describe, expect, it, vi } from 'vitest'
import { createClipboardStore, createSelectionStore, type ClipboardStore } from '../../bridge'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  WALL_NODE_PREFIX,
  createFloor,
  decodeDocument,
  encodeDocument,
  type ClipboardSnapshot,
  type Project,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import {
  buildEditorWithSelectedWall,
  pressOn,
  settlePendingPaste,
  type Editor,
} from './selection-keyboard-test-support'

const LEFT_OUT =
  'Some details of the copied elements come from a newer version of Vernacular and were left out.'
const OTHER_VERSION =
  'These elements come from a version of Vernacular that uses another file format, so nothing was pasted.'
const NOT_VALID = 'The copied elements do not fit the file format, so nothing was pasted.'

const UNKNOWN = 'addedLater'
const SURVEY_KEY = 'com.example.survey'
const EXTENSIONS = { [SURVEY_KEY]: { [UNKNOWN]: 'kept' } }

/** A wall with a door, a bay, and a dimension, each with data under `extensions`. */
function surveyedHouse(): Project {
  const wall = houseWall('south', { x: 0, y: 0 }, { x: 8000, y: 0 })
  const door = {
    id: 'door-1',
    type: 'single-swing-door',
    hostWallId: 'south',
    position: 1000,
    width: 900,
    height: 2100,
    sillHeight: 0,
    orientation: { hinge: 'start' as const, facing: 'positive' as const },
    extensions: EXTENSIONS,
  }
  const dimension = {
    id: 'dimension-1',
    start: { x: 0, y: 0 },
    end: { x: 8000, y: 0 },
    offset: 900,
    extensions: EXTENSIONS,
  }
  return houseProject(
    houseFloor([southBay({ extensions: EXTENSIONS })], {
      walls: [{ ...wall, extensions: EXTENSIONS }],
      openings: [door],
      dimensions: [dimension],
    }),
  )
}

type Part = (project: Project) => object
const wallPart: Part = (project) => project.floors[0]!.walls[0]!
const openingPart: Part = (project) => project.floors[0]!.openings[0]!
const dimensionPart: Part = (project) => project.floors[0]!.dimensions[0]!
const bayPart: Part = (project) => project.floors[0]!.bays![0]!
const orientationPart: Part = (project) => project.floors[0]!.openings[0]!.orientation!

function reopened(project: Project) {
  return decodeDocument(encodeDocument(project, undefined).bytes)
}

/** The project as a newer build saved it, with a field this build does not know on each part. */
function savedByNewerBuild(parts: readonly Part[]): Project {
  const project = surveyedHouse()
  project.meta.schemaRevision = CURRENT_SCHEMA_REVISION + 1
  for (const part of parts) Object.assign(part(project), { [UNKNOWN]: 'yes' })
  const result = reopened(project)
  if (!result.ok) throw new Error(`The newer project did not open: ${result.failure.kind}`)
  return result.value.project
}

function editorOf(project: Project): Editor {
  const session = createEditorSession(project)
  return { session, selection: createSelectionStore(), floorId: HOUSE_FLOOR_ID }
}

function ordinaryEditor(schemaRevision?: number): Editor {
  const project = houseProject(createFloor('Ground', { id: HOUSE_FLOOR_ID }))
  if (schemaRevision !== undefined) project.meta.schemaRevision = schemaRevision
  return editorOf(project)
}

function copyEverything(source: Editor): ClipboardStore {
  source.selection.setSelection(
    [`${WALL_NODE_PREFIX}south`, 'opening:door-1', 'dimension:dimension-1'].map(elementRefOf),
  )
  return pressOn(source, 'c').clipboard
}

async function paste(target: Editor, clipboard: ClipboardStore) {
  const showRefusal = vi.fn()
  pressOn(target, 'v', { clipboard, showRefusal })
  await settlePendingPaste()
  return showRefusal
}

function clipboardHolding(snapshot: ClipboardSnapshot): ClipboardStore {
  const clipboard = createClipboardStore()
  clipboard.write(snapshot)
  return clipboard
}

/** The parts that a paste appended: the last of each list of the first floor. */
function pastedParts(editor: Editor) {
  const floor = editor.session.getProject().floors[0]!
  return [floor.walls, floor.openings, floor.dimensions, floor.bays ?? []].map((list) =>
    list.at(-1),
  )
}

async function expectLeftOutAndOpenable(target: Editor, clipboard: ClipboardStore) {
  const showRefusal = await paste(target, clipboard)

  expect(reopened(target.session.getProject())).toMatchObject({ ok: true })
  expect(showRefusal.mock.calls).toEqual([[LEFT_OUT]])
  for (const pasted of pastedParts(target)) {
    expect(pasted).toMatchObject({ extensions: EXTENSIONS })
  }
}

describe('pasting from a project of a newer build into an ordinary one', () => {
  it.each([
    { name: 'a wall', part: wallPart },
    { name: 'an opening', part: openingPart },
    { name: 'a dimension', part: dimensionPart },
    { name: 'a bay', part: bayPart },
    { name: 'a nested object', part: orientationPart },
  ])('leaves out the unknown field of $name, and the project still opens', async ({ part }) => {
    const source = editorOf(savedByNewerBuild([part]))

    await expectLeftOutAndOpenable(ordinaryEditor(), copyEverything(source))
  })
})

describe('pasting fields this build does not know where they cannot be trusted', () => {
  it('keeps them, with no sentence, inside the newer project they come from', async () => {
    const parts = [wallPart, openingPart, dimensionPart, bayPart]
    const editor = editorOf(savedByNewerBuild(parts))

    const showRefusal = await paste(editor, copyEverything(editor))

    for (const pasted of pastedParts(editor)) {
      expect(pasted).toMatchObject({ [UNKNOWN]: 'yes', extensions: EXTENSIONS })
    }
    expect(editor.session.getProject().floors[0]!.walls).toHaveLength(2)
    expect(showRefusal).not.toHaveBeenCalled()
  })

  it('leaves them out of a copy with no source, even in a newer project', async () => {
    const editor = editorOf(savedByNewerBuild([wallPart]))
    const { walls, openings, dimensions, bays } = copyEverything(editor).read()!

    const clipboard = clipboardHolding({ walls, openings, dimensions, bays: bays! })
    await expectLeftOutAndOpenable(editor, clipboard)

    expect(pastedParts(editor)[0]).not.toHaveProperty(UNKNOWN)
  })

  it.each([
    { name: 'no stored revision', revision: undefined },
    { name: "this build's revision", revision: CURRENT_SCHEMA_REVISION },
  ])(
    "leaves them out of a copy at this build's revision, into a project with $name",
    async ({ revision }) => {
      const copied = copyEverything(editorOf(savedByNewerBuild([wallPart]))).read()!
      const source = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        schemaRevision: CURRENT_SCHEMA_REVISION,
      }

      await expectLeftOutAndOpenable(
        ordinaryEditor(revision),
        clipboardHolding({ ...copied, source }),
      )
    },
  )
})

function wallSnapshot(): ClipboardSnapshot {
  const walls = [houseWall('copied', { x: 0, y: 0 }, { x: 500, y: 0 })]
  return { walls, openings: [], dimensions: [] }
}

function snapshotOfAnotherVersion(): ClipboardSnapshot {
  const source = {
    schemaVersion: CURRENT_SCHEMA_VERSION + 1,
    schemaRevision: CURRENT_SCHEMA_REVISION,
  }
  return { ...wallSnapshot(), source }
}

function snapshotOfAWallWithoutAnEnd(): ClipboardSnapshot {
  const snapshot = wallSnapshot()
  Reflect.deleteProperty(snapshot.walls[0]!, 'end')
  return snapshot
}

describe('a paste that is refused', () => {
  it.each([
    { name: 'another schema version', build: snapshotOfAnotherVersion, sentence: OTHER_VERSION },
    { name: 'a wall without an end', build: snapshotOfAWallWithoutAnEnd, sentence: NOT_VALID },
  ])('says why for $name, and changes nothing', async ({ build, sentence }) => {
    const target = buildEditorWithSelectedWall()
    const before = structuredClone(target.session.getProject())
    const selected = [...target.selection.getSelectedIds()]
    const changed = vi.fn()
    target.session.subscribe(changed)

    const showRefusal = await paste(target, clipboardHolding(build()))

    expect(showRefusal.mock.calls).toEqual([[sentence]])
    expect(changed).not.toHaveBeenCalled()
    expect(target.session.getProject()).toEqual(before)
    expect([...target.selection.getSelectedIds()]).toEqual(selected)
  })
})
