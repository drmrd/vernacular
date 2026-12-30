import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  focus,
  focusOpacitySlider,
  leaveTheControls,
  openingTypeList,
  pickAnotherDoor,
  pickTool,
  renderShellWithDoor,
} from './chords-from-a-control-test-support'

const UNDO = '{Control>}z{/Control}'
const REDO = '{Control>}{Shift>}Z{/Shift}{/Control}'

beforeEach(() => {
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('undo and redo with the focus on a control of the inspector', () => {
  it('takes back the opening type of a list and gives it again', async () => {
    const { user, selectDoor, doorType } = renderShellWithDoor()
    selectDoor()
    const picked = await pickAnotherDoor(user)
    expect(doorType()).toBe(picked)
    expect(openingTypeList()).toHaveFocus()

    await user.keyboard(UNDO)

    expect(doorType()).toBe('single-swing-door')
    expect(openingTypeList()).toHaveValue('single-swing-door')
    expect(openingTypeList()).toHaveFocus()

    await user.keyboard(REDO)

    expect(doorType()).toBe(picked)
    expect(openingTypeList()).toHaveValue(picked)
  })

  it('takes back the tick of a checkbox and gives it again', async () => {
    const { user, selectDoor } = renderShellWithDoor()
    selectDoor()
    const mainEntrance = () => screen.getByRole('checkbox', { name: 'Main entrance' })
    await user.click(mainEntrance())
    expect(mainEntrance()).toBeChecked()
    expect(mainEntrance()).toHaveFocus()

    await user.keyboard(UNDO)

    expect(mainEntrance()).not.toBeChecked()

    await user.keyboard(REDO)

    expect(mainEntrance()).toBeChecked()
  })
})

/** One arrow press on a slider, as the browsers fire it: `input` and then `change`. */
function arrowPress(slider: HTMLElement, value: number): void {
  fireEvent.input(slider, { target: { value: String(value) } })
  fireEvent.change(slider)
}

describe('undo with the focus on the opacity slider', () => {
  it('takes back one arrow press at a time', async () => {
    const { user, slider, opacity } = await focusOpacitySlider()
    arrowPress(slider, 0.8)
    arrowPress(slider, 0.6)

    await user.keyboard(UNDO)

    expect(opacity()).toBeCloseTo(0.8)

    await user.keyboard(UNDO)

    expect(opacity()).toBe(1)
  })

  it('takes back the whole of a drag that has not ended', async () => {
    const { user, slider, opacity } = await focusOpacitySlider()
    fireEvent.input(slider, { target: { value: '0.8' } })
    fireEvent.input(slider, { target: { value: '0.6' } })
    expect(opacity()).toBeCloseTo(0.6)

    await user.keyboard(UNDO)

    expect(opacity()).toBe(1)
  })
})

describe('the other chords of the editor with the focus on a list', () => {
  it('opens the command palette', async () => {
    const { user, selectDoor } = renderShellWithDoor()
    selectDoor()
    focus(openingTypeList())

    await user.keyboard('{Control>}k{/Control}')

    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument()
  })

  it('saves once, in place of the save of the browser', () => {
    const onSave = vi.fn()
    const { selectDoor } = renderShellWithDoor({ props: { onSave } })
    selectDoor()
    focus(openingTypeList())

    const leftToBrowser = fireEvent.keyDown(openingTypeList(), { key: 's', ctrlKey: true })

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(leftToBrowser).toBe(false)
  })
})

describe('undo in a text field', () => {
  it('changes nothing in the project and is left to the browser', async () => {
    const { user, selectDoor, doorType } = renderShellWithDoor()
    selectDoor()
    const picked = await pickAnotherDoor(user)
    const width = screen.getByRole('textbox', { name: /^width/i })
    focus(width)

    const leftToBrowser = fireEvent.keyDown(width, { key: 'z', ctrlKey: true })

    expect(leftToBrowser).toBe(true)
    expect(doorType()).toBe(picked)
  })
})

const button = (name: string) => screen.getByRole('button', { name })

function viewShown() {
  return ['Plan view', 'Split view', '3D view', 'Drafting', 'Daylight'].map(
    (name) => `${name}: ${button(name).getAttribute('aria-pressed')}`,
  )
}

describe('a key without a chord on a focused list', () => {
  it.each(['{Delete}', '{Backspace}', '1', '2', '3', 't'])(
    'changes neither the project nor the view: %s',
    async (key) => {
      const { user, session, selectDoor } = renderShellWithDoor()
      selectDoor()
      const before = structuredClone(session.getProject())
      const view = viewShown()
      focus(openingTypeList())

      await user.keyboard(key)

      expect(session.getProject()).toEqual(before)
      expect(viewShown()).toEqual(view)
    },
  )
})

describe('Ctrl with a key of the wall run on a focused list', () => {
  it.each(['Backspace', 'Escape'])('keeps the run and the Wall tool: %s', async (key) => {
    const { user, session, selectDoor } = renderShellWithDoor()
    const wallCount = () => session.getProject().floors[0]!.walls.length
    await pickTool(user, /wall/i)
    leaveTheControls()
    await user.keyboard('{Enter}{ArrowRight}{ArrowRight}{ArrowRight}{Enter}')
    expect(wallCount()).toBe(2)
    selectDoor()
    focus(openingTypeList())

    await user.keyboard(`{Control>}{${key}}{/Control}`)

    expect(wallCount()).toBe(2)
    expect(screen.getByText('Tool: Wall')).toBeInTheDocument()
    act(() => openingTypeList().blur())
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}')
    expect(wallCount()).toBe(3)
  })
})
