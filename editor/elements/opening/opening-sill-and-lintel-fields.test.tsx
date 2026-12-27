import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OPENING_KIND_ID, setOpeningType } from '../../../core'
import {
  GROUND,
  doorWith,
  projectOf,
  stoneStory,
  storyOf,
  windowWith,
} from '../../../core/scene/opening-stones-test-support'
import { HOUSE_WALLS, wall } from '../../../core/scene/outdoor-faces-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'
import {
  FOLLOW_NONE,
  FOLLOW_STONE,
  SIZE_FIELDS,
  expectNoSizeFields,
  fieldOf,
  inspect,
  listOf,
  recordingDispatch,
  storedOpening,
} from './opening-sill-and-lintel-fields-test-support'

afterEach(cleanup)

const PARTITION = wall('partition', { x: 3000, y: 0 }, { x: 3000, y: 4000 })
const STORED_SILL = { kind: 'stone', height: 150 } as const
const UPPER = 'upper'

/** The sample window on a ground story in stone paint and, under the same id, on a bare one above. */
function twoStoriesWithOneOpeningId() {
  const project = projectOf({ paint: stoneStory() })
  const upper = storyOf([windowWith()], HOUSE_WALLS, UPPER)
  return { ...project, floors: [...project.floors, upper] }
}

describe('the sill and lintel lists of the opening inspector', () => {
  it.each(['Sill', 'Lintel'] as const)('offers three settings in the %s list', (label) => {
    inspect(windowWith())

    const options = within(listOf(label)).getAllByRole<HTMLOptionElement>('option')

    expect(options.map((option) => [option.value, option.textContent])).toEqual([
      ['follow', FOLLOW_NONE],
      ['none', 'None'],
      ['stone', 'Stone'],
    ])
  })

  it('follows a bare face with neither stone, and shows no size', () => {
    inspect(windowWith())

    expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_NONE)
    expect(listOf('Lintel')).toHaveDisplayValue(FOLLOW_NONE)
    expectNoSizeFields('sill')
    expectNoSizeFields('lintel')
  })

  it('follows a stone face with both stones and their registry sizes', () => {
    inspect(windowWith(), { paint: stoneStory() })

    expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_STONE)
    expect(listOf('Lintel')).toHaveDisplayValue(FOLLOW_STONE)
    for (const { label, registry } of SIZE_FIELDS) {
      expect(fieldOf(label)).toHaveValue(registry)
    }
  })

  it('gives a door in a stone wall a lintel and no sill', () => {
    inspect(doorWith(), { paint: stoneStory() })

    expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_NONE)
    expect(listOf('Lintel')).toHaveDisplayValue(FOLLOW_STONE)
    expectNoSizeFields('sill')
  })

  it('stores each choice of the sill list and shows it', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith(), { paint: stoneStory() })

    await user.selectOptions(listOf('Sill'), 'none')
    expect(storedOpening(session).sill).toStrictEqual({ kind: 'none' })
    expect(listOf('Sill')).toHaveDisplayValue('None')
    expectNoSizeFields('sill')

    await user.selectOptions(listOf('Sill'), 'stone')
    expect(storedOpening(session).sill).toStrictEqual({ kind: 'stone' })
    expect(listOf('Sill')).toHaveDisplayValue('Stone')
    expect(fieldOf('Sill thickness')).toHaveValue('135')

    await user.selectOptions(listOf('Sill'), 'follow')
    expect(storedOpening(session)).not.toHaveProperty('sill')
    expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_STONE)
  })

  it('stores a choice of the lintel list on the lintel alone', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith())

    await user.selectOptions(listOf('Lintel'), 'stone')

    expect(storedOpening(session).lintel).toStrictEqual({ kind: 'stone' })
    expect(storedOpening(session)).not.toHaveProperty('sill')
    expect(fieldOf('Lintel height')).toHaveValue('203')
  })

  it('keeps no size of an earlier stone when stone is chosen again', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith({ sill: STORED_SILL }))

    await user.selectOptions(listOf('Sill'), 'none')
    await user.selectOptions(listOf('Sill'), 'stone')

    expect(storedOpening(session).sill).toStrictEqual({ kind: 'stone' })
  })

  it.each([
    ['follow', windowWith()],
    ['none', windowWith({ sill: { kind: 'none' } })],
    ['stone', windowWith({ sill: STORED_SILL })],
  ])('dispatches nothing when %s is chosen while it is shown', async (value, opening) => {
    const user = userEvent.setup()
    const dispatch = recordingDispatch()
    inspect(opening, {}, dispatch)

    await user.selectOptions(listOf('Sill'), value)

    expect(listOf('Sill')).toHaveValue(value)
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('has no lintel list or size for an arched window', () => {
    inspect(windowWith({ type: 'arched-window' }), { paint: stoneStory() })

    expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_STONE)
    expect(screen.queryByLabelText('Lintel')).not.toBeInTheDocument()
    expectNoSizeFields('lintel')
  })

  it('has neither list for a door in a partition between two rooms', () => {
    inspect(doorWith({ hostWallId: 'partition', position: 2000 }), {
      walls: [...HOUSE_WALLS, PARTITION],
      paint: stoneStory(),
    })

    expect(screen.getByRole('combobox', { name: /opening type/i })).toBeInTheDocument()
    expect(screen.queryByLabelText('Sill')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Lintel')).not.toBeInTheDocument()
  })

  it('drops the stored sill and its sizes when the window becomes a door', () => {
    const { session } = inspect(windowWith({ sill: STORED_SILL }))
    expect(fieldOf('Sill thickness')).toHaveValue('150')

    act(() => {
      session.dispatch(setOpeningType(GROUND, 'w', 'single-swing-door'))
    })

    expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_NONE)
    expectNoSizeFields('sill')
    expect(listOf('Lintel')).toHaveDisplayValue(FOLLOW_NONE)
  })

  it('dispatches nothing when it renders', () => {
    const dispatch = recordingDispatch()

    inspect(windowWith(), { paint: stoneStory() }, dispatch)

    expect(listOf('Sill')).toBeInTheDocument()
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('what the lists of the opening inspector read the followed stone from', () => {
  it.each([
    {
      stored: 'a window that stores no sill on a stone face',
      opening: windowWith({ sill: { kind: 'none' } }),
      paint: stoneStory(),
      followed: FOLLOW_STONE,
    },
    {
      stored: 'a window that stores a stone sill on a bare face',
      opening: windowWith({ sill: { kind: 'stone' } }),
      followed: FOLLOW_NONE,
    },
    {
      stored: 'a door that stores a stone sill on a stone face',
      opening: doorWith({ sill: { kind: 'stone' } }),
      paint: stoneStory(),
      followed: FOLLOW_NONE,
    },
  ])('says what $stored goes back to', ({ opening, paint, followed }) => {
    inspect(opening, { paint })

    const follow = within(listOf('Sill'))
      .getAllByRole<HTMLOptionElement>('option')
      .find((option) => option.value === 'follow')

    expect(follow).toHaveTextContent(followed)
  })

  it.each([
    [GROUND, FOLLOW_STONE],
    [UPPER, FOLLOW_NONE],
  ])(
    'reads the face of the %s floor when another floor holds the same opening id',
    (activeFloorId, followed) => {
      renderElementInspector(openingEditor, {
        project: twoStoriesWithOneOpeningId(),
        element: { kind: OPENING_KIND_ID, id: 'w' },
        activeFloorId,
      })

      expect(listOf('Sill')).toHaveDisplayValue(followed)
      expect(listOf('Lintel')).toHaveDisplayValue(followed)
    },
  )
})
