export const BAY_MESSAGES = {
  notOnTheWall: 'The bay must lie on its wall, at least one wall thickness from each end',
  widthTooSmall: 'A bay must be at least 600 mm wide',
  depthTooSmall: 'A bay must be at least 150 mm deep',
  sideAngleOutOfRange: 'Each side of a bay must stand at 15 to 89 degrees to the wall',
  frontTooShort: 'The front of a bay must be at least 300 mm long',
  acrossAnOpening: 'The bay would cross a door or a window on its wall',
  acrossAnotherBay: 'The bay would cross another bay on its wall',
  acrossAJunction: 'Another wall meets the wall inside the bay',
} as const
