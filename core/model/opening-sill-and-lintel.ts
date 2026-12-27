/**
 * What an opening stores for its sill or for its lintel (ADR-0310): `none` whatever the cladding of
 * the wall is, or a stone. A size of the stone that is absent comes from the registry.
 */
export type SillOrLintelSetting =
  | { kind: 'none' }
  | {
      kind: 'stone'
      /**
       * The vertical size of the stone, in millimeters.
       * @exclusiveMinimum 0
       */
      height?: number
      /**
       * How far the stone stands out from the outdoor face of the wall, in millimeters.
       * @exclusiveMinimum 0
       */
      projection?: number
      /**
       * How far the stone runs past each jamb, in millimeters.
       * @minimum 0
       */
      extension?: number
    }

export type StoneSetting = Extract<SillOrLintelSetting, { kind: 'stone' }>

/**
 * The sill and the lintel of an opening. `Opening.sill` and `Opening.lintel` name the shared type
 * itself, because the schema generator refuses a field that names an alias of another type.
 */
export type OpeningSill = SillOrLintelSetting
export type OpeningLintel = SillOrLintelSetting
