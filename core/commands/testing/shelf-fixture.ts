// A toy document and its commands, for the tests of transactions that need no project.

import type { CommandOf } from '../command'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'

export interface Shelf {
  count: number
  items: readonly number[]
}

export interface ShelfCommands {
  set: { value: number }
  append: { item: number }
  setItems: { items: readonly number[] }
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
}

export function shelf(): Shelf {
  return { count: 0, items: [1, 2] }
}

/** A dispatcher over `state`, which reports each changed key as a part. */
export function shelfDispatcher(state: Shelf = shelf()): Dispatcher<Shelf, ShelfCommands> {
  return new Dispatcher<Shelf, ShelfCommands>(state, shelfRegistry())
}
