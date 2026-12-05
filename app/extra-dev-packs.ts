import { isDevelopmentBuild } from './development-build'
import { searchParam } from './url-seams'

export const EXTRA_PACKS_PARAM = 'packs'

export interface ExtraPackRequest {
  developmentBuild: boolean
  /** The value of the `packs` URL parameter, or null when the address has none. */
  urlValue: string | null
  /** The value of VITE_EXTRA_PACKS, or undefined when it is not set. */
  environmentValue: string | undefined
}

const PLAIN_FOLDER_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

function isPlainFolderName(name: string): boolean {
  return PLAIN_FOLDER_NAME.test(name) && !name.includes('..')
}

export function extraPackNames(request: ExtraPackRequest): string[] {
  if (!request.developmentBuild) return []
  const listValue = request.urlValue ?? request.environmentValue ?? ''
  const names = listValue
    .split(',')
    .map((entry) => entry.trim())
    .filter(isPlainFolderName)
  return [...new Set(names)]
}

/** Reads the build flag, searchParam('packs'), and import.meta.env.VITE_EXTRA_PACKS. */
export function requestedExtraPackNames(): string[] {
  if (!isDevelopmentBuild()) return []
  return extraPackNames({
    developmentBuild: true,
    urlValue: searchParam(EXTRA_PACKS_PARAM),
    environmentValue: import.meta.env.VITE_EXTRA_PACKS,
  })
}

/** The address a pack is served from. */
export function extraPackUrl(name: string): string {
  return `/packs/${name}`
}
