import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { startingShapes } from '../paint/finish-area-shapes'
import { areaOf, DADO } from './finish-areas-section-fixtures-test-support'
import { areaRow, renderAreas } from './finish-areas-section-test-support'
import { button } from './room-finish-section-test-support'

const EMPTY_LINE =
  'An area is a part of the walls or the ceiling with its own finish, such as a wainscot, a stripe, or an accent.'
const ADD = 'Add an area'
const SHAPES = startingShapes('room-walls')
const TWO_AREAS = [areaOf('frieze', 'Picture rail'), DADO]

async function openShapes() {
  const user = userEvent.setup()
  const rendered = renderAreas({ areas: [], activeAreaId: undefined })
  await user.click(button(ADD))
  return { ...rendered, user, items: screen.getAllByRole('menuitem') }
}

/** Every control of the section that the Tab key can reach, in the order of the page. */
function controlsInPageOrder(container: HTMLElement): Element[] {
  const controls = container.querySelectorAll<HTMLElement>('button, input, select, [tabindex]')
  return Array.from(controls).filter((one) => one.tabIndex >= 0 && !one.matches(':disabled'))
}

async function tabThrough(steps: number): Promise<(Element | null)[]> {
  const user = userEvent.setup()
  const reached: (Element | null)[] = []
  for (let step = 0; step < steps; step += 1) {
    await user.tab()
    reached.push(document.activeElement)
  }
  return reached
}

describe('the areas of a room with no area', () => {
  afterEach(cleanup)

  it('says what an area is and offers to add one', () => {
    renderAreas({ areas: [], activeAreaId: undefined })

    expect(screen.getByText(EMPTY_LINE)).toBeInTheDocument()
    expect(button(ADD)).toBeInTheDocument()
  })

  it('lists each shape with its description under "Add an area"', async () => {
    const { items } = await openShapes()

    expect(items).toHaveLength(SHAPES.length)
    SHAPES.forEach((shape, index) => {
      expect(items[index]).toHaveTextContent(shape.label)
      expect(items[index]).toHaveTextContent(shape.description)
    })
  })

  it('adds the shape chosen with the arrow keys and Enter', async () => {
    const { items, onAdd, user } = await openShapes()
    expect(items[0]).toHaveFocus()

    await user.keyboard('{ArrowDown}')
    await user.keyboard('{Enter}')

    expect(onAdd).toHaveBeenCalledExactlyOnceWith(SHAPES[1])
  })

  it('closes the shapes on Escape, which the plan does not hear', async () => {
    const onWindowKey = vi.fn()
    const { onAdd, user } = await openShapes()
    window.addEventListener('keydown', onWindowKey)

    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)

    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()
    expect(button(ADD)).toHaveFocus()
    expect(onAdd).not.toHaveBeenCalled()
    expect(onWindowKey).not.toHaveBeenCalled()
  })
})

describe('the rows of the areas', () => {
  afterEach(cleanup)

  it('marks the chosen area and reports the choice of another', async () => {
    const { onChoose } = renderAreas({ areas: TWO_AREAS })
    expect(areaRow('Dado')).toHaveAttribute('aria-pressed', 'true')
    expect(areaRow('Picture rail')).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(areaRow('Picture rail'))

    expect(onChoose).toHaveBeenCalledExactlyOnceWith('frieze')
  })

  it('moves no area above the first one or below the last one', () => {
    renderAreas({ areas: TWO_AREAS })

    expect(screen.queryByRole('button', { name: 'Move Picture rail up' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Move Dado down' })).not.toBeInTheDocument()
    expect(button('Move Picture rail down')).toBeInTheDocument()
    expect(button('Move Dado up')).toBeInTheDocument()
  })

  it('moves an area down and another up in opposite directions', async () => {
    const { onMove } = renderAreas({ areas: TWO_AREAS })

    await userEvent.click(button('Move Picture rail down'))
    await userEvent.click(button('Move Dado up'))

    const [down, up] = onMove.mock.calls
    expect(Math.abs(down?.[1] ?? 0)).toBe(1)
    expect([down?.[0], up?.[0], up?.[1]]).toEqual(['frieze', 'dado', -(down?.[1] ?? 0)])
  })

  it('removes the area that its button names', async () => {
    const { onRemove } = renderAreas({ areas: TWO_AREAS })

    await userEvent.click(button('Remove Dado'))

    expect(onRemove).toHaveBeenCalledExactlyOnceWith('dado')
  })

  it('keeps Delete on a row away from the plan', async () => {
    const onWindowKey = vi.fn()
    renderAreas()
    areaRow('Dado').focus()
    window.addEventListener('keydown', onWindowKey)

    await userEvent.keyboard('{Delete}')
    window.removeEventListener('keydown', onWindowKey)

    expect(onWindowKey).not.toHaveBeenCalled()
  })

  it('reaches every control with Tab in reading order', async () => {
    const { container } = renderAreas({ areas: TWO_AREAS })
    const controls = controlsInPageOrder(container)

    const reached = await tabThrough(controls.length)

    expect(reached).toEqual(controls)
    expect(controls).toEqual(
      expect.arrayContaining([
        button(ADD),
        areaRow('Dado'),
        button('Remove Dado'),
        screen.getByRole('textbox', { name: 'Name' }),
        screen.getByRole('textbox', { name: 'From' }),
        screen.getByRole('textbox', { name: 'To' }),
        button('All walls'),
        screen.getByRole('checkbox', { name: 'West wall' }),
      ]),
    )
  })
})
