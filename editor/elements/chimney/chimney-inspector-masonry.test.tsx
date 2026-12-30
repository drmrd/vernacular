import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { builtinBrickSizes, inBrickSize } from '../../../core'
import { chooseSize, firstPickOf } from '../../paint/cladding-values-brick-size-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { chooseUnit, pause, textField, typeAndPause } from '../live-inspector-test-support'
import { CHIMNEY_ID, projectWith, renderStackIn, stack } from './chimney-inspector-test-support'

installFakeClock()

const KEY = `chimney:${CHIMNEY_ID}`
const OTHER_STACK_ID = 'c2'
const OTHER_KEY = `chimney:${OTHER_STACK_ID}`
const SIZES = Object.values(builtinBrickSizes.entries)

const COMMON_BOND = firstPickOf('brick-common-bond')

const sizeNamed = (name: string) => SIZES.find((size) => size.name === name)!

async function chooseCladding(name: string): Promise<void> {
  await typingUser().click(screen.getByRole('radio', { name }))
}

describe('the masonry finish of a chimney stack in the inspector', () => {
  it('stores a cladding, a typed course, and a listed size, each as one undo step', async () => {
    const { session } = renderStackIn(projectWith([stack()]))
    const stored = () => session.getProject().paint?.[KEY]
    const typed = { ...COMMON_BOND, scale: 76.2 }
    const older = 'Common brick, New England'

    await chooseCladding('Common bond')
    expect(stored()).toStrictEqual(COMMON_BOND)
    await typeAndPause(textField('Course height'), '76.2')
    expect(stored()).toStrictEqual(typed)
    await chooseSize(older)
    expect(stored()).toStrictEqual(inBrickSize(COMMON_BOND, sizeNamed(older)))

    for (const earlier of [typed, COMMON_BOND, undefined]) {
      act(() => session.undo())
      expect(stored()).toStrictEqual(earlier)
    }
    expect(session.canUndo()).toBe(false)
  })

  it('changes only the selected stack when the project holds two', async () => {
    const other = { ...stack(), id: OTHER_STACK_ID, position: { x: 6000, y: 1500 } }
    const project = projectWith([stack(), other])
    const flemish = firstPickOf('brick-flemish-bond')
    project.paint = { [OTHER_KEY]: flemish }
    const { session } = renderStackIn(project)

    await chooseCladding('Common bond')
    await chooseSize('Norman')

    expect(session.getProject().paint).toStrictEqual({
      [KEY]: inBrickSize(COMMON_BOND, sizeNamed('Norman')),
      [OTHER_KEY]: flemish,
    })
  })

  it('starts the course height in inches in an imperial project, and a unit stores nothing', async () => {
    const project = projectWith([stack()])
    project.meta.units = 'imperial'
    project.paint = { [KEY]: COMMON_BOND }
    const { session } = renderStackIn(project)
    const units = () => screen.getByRole('group', { name: 'Course height unit' })
    const pressed = () => within(units()).getByRole('button', { pressed: true })
    expect(pressed()).toHaveTextContent('in')
    expect(textField('Course height')).toHaveValue('2.67')

    await chooseUnit('Course height', 'ft')
    expect(textField('Course height')).toHaveValue('0.222')
    await typingUser().click(textField('Course height'))
    await typingUser().tab()
    pause()

    expect(session.getProject().paint).toStrictEqual({ [KEY]: COMMON_BOND })
    expect(session.canUndo()).toBe(false)
  })
})
