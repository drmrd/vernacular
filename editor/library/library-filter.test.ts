import { describe, expect, it } from 'vitest'
import type { LibraryItem } from '../../core'
import {
  DEFAULT_FILTERS,
  activeFilterLabels,
  distinctEras,
  distinctStyles,
  matchingItems,
  nextStyle,
  visibleLibraryItems,
  type FilterableItem,
  type LibraryFilters,
} from './library-filter'

const FOOTPRINT = { width: 600, depth: 600 }
const HEIGHT_MM = 750

function libraryItem(
  name: string,
  styles: string[],
  kind: LibraryItem['kind'] = 'furniture',
): LibraryItem {
  return {
    reference: { scope: 'user', contentHash: name },
    name,
    kind,
    categories: [],
    eras: [],
    styles,
    footprint: FOOTPRINT,
    height: HEIGHT_MM,
  }
}

const QUEEN_ANNE_CHAIR = libraryItem('Queen Anne chair', ['queen-anne'])
const CRAFTSMAN_SETTLE = libraryItem('Craftsman settle', ['craftsman'])

describe('DEFAULT_FILTERS', () => {
  it('starts with no style selected', () => {
    expect(DEFAULT_FILTERS.style).toBeNull()
  })
})

describe('distinctStyles', () => {
  it('returns the de-duplicated styles across items in sorted order', () => {
    const items = [libraryItem('a', ['queen-anne', 'craftsman']), libraryItem('b', ['craftsman'])]
    expect(distinctStyles(items)).toEqual(['craftsman', 'queen-anne'])
  })

  it('ignores items that declare no styles', () => {
    const items = [libraryItem('a', []), libraryItem('b', ['craftsman'])]
    expect(distinctStyles(items)).toEqual(['craftsman'])
  })
})

describe('nextStyle', () => {
  it('selects a clicked style that is not already active', () => {
    expect(nextStyle(null, 'queen-anne')).toBe('queen-anne')
  })

  it('clears the active style when its own chip is clicked again', () => {
    expect(nextStyle('queen-anne', 'queen-anne')).toBeNull()
  })
})

describe('visibleLibraryItems style filtering', () => {
  const items = [QUEEN_ANNE_CHAIR, CRAFTSMAN_SETTLE]

  it('keeps every item when no style is selected', () => {
    const filters: LibraryFilters = { ...DEFAULT_FILTERS, style: null }
    expect(visibleLibraryItems(items, filters)).toEqual(items)
  })

  it('keeps only items declaring the selected style', () => {
    const filters: LibraryFilters = { ...DEFAULT_FILTERS, style: 'queen-anne' }
    expect(visibleLibraryItems(items, filters)).toEqual([QUEEN_ANNE_CHAIR])
  })
})

describe('visibleLibraryItems kind rule', () => {
  it('the furniture library shows only items of kind furniture', () => {
    const chair = libraryItem('Queen Anne chair', [])
    const woodGrain = libraryItem('Oak grain', [], 'material')

    expect(visibleLibraryItems([chair, woodGrain], DEFAULT_FILTERS)).toEqual([chair])
  })
})

describe('activeFilterLabels', () => {
  it('names no filter when every control sits at its default', () => {
    expect(activeFilterLabels(DEFAULT_FILTERS)).toEqual([])
  })

  it('quotes the search term so the reader recognizes what they typed', () => {
    expect(activeFilterLabels({ ...DEFAULT_FILTERS, query: 'chair' })).toEqual(['search "chair"'])
  })

  it('names the chosen source by the label on its control', () => {
    expect(activeFilterLabels({ ...DEFAULT_FILTERS, source: 'yours' })).toEqual(['source Yours'])
  })

  it('names an active era and style alongside the other choices in control order', () => {
    const filters: LibraryFilters = {
      query: 'settle',
      source: 'sample',
      era: 'victorian',
      style: 'queen-anne',
    }

    expect(activeFilterLabels(filters)).toEqual([
      'search "settle"',
      'source Sample',
      'era victorian',
      'style queen-anne',
    ])
  })
})

function texture(name: string, eras: string[], styles?: string[]): FilterableItem {
  return {
    reference: { scope: 'pack:meadow-textures@1.0.0', contentHash: name },
    name,
    eras,
    ...(styles ? { styles } : {}),
  }
}

const OAK_BOARDS = texture('Oak boards', ['victorian'], ['queen-anne'])
const RED_BRICK = texture('Red brick', ['edwardian'], ['craftsman'])
const HEXAGON_TILE = texture('Hexagon tile', ['victorian', 'edwardian'])
const TEXTURES = [OAK_BOARDS, RED_BRICK, HEXAGON_TILE]

function namesOf(items: FilterableItem[]): string[] {
  return items.map((item) => item.name)
}

describe('matchingItems', () => {
  it('matchingItems applies the query, era, and style to items that are not library items', () => {
    const matching = (overrides: Partial<LibraryFilters>): string[] =>
      namesOf(matchingItems(TEXTURES, { ...DEFAULT_FILTERS, ...overrides }))

    expect(matching({})).toEqual(namesOf(TEXTURES))
    expect(matching({ query: 'BRICK' })).toEqual(['Red brick'])
    expect(matching({ era: 'victorian' })).toEqual(['Oak boards', 'Hexagon tile'])
    expect(matching({ style: 'craftsman' })).toEqual(['Red brick'])
    expect(matching({ era: 'edwardian', style: 'queen-anne' })).toEqual([])
    expect(matching({ query: 'o', era: 'victorian', style: 'queen-anne' })).toEqual(['Oak boards'])
  })
})

describe('distinctEras and distinctStyles', () => {
  it('distinctEras and distinctStyles read textures', () => {
    expect(distinctEras(TEXTURES)).toEqual(['edwardian', 'victorian'])
    expect(distinctStyles(TEXTURES)).toEqual(['craftsman', 'queen-anne'])
  })
})
