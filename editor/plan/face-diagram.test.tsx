import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  formatLength,
  lengthFormatOptions,
} from '../../core'
import {
  FACE,
  THREE_CORNERS,
  bandEdge,
  bandShape,
  cornerHandle,
  mountDiagram,
} from './face-diagram-test-support'

const BOTH_UNITS = [
  ['metric', DEFAULT_METRIC_PREFERENCES],
  ['imperial', DEFAULT_IMPERIAL_PREFERENCES],
] as const

describe('the handles of a face diagram', () => {
  it('are four sliders for a band, one on each edge', () => {
    mountDiagram(bandShape())

    expect(screen.getAllByRole('slider')).toHaveLength(4)
    expect(screen.queryAllByRole('button')).toEqual([])
    const edges = (['bottom', 'right', 'top', 'left'] as const).map(bandEdge)
    expect(new Set(edges).size).toBe(4)
  })

  it('are one button for each corner of an outline and one in the middle of each edge', () => {
    mountDiagram(THREE_CORNERS)

    expect(screen.getAllByRole('button')).toHaveLength(6)
    expect(screen.getAllByRole('button', { name: /^Corner \d of 3,/ })).toHaveLength(3)
  })

  it('take the focus of Tab once each for a band', async () => {
    const { user } = mountDiagram(bandShape())
    const reached = new Set<Element | null>()

    for (let press = 0; press < 4; press += 1) {
      await user.tab()
      reached.add(document.activeElement)
    }

    expect(reached).toEqual(new Set(screen.getAllByRole('slider')))
  })

  it('take the focus of Tab around an outline, each edge after its first corner', async () => {
    const { user } = mountDiagram(THREE_CORNERS)
    const names = [/^Corner 1 /, /edge/i, /^Corner 2 /, /edge/i, /^Corner 3 /, /edge/i]

    for (const name of names) {
      await user.tab()
      expect(document.activeElement).toHaveAccessibleName(name)
    }
  })
})

describe('what a handle of a face diagram reads', () => {
  it.each(BOTH_UNITS)('is the place of a corner in %s units', (_, preferences) => {
    const length = (mm: number) => formatLength(mm, lengthFormatOptions(preferences))

    mountDiagram(THREE_CORNERS, { preferences })

    const place = `${length(1200)} from the left, ${length(900)} above the floor`
    expect(screen.getByRole('button', { name: `Corner 2 of 3, ${place}` })).toBeInTheDocument()
  })

  it.each([
    ['bottom', { now: 900, min: 0, max: 2100 }],
    ['top', { now: 2100, min: 900, max: FACE.heightMm }],
    ['left', { now: 400, min: 0, max: 3000 }],
    ['right', { now: 3000, min: 400, max: FACE.widthMm }],
  ] as const)('is the value of the %s edge of a band and its bounds', (name, value) => {
    mountDiagram(bandShape())

    const edge = bandEdge(name)

    expect(edge).toHaveAttribute('aria-valuenow', String(value.now))
    expect(edge).toHaveAttribute('aria-valuemin', String(value.min))
    expect(edge).toHaveAttribute('aria-valuemax', String(value.max))
  })

  it.each(BOTH_UNITS)('is the value of an edge of a band in %s units', (_, preferences) => {
    mountDiagram(bandShape(), { preferences })

    const text = bandEdge('bottom').getAttribute('aria-valuetext')

    expect(text).toContain(formatLength(900, lengthFormatOptions(preferences)))
  })
})

describe('the drawing of a face diagram', () => {
  it('has the floor at the bottom, under the handles and under the shape', () => {
    mountDiagram(THREE_CORNERS)

    const handle = cornerHandle(2)
    const shape = document.querySelector('.face-diagram__shape')

    expect(handle.style.left).toBe('30%')
    expect(handle.style.bottom).toBe('37.5%')
    expect(shape?.getAttribute('d')).toContain('1200 1500')
  })
})
