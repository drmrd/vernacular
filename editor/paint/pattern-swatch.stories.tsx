import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { builtinSurfacePatterns } from '../../core'
import { PatternSwatch } from './pattern-swatch'

const meta: Meta<typeof PatternSwatch> = {
  title: 'Editor/PatternSwatch',
  component: PatternSwatch,
  tags: ['autodocs'],
}

export default meta

const PATTERNS = Object.values(builtinSurfacePatterns.entries)
const OPAQUE = 255

/** The columns of the pattern picker at the inspector's width. */
const PICKER_GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(5rem, 1fr))',
  gap: 'var(--space-2)',
  width: '15rem',
}

export const EveryBuiltInPattern: StoryObj = {
  render: () => (
    <div style={PICKER_GRID}>
      {PATTERNS.map((pattern) => (
        <figure key={pattern.id} style={{ margin: 0 }}>
          <PatternSwatch motif={pattern.motif} colors={pattern.colors} />
          <figcaption>{pattern.name}</figcaption>
        </figure>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvases = [...canvasElement.querySelectorAll('canvas')]

    await expect(canvases).toHaveLength(PATTERNS.length)
    for (const canvas of canvases) {
      const corner = canvas.getContext('2d')?.getImageData(0, 0, 1, 1)
      await expect(corner?.data[3]).toBe(OPAQUE)
    }
  },
}
