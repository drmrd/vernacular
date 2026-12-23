import { isDeepStrictEqual } from 'node:util'
import { describe, expect, it } from 'vitest'
import { renameProject } from './handlers/project-commands'
import type { ProjectCommandType } from './project-command-map'
import { fullRegistry, projectDispatcher, sampleOf } from './testing/sample-results'
import { schemaFixture } from './testing/schema-fixture'

type Sent = ReturnType<ReturnType<typeof projectDispatcher>['dispatch']> | 'failed'

function applyOnce(type: ProjectCommandType) {
  const project = schemaFixture()
  const dispatcher = projectDispatcher(project)
  const command = sampleOf(type, project)
  dispatcher.dispatch(structuredClone(command))
  return { project, dispatcher, command }
}

// A command that cannot be sent a second time, such as one that adds an id that now exists, throws.
function sendAgain({ dispatcher, command }: ReturnType<typeof applyOnce>): Sent {
  try {
    return dispatcher.dispatch(structuredClone(command))
  } catch {
    return 'failed'
  }
}

describe('every registered command sent a second time', () => {
  it.each(fullRegistry().types())(
    '%s is applied only when it changed the document, so it adds no undo step otherwise',
    (type) => {
      const sent = applyOnce(type)
      const before = structuredClone(sent.project)

      const outcome = sendAgain(sent)

      const changedDocument = !isDeepStrictEqual(sent.project, before)
      expect(outcome !== 'failed' && outcome.status === 'applied').toBe(changedDocument)
    },
  )

  it.each(fullRegistry().types())(
    '%s keeps the redo stack unless it changed the document',
    (type) => {
      const sent = applyOnce(type)
      sent.dispatcher.dispatch(renameProject('A later name'))
      sent.dispatcher.undo()
      const before = structuredClone(sent.project)

      sendAgain(sent)

      const changedDocument = !isDeepStrictEqual(sent.project, before)
      expect(sent.dispatcher.canRedo()).toBe(!changedDocument)
    },
  )
})
