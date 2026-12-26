import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEditorShell } from './editor-shell-test-support'
import { addFloor } from '../../core'

const TYPED_NAME = 'First Floor'

async function startRenameWithTwoFloors() {
  const user = userEvent.setup()
  const rendered = renderEditorShell()
  act(() => rendered.session.dispatch(addFloor('2nd Floor')))
  await user.click(screen.getByRole('button', { name: /rename floor/i }))
  const dispatch = vi.spyOn(rendered.session, 'dispatch')
  return { user, dispatch, ...rendered }
}

type Renaming = Awaited<ReturnType<typeof startRenameWithTwoFloors>>

const nameField = () => screen.queryByRole('textbox', { name: /floor name/i })
const floorNames = ({ session }: Renaming) => session.getProject().floors.map(({ name }) => name)
const tab = (name: string) => screen.getByRole('button', { name })

async function typeName({ user }: Renaming, name: string) {
  const field = screen.getByRole('textbox', { name: /floor name/i })
  await user.clear(field)
  await user.type(field, name)
}

const chooseOtherTab = ({ user }: Renaming) => user.click(tab('2nd Floor'))

function setOtherFloorActive({ session, activeFloor }: Renaming) {
  act(() => activeFloor.setActiveFloorId(session.getProject().floors[1]!.id))
}

describe('renaming the active floor from the status bar', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('undoes two renames in a row in two steps, the first giving back the first name', async () => {
    const user = userEvent.setup()
    const { session } = renderEditorShell({ props: {} })

    for (const name of ['Main', 'Parlor']) {
      await user.click(screen.getByRole('button', { name: /rename floor/i }))
      const input = screen.getByRole('textbox', { name: /floor name/i })
      await user.clear(input)
      await user.type(input, `${name}{Enter}`)
    }
    expect(session.getProject().floors[0]?.name).toBe('Parlor')
    act(() => session.undo())
    expect(session.getProject().floors[0]?.name).toBe('Main')
    act(() => session.undo())

    expect(session.getProject().floors[0]?.name).toBe('Ground')
    expect(session.canUndo()).toBe(false)
  })
})

describe('a change of the active floor while a floor is being renamed', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it.each([
    ['the other floor tab', chooseOtherTab],
    ['the active floor store', setOtherFloorActive],
  ])(
    'saves the typed name on the floor whose rename was started, on a change through %s',
    async (_way, changeFloor) => {
      const renaming = await startRenameWithTwoFloors()
      await typeName(renaming, TYPED_NAME)

      await changeFloor(renaming)

      expect(floorNames(renaming)).toEqual([TYPED_NAME, '2nd Floor'])
      expect(nameField()).not.toBeInTheDocument()
      expect(tab('2nd Floor')).toHaveAttribute('aria-pressed', 'true')
      act(() => renaming.session.undo())
      expect(floorNames(renaming)).toEqual(['Ground', '2nd Floor'])
    },
  )

  it('closes the rename without a command when nothing was typed', async () => {
    const renaming = await startRenameWithTwoFloors()

    await chooseOtherTab(renaming)

    expect(nameField()).not.toBeInTheDocument()
    expect(renaming.dispatch).not.toHaveBeenCalled()
  })

  it('keeps an undo made during the rename when nothing was typed', async () => {
    const renaming = await startRenameWithTwoFloors()
    await typeName(renaming, 'Main')
    await renaming.user.keyboard('{Enter}')
    await renaming.user.click(screen.getByRole('button', { name: /rename floor/i }))
    expect(nameField()).toHaveValue('Main')
    renaming.dispatch.mockClear()

    await renaming.user.click(screen.getByRole('button', { name: 'Undo' }))
    await chooseOtherTab(renaming)

    expect(renaming.dispatch).not.toHaveBeenCalled()
    expect(floorNames(renaming)).toEqual(['Ground', '2nd Floor'])
    expect(renaming.session.canRedo()).toBe(true)
    expect(nameField()).not.toBeInTheDocument()
  })

  it('closes the rename and renames no floor when the field was cleared', async () => {
    const renaming = await startRenameWithTwoFloors()
    await renaming.user.clear(screen.getByRole('textbox', { name: /floor name/i }))

    await chooseOtherTab(renaming)

    expect(nameField()).not.toBeInTheDocument()
    expect(floorNames(renaming)).toEqual(['Ground', '2nd Floor'])
    expect(renaming.dispatch).not.toHaveBeenCalled()
  })

  it('closes the rename for good, without a command, when an undo takes the floor away', async () => {
    const user = userEvent.setup()
    const { session } = renderEditorShell()
    act(() => session.dispatch(addFloor('2nd Floor')))
    await user.click(tab('2nd Floor'))
    await user.click(screen.getByRole('button', { name: /rename floor/i }))
    await user.type(screen.getByRole('textbox', { name: /floor name/i }), ' attic')
    const dispatch = vi.spyOn(session, 'dispatch')

    act(() => session.undo())
    expect(nameField()).not.toBeInTheDocument()
    act(() => session.redo())

    expect(nameField()).not.toBeInTheDocument()
    expect(dispatch).not.toHaveBeenCalled()
  })
})
