const ROOF_KEY_KINDS = ['roof-plane', 'gable-wall', 'roof-trim']

/** Whether a paint key belongs to a surface of this roof. */
export function isRoofPaintKey(key: string, roofId: string): boolean {
  const [kind, keyRoofId] = key.split(':')
  return ROOF_KEY_KINDS.includes(kind ?? '') && keyRoofId === roofId
}
