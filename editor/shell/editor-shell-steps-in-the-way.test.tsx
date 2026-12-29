import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { addChimney, addPorch, setSiteGradeElevation, type ProjectCommand } from '../../core'
import { EAST_STACK } from '../../core/commands/handlers/porch-steps-beside-house-test-support'
import {
  BESIDE,
  GRADE_MM,
  porchOf,
  SIDE_STEPS,
} from '../../core/porch/flight-beside-house-test-support'
import { renderEditorShell } from './editor-shell-test-support'

const MESSAGE = 'The porch steps now run into a chimney.'

/** What the status regions of the page hold, which is what a screen reader is told. */
function toldToTheUser(): string {
  return screen
    .queryAllByRole('status')
    .map((region) => region.textContent)
    .join(' ')
}

describe('EditorShell when an edit puts the house in the way of porch steps', () => {
  afterEach(cleanup)

  it('says so once a chimney is built in front of the steps', async () => {
    const { session } = renderEditorShell()
    const edit = async (command: ProjectCommand) => {
      await act(async () => {
        session.dispatch(command)
      })
    }
    await edit(setSiteGradeElevation(GRADE_MM))
    await edit(addPorch('g', porchOf(BESIDE, [SIDE_STEPS])))
    expect(toldToTheUser()).not.toContain(MESSAGE)

    await edit(addChimney({ ...EAST_STACK, baseFloorId: 'g' }))

    expect(session.getProject().floors[0]?.porches).toHaveLength(1)
    expect(session.getProject().chimneys).toHaveLength(1)
    expect(toldToTheUser()).toContain(MESSAGE)
  })
})
