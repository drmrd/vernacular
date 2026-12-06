import {
  parseAssetReference,
  type AssetReference,
  type SurfaceTextureRole,
  type SurfaceTextureRoleMap,
} from '../core'

const ROLES: readonly SurfaceTextureRole[] = ['exterior', 'interior', 'floor', 'ceiling']
const CONTENT_HASH = /^[0-9a-f]{64}$/

export interface ParsedSurfaceTextureEntries {
  roles: SurfaceTextureRoleMap
  /** The comma-separated entries that are not `<role>:<asset reference>`, in address order. */
  rejectedEntries: string[]
}

function readReference(text: string): AssetReference | undefined {
  try {
    const reference = parseAssetReference(text)
    return CONTENT_HASH.test(reference.contentHash) ? reference : undefined
  } catch {
    return undefined
  }
}

function isSurfaceTextureRole(text: string): text is SurfaceTextureRole {
  return (ROLES as readonly string[]).includes(text)
}

function readEntry(entry: string): [SurfaceTextureRole, AssetReference] | undefined {
  const colonIndex = entry.indexOf(':')
  if (colonIndex === -1) return undefined
  const role = entry.slice(0, colonIndex)
  const reference = readReference(entry.slice(colonIndex + 1))
  return isSurfaceTextureRole(role) && reference !== undefined ? [role, reference] : undefined
}

/** Splits `<role>:<asset reference>,...` into a role map; reports nothing, so a caller chooses. */
export function parseSurfaceTextureEntries(urlValue: string): ParsedSurfaceTextureEntries {
  const roles: SurfaceTextureRoleMap = {}
  const rejectedEntries: string[] = []
  for (const entry of urlValue.split(',')) {
    const parsed = readEntry(entry)
    if (parsed === undefined) rejectedEntries.push(entry)
    else roles[parsed[0]] = parsed[1]
  }
  return { roles, rejectedEntries }
}
