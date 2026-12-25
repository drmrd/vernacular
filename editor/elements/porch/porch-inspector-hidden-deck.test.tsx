import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import { createFloor, setSiteGradeElevation, type Porch, type Project } from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { porchEditor } from './porch-editor'
import {
  FLOOR_WALL_HEIGHT_MM,
  PORCH_FLOOR_ID,
  PORCH_REF,
  projectWithPorches,
  renderPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const HIDDEN_DECK_NOTICE =
  'The deck is at or below the ground, so the ground hides it. Lower the ground level in the Site settings.'
const HIDDEN_DECK_WITH_STEPS_NOTICE = `${HIDDEN_DECK_NOTICE} The steps have no risers.`
const GROUND_BELOW_THE_DECK_MM = -600
/** The deck top of the sample porch, 450 below the floor of its host. */
const GROUND_AT_THE_DECK_MM = -450
const UPPER_FLOOR_ELEVATION_MM = 3000
const UPPER_FLOOR_ID = 'upper'

/** A project with no ground level set, whose porch stands on the floor above the ground floor. */
function projectWithAnUpperPorch(porch: Porch): Project {
  const project = projectWithPorches([porch])
  const ground = createFloor('Ground', {
    id: PORCH_FLOOR_ID,
    defaultCeilingHeight: FLOOR_WALL_HEIGHT_MM,
  })
  const upper = {
    ...project.floors[0]!,
    id: UPPER_FLOOR_ID,
    name: 'Upper',
    elevation: UPPER_FLOOR_ELEVATION_MM,
  }
  return { ...project, floors: [ground, upper] }
}

function noticeText(): string | null {
  return screen.getByRole('status').textContent
}

function stepsGroup(): HTMLElement {
  return screen.getByRole('group', { name: 'Steps' })
}

describe('Porch inspector notice of a deck the ground hides', () => {
  it('says how to show the deck of a porch with no steps in a new project', () => {
    renderPorch(samplePorch({ steps: [] }), {})

    expect(noticeText()).toBe(HIDDEN_DECK_NOTICE)
    expect(within(stepsGroup()).queryByRole('status')).not.toBeInTheDocument()
  })

  it('adds that the steps have no risers, in one notice outside the steps', () => {
    renderPorch(samplePorch(), {})

    expect(noticeText()).toBe(HIDDEN_DECK_WITH_STEPS_NOTICE)
    expect(screen.getAllByText(/no risers/)).toHaveLength(1)
    expect(within(stepsGroup()).queryByRole('status')).not.toBeInTheDocument()
  })

  it('goes away when the ground level is lowered below the deck, and comes back on undo', () => {
    const { session } = renderPorch(samplePorch({ steps: [] }), {})

    act(() => session.dispatch(setSiteGradeElevation(GROUND_BELOW_THE_DECK_MM)))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    act(() => session.undo())

    expect(noticeText()).toBe(HIDDEN_DECK_NOTICE)
  })

  it('stays when the ground level is exactly at the deck', () => {
    const { session } = renderPorch(samplePorch({ steps: [] }), {})

    act(() => session.dispatch(setSiteGradeElevation(GROUND_AT_THE_DECK_MM)))

    expect(noticeText()).toBe(HIDDEN_DECK_NOTICE)
  })

  it.each<[string, Porch]>([
    ['with steps', samplePorch()],
    ['without steps', samplePorch({ steps: [] })],
  ])('says nothing for a porch %s on an upper floor', (_case, porch) => {
    renderElementInspector(porchEditor, {
      project: projectWithAnUpperPorch(porch),
      element: PORCH_REF,
      activeFloorId: UPPER_FLOOR_ID,
    })

    expect(screen.getByLabelText('Deck drop')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
