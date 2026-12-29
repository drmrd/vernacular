import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EditorSessionProvider } from '../../../bridge'
import {
  addBay,
  addChimney,
  moveWallEndpoint,
  type Project,
  type ProjectCommand,
} from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { EAST_STACK } from '../../../core/commands/handlers/porch-steps-beside-house-test-support'
import { fence, houseWith } from '../../../core/porch/flight-beside-house-test-support'
import { createEditorSession } from '../../../session/testing'
import { ToastRegion } from '../../design-system'
import { NotificationProvider } from '../../design-system/notifications/use-notifications'
import { useStepsInTheWayToast } from './use-steps-in-the-way-toast'

function Listener() {
  useStepsInTheWayToast()
  return null
}

/** The hook beside the toasts, and the way to make an edit and let its turn end. */
function renderTheToasts(project: Project) {
  const session = createEditorSession(project)
  render(
    <NotificationProvider>
      <EditorSessionProvider session={session}>
        <Listener />
        <ToastRegion />
      </EditorSessionProvider>
    </NotificationProvider>,
  )
  return async (command: ProjectCommand) => {
    await act(async () => {
      session.dispatch(command)
    })
  }
}

const sentence = (part: string) => `The porch steps now run into ${part}.`

const MEETINGS: [string, Project, ProjectCommand][] = [
  ['a bay window', houseWith(), addBay('ground', southBay())],
  [
    'a wall of the house',
    houseWith({ walls: [fence(-2500)] }),
    moveWallEndpoint('ground', 'fence', 'end', { x: 2600, y: -500 }),
  ],
  ['a chimney', houseWith(), addChimney(EAST_STACK)],
]

describe('the message that porch steps now run into the house', () => {
  afterEach(cleanup)

  it.each(MEETINGS)('says that they run into %s', async (part, project, command) => {
    const edit = renderTheToasts(project)

    await edit(command)

    expect(screen.getByRole('status')).toHaveTextContent(sentence(part))
    expect(screen.getByRole('status')).toHaveAttribute('data-severity', 'warning')
  })

  it('gives way to the message of a later meeting', async () => {
    const edit = renderTheToasts(houseWith())

    await edit(addBay('ground', southBay()))
    await edit(addChimney(EAST_STACK))

    expect(screen.getAllByText(/porch steps now run into/)).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent(sentence('a chimney'))
  })
})
