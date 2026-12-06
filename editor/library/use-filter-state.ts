import { useState } from 'react'

import { DEFAULT_FILTERS, type LibraryFilters } from './library-filter'

/** The browsing filters and the one way to change them, kept together so neither travels alone. */
export interface LibraryFilterState {
  filters: LibraryFilters
  setFilters: (filters: LibraryFilters) => void
}

// A listing keeps its own browsing filters unless a host supplies them, which is
// how the launcher keeps a search term alive across a close: the panel holding
// the state unmounts, the launcher does not.
export function useFilterState(hostState: LibraryFilterState | undefined): LibraryFilterState {
  const [ownFilters, setOwnFilters] = useState<LibraryFilters>(DEFAULT_FILTERS)
  return hostState ?? { filters: ownFilters, setFilters: setOwnFilters }
}
