// A toy document and its commands, for the tests of transactions that need no project.

import { requireRule } from '../../model/require-rule'
import type { CommandOf } from '../command'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'

/** The most that `limit` accepts. */
export const LIMIT = 10

export interface Shelf {
  count: number
  items: readonly number[]
}

export interface ShelfCommands {
  set: { value: number }
  append: { item: number }
  setItems: { items: readonly number[] }
  limit: { value: number }
}

export function set(value: number): CommandOf<ShelfCommands, 'set'> {
  return { type: 'set', params: { value }, description: `set ${value}` }
}

export function append(item: number): CommandOf<ShelfCommands, 'append'> {
  return { type: 'append', params: { item }, description: `append ${item}` }
}

export function setItems(items: readonly number[]): CommandOf<ShelfCommands, 'setItems'> {
  return { type: 'setItems', params: { items }, description: `set items ${items.join(' ')}` }
}

/** A command that changes two slices and then breaks a rule when the value is over ten. */
export function limit(value: number): CommandOf<ShelfCommands, 'limit'> {
  return { type: 'limit', params: { value }, description: `limit ${value}` }
}

export function shelfRegistry(): CommandRegistry<Shelf, ShelfCommands> {
  return new CommandRegistry<Shelf, ShelfCommands>()
    .register('set', {
      apply(shelf, { value }) {
        shelf.count = value
      },
    })
    .register('append', {
      apply(shelf, { item }) {
        shelf.items = [...shelf.items, item]
      },
    })
    .register('setItems', {
      apply(shelf, { items }) {
        shelf.items = items
      },
    })
    .register('limit', {
      apply(shelf, { value }) {
        shelf.count = value
        shelf.items = [...shelf.items, value]
        requireRule(value <= LIMIT, 'roof/pitch-range', 'The count must be at most 10.')
      },
    })
}

export function shelf(): Shelf {
  return { count: 0, items: [1, 2] }
}

/** A dispatcher over `state`, which reports each changed key as a part. */
export function shelfDispatcher(state: Shelf = shelf()): Dispatcher<Shelf, ShelfCommands> {
  return new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())
}
