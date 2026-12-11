import { describe, expect, it } from 'vitest'
import { acceptedRoof, checkedRoof } from './roof-rules'
import { sampleRoof } from './roof-samples-test-support'

describe('acceptedRoof', () => {
  it('gives the roof that checkedRoof gives', () => {
    const clockwise = sampleRoof(
      {},
      {
        outline: [
          { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'west', start: { x: 0, y: 6000 }, kind: 'gable' },
          { id: 'north', start: { x: 10000, y: 6000 }, kind: 'eave' },
          { id: 'east', start: { x: 10000, y: 0 }, kind: 'gable' },
        ],
      },
    )

    expect(acceptedRoof(clockwise)).toEqual(checkedRoof(clockwise))
  })

  it('gives undefined for a roof that checkedRoof refuses', () => {
    expect(acceptedRoof(sampleRoof({}, { pitch: 0 }))).toBeUndefined()
  })
})
