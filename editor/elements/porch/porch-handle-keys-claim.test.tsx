import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { focusHandle, handleButton } from './porch-handle-keys-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SOUTH_EDGE = 'South edge'

describe('an arrow key on the proxy of a porch handle', () => {
  it('is claimed, so the page does not scroll', () => {
    mountSelectedPorch()
    focusHandle(SOUTH_EDGE)

    const unclaimed = fireEvent.keyDown(handleButton(SOUTH_EDGE), { key: 'ArrowDown' })

    expect(unclaimed).toBe(false)
  })

  it.each(['altKey', 'ctrlKey', 'metaKey'])(
    'with %s is left to the browser and moves nothing',
    (modifier) => {
      const { dispatched, storedPorch } = mountSelectedPorch()
      const before = structuredClone(storedPorch()!)
      focusHandle(SOUTH_EDGE)

      const unclaimed = fireEvent.keyDown(handleButton(SOUTH_EDGE), {
        key: 'ArrowDown',
        [modifier]: true,
      })

      expect(unclaimed).toBe(true)
      expect(dispatched()).toEqual([])
      expect(storedPorch()).toEqual(before)
    },
  )
})
