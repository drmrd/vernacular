import { useState } from 'react'

import { DEFAULT_FILTERS, type LibraryFilters } from './library-filter'
import type { LibraryFilterState } from './library-panel'

// The panel keeps its own browsing filters unless a host supplies them, which is
// how the launcher keeps a search term alive across a close: the panel holding
// the state unmounts, the launcher does not.
export function useFilterState(hostState: LibraryFilterState | undefined): LibraryFilterState {
  const [ownFilters, setOwnFilters] = useState<LibraryFilters>(DEFAULT_FILTERS)
  return hostState ?? { filters: ownFilters, setFilters: setOwnFilters }
}
