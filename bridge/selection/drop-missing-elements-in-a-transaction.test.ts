import { describe, expect, it } from 'vitest'
import { removeElements } from '../../core'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import {
  CHAIR_REF,
  PLACE_CHAIR,
  roomRefOn,
  SOUTH_WALL,
  watching,
} from './drop-missing-elements-test-support'

/** A session that holds the chair, with the chair selected. */
function watchingTheChair() {
  const watched = watching()
  watched.session.dispatch(PLACE_CHAIR)
  watched.select(CHAIR_REF)
  return watched
}

describe('the selection while a transaction is open', () => {
  it('keeps a removed element until the commit drops it', () => {
    const { session, selected } = watchingTheChair()
    const transaction = session.beginTransaction('Delete')

    transaction.dispatch(removeElements([CHAIR_REF]))

    expect(selected()).toEqual([CHAIR_REF])

    transaction.commit()

    expect(selected()).toEqual([])
  })

  it('keeps an element that a later step brings back, through the commit', () => {
    const { session, selected } = watchingTheChair()
    const transaction = session.beginTransaction('Delete and place again')

    transaction.dispatch(removeElements([CHAIR_REF]))
    transaction.dispatch(PLACE_CHAIR)
    transaction.commit()

    expect(selected()).toEqual([CHAIR_REF])
  })

  it('keeps a room that a drag takes apart and puts back', () => {
    const { session, select, selected } = watching()
    const room = roomRefOn(session, GROUND_FLOOR_ID)
    select(room)
    const transaction = session.beginTransaction('Drag')

    transaction.dispatch(removeElements([SOUTH_WALL]))
    transaction.replace([])
    transaction.commit()

    expect(selected()).toEqual([room])
  })

  it('keeps an element that a discard restores', () => {
    const { session, selected } = watchingTheChair()
    const transaction = session.beginTransaction('Delete')

    transaction.dispatch(removeElements([CHAIR_REF]))
    transaction.discard()

    expect(selected()).toEqual([CHAIR_REF])
  })

  it('drops an element that only a discarded transaction had placed', () => {
    const { session, select, selected } = watching()
    const transaction = session.beginTransaction('Place')
    transaction.dispatch(PLACE_CHAIR)
    select(CHAIR_REF)

    transaction.discard()

    expect(selected()).toEqual([])
  })
})
