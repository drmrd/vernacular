import { describe, expect, it } from 'vitest'
import { enteredNameOf as roomNameOf } from './room-name'

describe('roomNameOf', () => {
  it.each([undefined, '', '   '])('reads %j as no name', (text) => {
    expect(roomNameOf(text)).toBeUndefined()
  })

  it('gives a name as it was typed, with the spaces around it', () => {
    expect(roomNameOf(' Pantry ')).toBe(' Pantry ')
  })
})
