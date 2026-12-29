import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EditorSessionProvider } from '../../../bridge'
import {
  addBay,
  addChimney,
  moveBay,
  moveWallEndpoint,
  type Project,
  type ProjectCommand,
} from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { EAST_STACK } from '../../../core/commands/handlers/porch-steps-beside-house-test-support'
import {
  boxBay,
  fence,
  flight,
  houseWith,
  IN_FRONT,
  porchOf,
} from '../../../core/porch/flight-beside-house-test-support'
import { createEditorSession } from '../../../session/testing'
import { ToastRegion } from '../../design-system'
import {
  NotificationProvider,
  useNotifications,
  type NotificationApi,
} from '../../design-system/notifications/use-notifications'
import { useStepsInTheWayToast } from './use-steps-in-the-way-toast'

type Edit = ProjectCommand | 'undo'

function Listener({ onToasts }: { onToasts: (toasts: NotificationApi) => void }) {
  useStepsInTheWayToast()
  onToasts(useNotifications())
  return null
}

/**
 * The hook beside the toasts, with the ways to make an edit and let its turn end, to go on to a
 * session on another project under the same toasts, and to show a toast of another kind.
 */
function renderTheToasts(project: Project) {
  let session = createEditorSession(project)
  let toasts: NotificationApi | undefined
  const tree = () => (
    <NotificationProvider>
      <EditorSessionProvider session={session}>
        <Listener onToasts={(current) => (toasts = current)} />
        <ToastRegion />
      </EditorSessionProvider>
    </NotificationProvider>
  )
  const view = render(tree())
  return {
    edit: async (edit: Edit) => {
      await act(async () => {
        if (edit === 'undo') session.undo()
        else session.dispatch(edit)
      })
    },
    openProject: async (next: Project) => {
      session = createEditorSession(next)
      await act(async () => view.rerender(tree()))
    },
    inform: (message: string) => act(() => void toasts?.info(message)),
  }
}

const sentence = (part: string) => `The porch steps now run into ${part}.`

const SOUTH_BAY = addBay('ground', southBay())

const MEETINGS: [string, Project, ProjectCommand][] = [
  ['a bay window', houseWith(), SOUTH_BAY],
  [
    'a wall of the house',
    houseWith({ walls: [fence(-2500)] }),
    moveWallEndpoint('ground', 'fence', 'end', { x: 2600, y: -500 }),
  ],
  ['a chimney', houseWith(), addChimney(EAST_STACK)],
]

const frontBay = (id: string, position: number) =>
  addBay('ground', boxBay({ id, position, depth: 1500 }))

interface Meetings {
  project: Project
  first: Edit
  later: Edit[]
}

/** An edit that starts a meeting, and the edits after it that lead to the next one. */
const SECOND_MEETINGS: [string, Meetings][] = [
  [
    'a bay window moves out of the way and back',
    {
      project: houseWith(),
      first: SOUTH_BAY,
      later: [moveBay('ground', 'bay-1', 6000), moveBay('ground', 'bay-1', 4000)],
    },
  ],
  [
    'a bay window is added again after an undo',
    { project: houseWith(), first: SOUTH_BAY, later: ['undo', SOUTH_BAY] },
  ],
  [
    'a second bay window comes into the way',
    {
      project: houseWith({ porches: [porchOf(IN_FRONT, [flight('south', 3000)])] }),
      first: frontBay('a', 4400),
      later: [frontBay('b', 2500)],
    },
  ],
]

describe('the message that porch steps now run into the house', () => {
  afterEach(cleanup)

  it.each(MEETINGS)('says that they run into %s', async (part, project, command) => {
    const { edit } = renderTheToasts(project)

    await edit(command)

    expect(screen.getByRole('status')).toHaveTextContent(sentence(part))
    expect(screen.getByRole('status')).toHaveAttribute('data-severity', 'warning')
  })

  it('gives way to the message of a later meeting', async () => {
    const { edit } = renderTheToasts(houseWith())

    await edit(addBay('ground', southBay()))
    await edit(addChimney(EAST_STACK))

    expect(screen.getAllByText(/porch steps now run into/)).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent(sentence('a chimney'))
  })

  it.each(SECOND_MEETINGS)('is a new message when %s', async (_when, { project, first, later }) => {
    const { edit } = renderTheToasts(project)
    await edit(first)
    const earlier = screen.getByRole('status')

    for (const next of later) await edit(next)

    const shown = screen.getByRole('status')
    expect(shown).not.toBe(earlier)
    expect(shown).toHaveTextContent(sentence('a bay window'))
  })

  it('stays when the edit is undone', async () => {
    const { edit } = renderTheToasts(houseWith())
    await edit(SOUTH_BAY)
    const message = screen.getByRole('status')

    await edit('undo')

    expect(screen.getByRole('status')).toBe(message)
  })

  it('goes with its project', async () => {
    const { edit, openProject } = renderTheToasts(houseWith())
    await edit(SOUTH_BAY)

    await openProject(houseWith())

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await edit(SOUTH_BAY)
    expect(screen.getByRole('status')).toHaveTextContent(sentence('a bay window'))
  })

  it('leaves other toasts their places when a later message comes', async () => {
    const { edit, inform } = renderTheToasts(houseWith())
    inform('The file is saved.')
    inform('The export is ready.')

    await edit(SOUTH_BAY)
    await edit(addChimney(EAST_STACK))

    const [saved, ready, message, ...others] = screen.getAllByRole('status')
    expect(saved).toHaveTextContent('The file is saved.')
    expect(ready).toHaveTextContent('The export is ready.')
    expect(message).toHaveTextContent(sentence('a chimney'))
    expect(others).toEqual([])
  })
})
