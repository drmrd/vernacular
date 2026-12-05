import { validatePackManifest } from '../core'
import { extraPackUrl } from './extra-dev-packs'

async function fetchManifestResponse(
  name: string,
  fetchFn: typeof fetch,
): Promise<Response | undefined> {
  try {
    return await fetchFn(`${extraPackUrl(name)}/manifest.json`)
  } catch {
    return undefined
  }
}

async function readJson(response: Response): Promise<{ parsed: unknown } | undefined> {
  try {
    return { parsed: await response.json() }
  } catch {
    return undefined
  }
}

function isHtmlPage(response: Response): boolean {
  return response.headers.get('content-type')?.toLowerCase().includes('text/html') ?? false
}

/** The first reason the pack under `/packs/<name>` cannot load, or undefined when it can. */
export async function extraPackProblem(
  name: string,
  fetchFn: typeof fetch,
): Promise<string | undefined> {
  const response = await fetchManifestResponse(name, fetchFn)
  if (!response) return 'manifest.json could not be fetched'
  if (!response.ok) return `manifest.json was not found (HTTP ${response.status})`
  if (isHtmlPage(response)) {
    return 'manifest.json was not found (the server returned an HTML page; check the folder name under public/packs)'
  }
  const json = await readJson(response)
  if (!json) return 'manifest.json is not valid JSON'
  return validatePackManifest(json.parsed).errors[0]
}

/** Writes one console warning per extra pack that cannot load. Never rejects. */
export async function warnAboutUnloadableExtraPacks(
  names: readonly string[],
  fetchFn: typeof fetch,
): Promise<void> {
  const problems = await Promise.all(names.map((name) => extraPackProblem(name, fetchFn)))
  names.forEach((name, index) => {
    const problem = problems[index]
    if (problem) console.warn(`Extra pack "${name}" was not loaded: ${problem}`)
  })
}

// Pack names already checked, so the several library creations of one page load (one per
// hook, twice each under StrictMode) check each pack only once.
const checkedExtraPackNames = new Set<string>()

/** Like `warnAboutUnloadableExtraPacks`, but skips packs already checked on this page load. */
export function warnOnceAboutUnloadableExtraPacks(
  names: readonly string[],
  fetchFn: typeof fetch,
): Promise<void> {
  const unchecked = names.filter((name) => !checkedExtraPackNames.has(name))
  unchecked.forEach((name) => checkedExtraPackNames.add(name))
  return warnAboutUnloadableExtraPacks(unchecked, fetchFn)
}
