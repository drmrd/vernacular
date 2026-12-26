/** A point in Three.js world space: right-handed, Y-up, millimeters. */
export interface Vector3 {
  x: number
  y: number
  z: number
}

export function distanceBetween(from: Vector3, to: Vector3): number {
  return Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
}

/** An axis-aligned bounding box in world space. */
export interface Bounds3 {
  min: Vector3
  max: Vector3
}
