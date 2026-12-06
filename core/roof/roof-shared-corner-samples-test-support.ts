import type { Roof } from '../model/roof'

/**
 * Roofs from the multi-bend arbitrary where a face corner lay on a neighbor's edge interior yet was
 * not a corner of that neighbor, as exact numbers so they stay examples when the arbitrary changes.
 */

export const LEFTOVER_SHARED_CORNER_ROOFS: ReadonlyArray<readonly [label: string, roof: Roof]> = [
  [
    '10 edges, pitch 2.205, overhang 761 mm',
    {
      id: 'roof-random',
      outline: [
        {
          id: 'edge-0',
          start: { x: -46377.96912611963, y: 3.1285878938529044e-122 },
          kind: 'eave',
        },
        { id: 'edge-1', start: { x: -47156.48141785882, y: 2243.5484671297854 }, kind: 'eave' },
        {
          id: 'edge-1-second',
          start: { x: -49256.88706178176, y: 2800.8285967005445 },
          kind: 'eave',
        },
        { id: 'edge-2', start: { x: -51357.29403562576, y: 3358.1037137344733 }, kind: 'abutting' },
        { id: 'edge-3', start: { x: -52938.7430534211, y: -2117.285270650071 }, kind: 'abutting' },
        {
          id: 'edge-4',
          start: { x: -51724.98427125481, y: -3184.8919785867197 },
          kind: 'abutting',
        },
        { id: 'edge-5', start: { x: -50167.652246817226, y: -3618.1487497724133 }, kind: 'eave' },
        {
          id: 'edge-5-second',
          start: { x: -49368.15869925402, y: -3472.689497026936 },
          kind: 'eave',
        },
        { id: 'edge-6', start: { x: -48568.667000109286, y: -3327.220085111054 }, kind: 'gable' },
        { id: 'edge-7', start: { x: -47084.89925610529, y: -2149.7198199502864 }, kind: 'eave' },
      ],
      pitch: 2.204838514573537,
      overhang: 761,
      rakeOverhang: 1004,
      plateHeight: 3862,
    },
  ],
  [
    '7 edges, pitch 2.686, overhang 1995 mm',
    {
      id: 'roof-random',
      outline: [
        { id: 'edge-0', start: { x: 4866.539105815192, y: -49999.99999999986 }, kind: 'eave' },
        {
          id: 'edge-0-second',
          start: { x: 2787.986639651887, y: -47592.721285701984 },
          kind: 'eave',
        },
        { id: 'edge-1', start: { x: 709.4282954641867, y: -45185.44764676667 }, kind: 'eave' },
        {
          id: 'edge-1-second',
          start: { x: -459.4227424189777, y: -45299.69078109624 },
          kind: 'eave',
        },
        {
          id: 'edge-2',
          start: { x: -1628.2730102648882, y: -45413.94179360175 },
          kind: 'abutting',
        },
        { id: 'edge-3', start: { x: -3902.4192483051856, y: -47092.367478706 }, kind: 'gable' },
        { id: 'edge-4', start: { x: -4843.2395985174, y: -50475.639632265236 }, kind: 'eave' },
      ],
      pitch: 2.6864117439770374,
      overhang: 1995,
      rakeOverhang: 1160,
      plateHeight: 2005,
    },
  ],
  [
    '8 edges, pitch 0.05, overhang 1144 mm',
    {
      id: 'roof-random',
      outline: [
        { id: 'edge-0', start: { x: 5506.743347504418, y: -7.350775665419118e-43 }, kind: 'eave' },
        {
          id: 'edge-0-second',
          start: { x: 5172.601911462551, y: 1321.9860470991582 },
          kind: 'eave',
        },
        { id: 'edge-1', start: { x: 4831.46779250136, y: 2642.1849415410343 }, kind: 'abutting' },
        { id: 'edge-2', start: { x: 518.3372846183499, y: 5482.294114206081 }, kind: 'gable' },
        { id: 'edge-3', start: { x: -3587.253730593988, y: 4178.01782758567 }, kind: 'eave' },
        {
          id: 'edge-3-second-7',
          start: { x: -1498.9496357644211, y: 2443.867349745961 },
          kind: 'eave',
        },
        { id: 'edge-3-second', start: { x: 589.357034711396, y: 709.7199735636963 }, kind: 'eave' },
        { id: 'edge-4', start: { x: 4765.975175923422, y: -2758.568998188348 }, kind: 'gable' },
      ],
      pitch: 0.05000000000000002,
      overhang: 1144,
      rakeOverhang: 59,
      plateHeight: 3919,
    },
  ],
  [
    '9 edges, pitch 0.05, overhang 587 mm',
    {
      id: 'roof-random',
      outline: [
        { id: 'edge-0', start: { x: 4290.77108128285, y: 5.1377403460907224e-107 }, kind: 'eave' },
        { id: 'edge-1', start: { x: 3751.5516493759137, y: 2082.4448837935806 }, kind: 'eave' },
        {
          id: 'edge-1-second',
          start: { x: 1004.8198957954472, y: 3001.8674225414743 },
          kind: 'eave',
        },
        { id: 'edge-2', start: { x: -1741.91463578167, y: 3921.2816621128877 }, kind: 'eave' },
        {
          id: 'edge-2-second-6',
          start: { x: -2355.8786721576444, y: 3164.6662396636902 },
          kind: 'eave',
        },
        {
          id: 'edge-2-second',
          start: { x: -2969.835153359652, y: 2408.04468654674 },
          kind: 'eave',
        },
        {
          id: 'edge-2-second-second',
          start: { x: -3583.237554955881, y: 1650.9738647479387 },
          kind: 'eave',
        },
        { id: 'edge-3', start: { x: -4196.626432238262, y: 893.8920853281759 }, kind: 'abutting' },
        { id: 'edge-4', start: { x: -3479.4529756960565, y: -2510.8013585094805 }, kind: 'gable' },
      ],
      pitch: 0.05000000000000004,
      overhang: 587,
      rakeOverhang: 818,
      plateHeight: 2000,
    },
  ],
]
