/** The keys of a floor that hold its elements. Its roofs, porches, and bays can be absent. */
export type FloorListKey =
  | 'walls'
  | 'underlays'
  | 'openings'
  | 'dimensions'
  | 'furniture'
  | 'roofs'
  | 'porches'
  | 'bays'

/** The list that stores the elements of a kind: one on each floor, or one on the project. */
export type ElementStore =
  | { readonly floorList: FloorListKey }
  | { readonly projectList: 'stairs' | 'chimneys' }
