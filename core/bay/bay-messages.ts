export const BAY_MESSAGES = {
  hostWallMissing: 'The wall of the bay is not on this floor',
  notOnTheWall: 'The bay must lie on its wall, at least one wall thickness from each end',
  widthTooSmall: 'A bay must be at least 600 mm wide',
  depthTooSmall: 'A bay must be at least 150 mm deep',
  sideAngleOutOfRange: 'Each side of a bay must stand at 15 to 89 degrees to the wall',
  frontTooShort: 'The front of a bay must be at least 300 mm long',
  wallThicknessNotPositive: 'The walls of a bay must be more than 0 mm thick',
  headHeightNotPositive: 'The head of a bay must be more than 0 mm above the floor',
  segmentsNotWhole: 'The number of facets of a bay must be a whole number',
  bowTooDeep: 'A bow window must be no deeper than half its width',
  noBowOfThatSize: 'No bow window on this wall can have that size',
  segmentsOutOfRange: 'A bow window must have 3 to 9 facets',
  orielOnTheLowestFloor: 'An oriel cannot stand on the lowest floor',
  acrossAnOpening: 'The bay would cross a door or a window on its wall',
  acrossAnotherBay: 'The bay would cross another bay on its wall',
  acrossAJunction: 'Another wall meets the wall inside the bay',
  windowHeightNotPositive: 'The window height on a bay must be more than 0 mm',
  sillBelowTheFloor: 'The sill of a window on a bay must be 0 mm or more above the floor',
  jambBelowZero: 'The jamb beside a window on a bay must be 0 mm or more',
  projectingWindowOnAFacet: 'A window that projects from the wall cannot stand on a facet of a bay',
  windowTooNarrow: 'A window on a bay must be at least 50 mm wide',
  windowTooWideForTheFacet: 'The window is too wide for its part of the bay',
  windowOffTheFacet: 'The window must stay clear of both ends of its part of the bay',
} as const

/** A message that a rule of a bay gives. Each one names one rule of a bay. */
export type BayMessage = (typeof BAY_MESSAGES)[keyof typeof BAY_MESSAGES]
