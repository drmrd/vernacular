import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { DiscardDialog } from './discard-dialog'
import { ExportMenu } from './export-menu'
import { ProjectMenu } from './project-menu'

afterEach(cleanup)

const NAME = 'Eastmore Farmstead'

/** An action of an entry that notes where the focus is when it runs. */
function watchedAction() {
  const focusedAtChoice: (Element | null)[] = []
  const action = vi.fn(() => void focusedAtChoice.push(document.activeElement))
  return { action, focusedAtChoice }
}

interface Entry {
  readonly menu: string
  readonly item: RegExp
  readonly show: (action: () => void) => ReactElement
}

const exportEntry = (item: RegExp, show: Entry['show']): Entry => ({ menu: 'Export', item, show })

const ENTRIES: [string, Entry][] = [
  ['the bundle', exportEntry(/bundle/i, (run) => <ExportMenu onExportBundle={run} />)],
  ['the SVG plan', exportEntry(/svg/i, (run) => <ExportMenu onExportPlan={run} />)],
  ['the PNG image', exportEntry(/png/i, (run) => <ExportMenu onExportImage={run} />)],
  ['the PDF', exportEntry(/pdf/i, (run) => <ExportMenu onExportPdf={run} />)],
  ['Save', { menu: 'Project', item: /^save$/i, show: (run) => <ProjectMenu onSave={run} /> }],
  [
    'a recent project',
    {
      menu: 'Project',
      item: /eastmore farmstead/i,
      show: (run) => <ProjectMenu onOpenRecent={run} recentProjects={[{ id: 'p1', name: NAME }]} />,
    },
  ],
]

type Way = (user: UserEvent, item: HTMLElement) => Promise<void>

const WAYS: [string, Way][] = [
  ['a click', (user, item) => user.click(item)],
  [
    'Enter',
    async (user, item) => {
      item.focus()
      await user.keyboard('{Enter}')
    },
  ],
]

describe.each(WAYS)('an entry of a header menu chosen with %s', (_way, choose) => {
  it.each(ENTRIES)(
    'runs %s once, with the menu closed and the focus on its button',
    async (_name, { menu, item, show }) => {
      const user = userEvent.setup()
      const { action, focusedAtChoice } = watchedAction()
      render(show(action))
      const menuButton = screen.getByRole('button', { name: menu })
      await user.click(menuButton)

      await choose(user, screen.getByRole('menuitem', { name: item }))

      expect(action).toHaveBeenCalledTimes(1)
      expect(focusedAtChoice).toEqual([menuButton])
      expect(screen.queryByRole('menu')).toBeNull()
      expect(menuButton).toHaveFocus()
    },
  )
})

/** The Project menu, with a New project entry that asks before it throws work away. */
function MenuThatAsks() {
  const [isAsking, setAsking] = useState(false)
  const answer = () => setAsking(false)
  return (
    <>
      <ProjectMenu onNewProject={() => setAsking(true)} />
      <DiscardDialog open={isAsking} projectName={NAME} onConfirm={answer} onCancel={answer} />
    </>
  )
}

describe('an entry that opens something that takes the focus', () => {
  it('gets the focus back on the menu button when its dialog closes', async () => {
    const user = userEvent.setup()
    render(<MenuThatAsks />)
    await user.click(screen.getByRole('button', { name: 'Project' }))
    await user.click(screen.getByRole('menuitem', { name: 'New project' }))

    await user.click(screen.getByRole('button', { name: /cancel/i }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Project' })).toHaveFocus()
  })

  it('leaves the focus in the rename form that Rename opens', async () => {
    const user = userEvent.setup()
    render(<ProjectMenu projectName={NAME} onRename={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Project' }))

    await user.click(screen.getByRole('menuitem', { name: 'Rename' }))

    expect(screen.getByRole('textbox', { name: 'Project name' })).toHaveFocus()
  })
})
