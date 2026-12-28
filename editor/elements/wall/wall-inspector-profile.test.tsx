import { describe, it, expect, afterEach } from 'vitest'
import { act, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createEmptyProject,
  createFloor,
  createWall,
  WALL_KIND_ID,
  type Project,
  type Wall,
} from '../../../core'
import { renderInspectorOn } from '../../shell/inspector-test-support'

afterEach(cleanup)

const WALL_ID = 'wall-a'
const STORED_MM = 114
const TYPED_MM = 300
const NOTICE = 'The construction profile of the wall sets its thickness.'

function projectWithWall(constructionProfile?: string): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall: Wall = createWall(
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { id: WALL_ID, thickness: STORED_MM },
  )
  if (constructionProfile !== undefined) wall.constructionProfile = constructionProfile
  project.floors = [createFloor('Ground', { id: 'g', walls: [wall] })]
  return project
}

function inspectWall(constructionProfile?: string) {
  const { selection, session } = renderInspectorOn(projectWithWall(constructionProfile))
  act(() => {
    selection.select({ kind: WALL_KIND_ID, id: WALL_ID })
  })
  return { session, field: screen.getByLabelText('Thickness') }
}

describe('the inspector of a wall with a construction profile', () => {
  it('shows the thickness that is drawn and says that the profile sets it', () => {
    const { field } = inspectWall('solid-masonry-brick')

    // The layers of a solid masonry wall come to 231 mm.
    expect(field).toHaveValue('0.231')
    expect(field).toHaveAttribute('readonly')
    expect(field).toHaveAccessibleDescription(NOTICE)
  })

  it('takes no typed thickness', async () => {
    const user = userEvent.setup()
    const { session, field } = inspectWall('solid-masonry-brick')

    await user.type(field, '9{Enter}')
    await user.tab()

    expect(field).toHaveValue('0.231')
    expect(field).toHaveAccessibleDescription(NOTICE)
    expect(field).not.toHaveAttribute('aria-invalid')
    expect(session.getProject().floors[0]?.walls[0]?.thickness).toBe(STORED_MM)
    expect(session.canUndo()).toBe(false)
  })

  it('still changes the unit that the thickness is shown in', async () => {
    const user = userEvent.setup()
    const { field } = inspectWall('solid-masonry-brick')

    const units = screen.getByRole('group', { name: 'Thickness unit' })
    await user.click(within(units).getByRole('button', { name: 'mm' }))

    expect(field).toHaveValue('231')
  })
})

describe('the inspector of a wall whose stored thickness is drawn', () => {
  it.each([
    ['with a construction profile that is not known', 'not-a-real-profile'],
    ['with no construction profile', undefined],
  ])('lets the thickness be typed for a wall %s', async (_which, profile) => {
    const user = userEvent.setup()
    const { session, field } = inspectWall(profile)

    expect(field).toHaveValue('0.114')
    expect(field).not.toHaveAttribute('readonly')
    expect(field).not.toHaveAccessibleDescription()

    await user.clear(field)
    await user.type(field, '0.3{Enter}')

    expect(session.getProject().floors[0]?.walls[0]?.thickness).toBeCloseTo(TYPED_MM)
  })
})
