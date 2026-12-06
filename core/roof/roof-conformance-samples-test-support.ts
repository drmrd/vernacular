import type { Roof } from '../model/roof'

/**
 * Roofs where two faces share a corner that lies on a third face's boundary, as exact numbers so
 * they stay examples when the arbitraries change.
 */

/** Five eave edges, pitch 0.997: two bent halves of an eave share a corner on the first face. */
export const FIVE_EDGE_ROOF_WITH_TWO_BENT_EAVES: Roof = {
  id: 'roof-random',
  outline: [
    { id: 'edge-0', start: { x: 53555.13797872555, y: 7.19121349392663e-301 }, kind: 'eave' },
    { id: 'edge-1', start: { x: 52828.3577624546, y: 2153.9262789936847 }, kind: 'eave' },
    { id: 'edge-1-second', start: { x: 51886.87894451608, y: 2790.730528473962 }, kind: 'eave' },
    { id: 'edge-2', start: { x: 50945.16984634791, y: 3427.1941890315343 }, kind: 'eave' },
    { id: 'edge-2-second', start: { x: 52250.14998040133, y: 1713.5941000113655 }, kind: 'eave' },
  ],
  pitch: 0.9965935777784637,
  overhang: 1676,
  rakeOverhang: 793,
  plateHeight: 3335,
}

/** Nine edges of near-straight eaves, pitch 0.902: two bent halves share a corner on a neighbor. */
export const NINE_EDGE_ROOF_OF_NEAR_STRAIGHT_EAVES: Roof = {
  id: 'roof-random',
  outline: [
    { id: 'edge-0', start: { x: 11392.829032152327, y: -49999.9999999999 }, kind: 'eave' },
    { id: 'edge-1', start: { x: 10287.111236485884, y: -45103.88973122339 }, kind: 'eave' },
    { id: 'edge-2', start: { x: 1629.59117586264, y: -38724.31882521478 }, kind: 'eave' },
    { id: 'edge-3', start: { x: -8479.930397887309, y: -42391.627388012515 }, kind: 'eave' },
    { id: 'edge-4', start: { x: -11033.647821910192, y: -52838.162979447945 }, kind: 'eave' },
    { id: 'edge-4-second', start: { x: -7394.896787466431, y: -56796.999367271994 }, kind: 'eave' },
    { id: 'edge-5', start: { x: -3756.1428080476912, y: -60755.83304823026 }, kind: 'abutting' },
    { id: 'edge-6', start: { x: 1656.8792174035225, y: -61271.703713937255 }, kind: 'eave' },
    { id: 'edge-7', start: { x: 6317.198641382002, y: -59481.01021416876 }, kind: 'abutting' },
  ],
  pitch: 0.9024764921329163,
  overhang: 1254,
  rakeOverhang: 586,
  plateHeight: 2897,
}

/** Six edges, pitch 5: two bent halves of the second eave share a corner on the third face. */
export const SIX_EDGE_STEEP_ROOF_WITH_A_BENT_EAVE: Roof = {
  id: 'roof-random',
  outline: [
    { id: 'edge-0', start: { x: 3768.1599535306855, y: 3.578926727182446e-19 }, kind: 'eave' },
    { id: 'edge-0-second', start: { x: 2869.419371581894, y: 1605.9305992343068 }, kind: 'eave' },
    { id: 'edge-1', start: { x: 1970.599466237877, y: 3211.8168034704863 }, kind: 'eave' },
    {
      id: 'edge-1-second-4',
      start: { x: 1970.5689912652033, y: 1605.9084017950568 },
      kind: 'eave',
    },
    {
      id: 'edge-1-second',
      start: { x: 1970.5456567151782, y: -6.820962656870323e-13 },
      kind: 'eave',
    },
    { id: 'edge-2', start: { x: 1970.5994662378741, y: -3211.8168034704877 }, kind: 'eave' },
  ],
  pitch: 4.999999999999985,
  overhang: 1843,
  rakeOverhang: 1850,
  plateHeight: 2010,
}
