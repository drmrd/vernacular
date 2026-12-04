const PLACEHOLDER = '__VERNACULAR_PRECACHE_MANIFEST__'
const QUOTED_PLACEHOLDER = new RegExp(`(['"\`])${PLACEHOLDER}\\1`, 'g')
const MODULE_IMPORT = /\bimport\s*(?:\(|['"`{*]|\s[\w$]+\s*(?:,|\bfrom\b))/
const IMPORT_SCRIPTS_CALL = /\bimportScripts\s*\(/

/**
 * @param {string} source the built worker script
 * @param {import('./precache-list.mjs').PrecacheManifest} manifest
 * @returns {string} the script with the placeholder replaced by the list as a string literal
 */
export function stampWorkerSource(source, manifest) {
  if (MODULE_IMPORT.test(source) || IMPORT_SCRIPTS_CALL.test(source)) {
    throw new Error('the service worker must be one file with no imports')
  }
  const occurrences = source.match(QUOTED_PLACEHOLDER)?.length ?? 0
  if (occurrences !== 1) {
    throw new Error(`expected the precache placeholder once, found ${occurrences}`)
  }
  const literal = JSON.stringify(JSON.stringify(manifest))
  return source.replace(QUOTED_PLACEHOLDER, () => literal)
}
