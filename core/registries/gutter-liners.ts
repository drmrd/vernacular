/* eslint-disable @typescript-eslint/naming-convention -- liner ids are data, not identifiers. */
import type { GutterLiner } from '../model/roof'
import { createRegistry, type Registry, type RegistryEntry } from './registry'

/** What a gutter liner is called, and its color when weathered and unpainted. */
export interface GutterLinerEntry extends RegistryEntry {
  id: GutterLiner
  name: string
  color: string
}

export const GUTTER_LINER_REGISTRY_VERSION = 1

const ENTRY_OF_LINER: Readonly<Record<GutterLiner, GutterLinerEntry>> = {
  copper: { id: 'copper', name: 'Copper', color: '#8c5a3c' },
  terne: { id: 'terne', name: 'Terne (tin)', color: '#6e6f6b' },
  lead: { id: 'lead', name: 'Lead', color: '#7a7d82' },
  epdm: { id: 'epdm', name: 'EPDM rubber', color: '#2e2f31' },
  'roofing-felt': { id: 'roofing-felt', name: 'Roofing felt', color: '#4a4b4d' },
  asphalt: { id: 'asphalt', name: 'Asphalt', color: '#232323' },
}

export const builtinGutterLiners: Registry<GutterLinerEntry> = createRegistry(
  GUTTER_LINER_REGISTRY_VERSION,
  Object.values(ENTRY_OF_LINER),
)

/** The name and color of a gutter liner. */
export function gutterLinerFor(liner: GutterLiner): GutterLinerEntry {
  return ENTRY_OF_LINER[liner]
}
