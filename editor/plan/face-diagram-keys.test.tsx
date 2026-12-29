import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  FIRST,
  FOURTH,
  FOUR_CORNERS,
  SECOND,
  THIRD,
  THREE_CORNERS,
  bandEdge,
  bandShape,
  cornerHandle,
  edgeAfterCorner,
  mountDiagram,
  onlyChange,
  outlineShape,
  pressOnHandle,
} from './face-diagram-test-support'

const shifted = (key: string): string => `{Shift>}{${key}}{/Shift}`

describe('an arrow key on a corner of an outline', () => {
  it.each([
    ['{ArrowLeft}', { x: 1190, y: 900 }],
    ['{ArrowRight}', { x: 1210, y: 900 }],
    ['{ArrowUp}', { x: 1200, y: 910 }],
    ['{ArrowDown}', { x: 1200, y: 890 }],
    [shifted('ArrowLeft'), { x: 1100, y: 900 }],
    [shifted('ArrowUp'), { x: 1200, y: 1000 }],
  ])('moves that corner once for %s', async (keys, moved) => {
    const diagram = mountDiagram(THREE_CORNERS)

    await pressOnHandle(diagram, cornerHandle(2), keys)

    expect(onlyChange(diagram)).toEqual(outlineShape(FIRST, moved, THIRD))
  })

  it.each([
    [{ x: 5, y: 2390 }, '{ArrowLeft}', { x: 0, y: 2390 }],
    [{ x: 5, y: 2390 }, shifted('ArrowUp'), { x: 5, y: 2400 }],
    [{ x: 3995, y: 5 }, '{ArrowRight}', { x: 4000, y: 5 }],
    [{ x: 3995, y: 5 }, '{ArrowDown}', { x: 3995, y: 0 }],
  ])('keeps a corner at %o on the face for %s', async (corner, keys, moved) => {
    const diagram = mountDiagram(outlineShape(corner, SECOND, THIRD))

    await pressOnHandle(diagram, cornerHandle(1), keys)

    expect(onlyChange(diagram)).toEqual(outlineShape(moved, SECOND, THIRD))
  })
})

describe('an arrow key on an edge of a band', () => {
  it.each([
    ['bottom', '{ArrowUp}', { bottomMm: 910 }],
    ['bottom', shifted('ArrowDown'), { bottomMm: 800 }],
    ['top', '{ArrowDown}', { topMm: 2090 }],
    ['top', shifted('ArrowUp'), { topMm: 2200 }],
    ['left', '{ArrowLeft}', { fromMm: 390 }],
    ['left', shifted('ArrowRight'), { fromMm: 500 }],
    ['right', '{ArrowRight}', { toMm: 3010 }],
    ['right', shifted('ArrowLeft'), { toMm: 2900 }],
  ] as const)('moves the %s edge once for %s', async (name, keys, moved) => {
    const diagram = mountDiagram(bandShape())

    await pressOnHandle(diagram, bandEdge(name), keys)

    expect(onlyChange(diagram)).toEqual(bandShape(moved))
  })

  it('moves an edge off the head of an opening by 10 mm, without a snap back', async () => {
    const openings = [{ fromMm: 1000, toMm: 2000, bottomMm: 900, topMm: 2100 }]
    const diagram = mountDiagram(bandShape(), { openings })

    await pressOnHandle(diagram, bandEdge('top'), '{ArrowUp}')

    expect(onlyChange(diagram)).toEqual(bandShape({ topMm: 2110 }))
  })

  it.each([
    { name: 'bottom', keys: shifted('ArrowDown'), from: { bottomMm: 5 }, to: { bottomMm: 0 } },
    { name: 'top', keys: shifted('ArrowUp'), from: { topMm: 2395 }, to: { topMm: 2400 } },
    { name: 'left', keys: '{ArrowLeft}', from: { fromMm: 5 }, to: { fromMm: 0 } },
    { name: 'right', keys: '{ArrowRight}', from: { toMm: 3995 }, to: { toMm: 4000 } },
    { name: 'bottom', keys: shifted('ArrowUp'), from: { bottomMm: 2050 }, to: { bottomMm: 2100 } },
    { name: 'top', keys: shifted('ArrowDown'), from: { topMm: 950 }, to: { topMm: 900 } },
    { name: 'left', keys: shifted('ArrowRight'), from: { fromMm: 2950 }, to: { fromMm: 3000 } },
    { name: 'right', keys: shifted('ArrowLeft'), from: { toMm: 450 }, to: { toMm: 400 } },
  ] as const)(
    'stops the $name edge at the face or the opposite edge for $keys from $from',
    async ({ name, keys, from, to }) => {
      const diagram = mountDiagram(bandShape(from))

      await pressOnHandle(diagram, bandEdge(name), keys)

      expect(onlyChange(diagram)).toEqual(bandShape(to))
    },
  )
})

describe('Enter on the handle of an edge of an outline', () => {
  it.each([
    [2, outlineShape(FIRST, SECOND, { x: 1000, y: 1350 }, THIRD), 'Corner 3 of 4,'],
    [3, outlineShape(FIRST, SECOND, THIRD, { x: 600, y: 1050 }), 'Corner 4 of 4,'],
  ])(
    'adds a corner at the middle of the edge after corner %i, focuses it, and says so',
    async (number, shape, focused) => {
      const diagram = mountDiagram(THREE_CORNERS)
      const edge = await edgeAfterCorner(diagram, number)

      await diagram.user.keyboard('{Enter}')

      expect(edge).toHaveAccessibleName(/edge/i)
      expect(onlyChange(diagram)).toEqual(shape)
      expect(document.activeElement).toHaveAccessibleName(new RegExp(`^${focused}`))
      expect(screen.getByRole('status')).toHaveTextContent(/added/i)
    },
  )
})

describe('Delete and Backspace on a corner of an outline', () => {
  const WITHOUT_THIRD = outlineShape(FIRST, SECOND, FOURTH)

  it.each([
    { key: '{Delete}', number: 3, left: WITHOUT_THIRD, before: 'Corner 2 of 3,' },
    { key: '{Backspace}', number: 3, left: WITHOUT_THIRD, before: 'Corner 2 of 3,' },
    {
      key: '{Delete}',
      number: 1,
      left: outlineShape(SECOND, THIRD, FOURTH),
      before: 'Corner 3 of 3,',
    },
  ])(
    'remove corner $number with $key, focus the corner before, and say so',
    async ({ key, number, left, before }) => {
      const diagram = mountDiagram(FOUR_CORNERS)

      await pressOnHandle(diagram, cornerHandle(number), key)

      expect(onlyChange(diagram)).toEqual(left)
      expect(document.activeElement).toHaveAccessibleName(new RegExp(`^${before}`))
      expect(screen.getByRole('status')).toHaveTextContent(/removed/i)
    },
  )

  it.each(['{Delete}', '{Backspace}'])('do nothing with %s when three are left', async (key) => {
    const diagram = mountDiagram(THREE_CORNERS)

    await pressOnHandle(diagram, cornerHandle(2), key)

    expect(diagram.onChange).not.toHaveBeenCalled()
    expect(cornerHandle(2)).toHaveFocus()
  })
})

/** The keydown events of `key` that reach the window while `act` types. */
async function reachingTheWindow(key: string, act: () => Promise<void>) {
  const reached: KeyboardEvent[] = []
  const record = (event: KeyboardEvent): void => {
    if (event.key === key) reached.push(event)
  }
  window.addEventListener('keydown', record)
  await act()
  window.removeEventListener('keydown', record)
  return reached
}

describe('an arrow key or Delete with a modifier of the browser', () => {
  const PRESSES = ['Control', 'Meta', 'Alt'].flatMap((modifier) =>
    ['ArrowLeft', 'Delete'].map((key) => ({ modifier, key })),
  )

  it.each(PRESSES)('is not answered for $modifier and $key', async ({ modifier, key }) => {
    const diagram = mountDiagram(FOUR_CORNERS)

    const reached = await reachingTheWindow(key, () =>
      pressOnHandle(diagram, cornerHandle(2), `{${modifier}>}{${key}}{/${modifier}}`),
    )

    expect(diagram.onChange).not.toHaveBeenCalled()
    expect(reached.map((event) => event.defaultPrevented)).toEqual([false])
  })
})
