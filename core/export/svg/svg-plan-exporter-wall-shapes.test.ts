// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { cutWallsOfFloor, deriveSceneGraph } from '../../index'
import { houseFloor, houseProject, southBay } from '../../bay/bay-house-test-support'
import { createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Point, Project, Wall } from '../../model/types'
import { SvgPlanExporter, type SvgPlanExportOptions } from './svg-plan-exporter'
import { createTwoFloorProject, FIRST_FLOOR_ID } from './svg-plan-exporter-test-fixtures'
import {
  bareOf,
  inkedOf,
  planOriginOf,
  wallBoxOf,
  wallPathsOf,
  wallRingsOf,
  withPlanOrigin,
} from './wall-ink-test-support'

const MARGIN_MM = 100
const WALL_INK = '#222222'

const at = (x: number, y: number): Point => ({ x, y })

function wall(id: string, [start, end]: [Point, Point], thickness = 114): Wall {
  return createWall(start, end, { id, thickness })
}

function door(hostWallId: string, position: number, width = 900): Opening {
  const id = `door-${hostWallId}`
  return createOpening({ id, type: 'single-swing-door', hostWallId, position, width })
}

function floorOf(walls: Wall[], openings: Opening[] = [], id = 'ground') {
  return { ...createFloor(id, { id, walls }), openings }
}

function houseOf(walls: Wall[], openings: Opening[] = []): Project {
  return withPlanOrigin(houseProject(floorOf(walls, openings)))
}

function exportOf(project: Project, options?: SvgPlanExportOptions): Document {
  const { content } = new SvgPlanExporter().export(project, options)
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function floorIdsOfWallPaths(svg: Document): (string | null)[] {
  return wallPathsOf(svg).map((path) => path.getAttribute('data-floor-id'))
}

describe('the walls of an exported plan where walls meet and end', () => {
  it('shows no bump outside a thick wall where a thinner partition runs into it', () => {
    const thick = wall('thick', [at(0, 0), at(6000, 0)], 300)
    const partition = wall('partition', [at(3000, 3000), at(3000, -150)])
    const svg = exportOf(houseOf([thick, partition]))
    const outside = [at(2900, -150.6), at(3000, -150.6), at(3100, -150.6)]

    expect(inkedOf(svg, outside)).toEqual([])
    expect(bareOf(svg, [at(3000, -100), at(3000, 1500)])).toEqual([])
  })

  it('ends a free wall square', () => {
    const svg = exportOf(houseOf([wall('free', [at(0, 0), at(4000, 0)], 300)]))
    const corners = [at(1, 149), at(1, -149), at(3999, 149), at(3999, -149)]

    expect(bareOf(svg, corners)).toEqual([])
    expect(inkedOf(svg, [at(-1, 0), at(4001, 0)])).toEqual([])
  })

  it('fills the corner of a thick and a thin wall up to its two faces and no further', () => {
    const south = wall('south', [at(0, 0), at(4000, 0)], 300)
    const east = wall('east', [at(4000, 0), at(4000, 3000)])
    const svg = exportOf(houseOf([south, east]))

    expect(bareOf(svg, [at(4052, -145), at(3948, 145)])).toEqual([])
    expect(inkedOf(svg, [at(4062, -155), at(3938, 155)])).toEqual([])
  })

  it('keeps the corner of two thick walls whole where a partition goes on past it', () => {
    const walls = [
      wall('east', [at(0, 0), at(3000, 0)], 300),
      wall('north', [at(0, 0), at(0, 3000)], 300),
      wall('partition', [at(0, 0), at(-3000, 0)]),
    ]
    const svg = exportOf(houseOf(walls))

    expect(bareOf(svg, [at(-100, -100)])).toEqual([])
  })
})

describe('the walls of an exported plan at its openings', () => {
  it('stops square at each jamb of a door and of a window', () => {
    const south = wall('south', [at(0, 0), at(6000, 0)], 300)
    const window = createOpening({
      id: 'window',
      type: 'double-hung-window',
      hostWallId: 'south',
      position: 4000,
      width: 900,
    })
    const svg = exportOf(houseOf([south], [door('south', 1500), window]))
    const clear = [1051, 1500, 1949, 3551, 4000, 4449].flatMap((x) => [at(x, -149), at(x, 149)])
    const beside = [1049, 1951, 3549, 4451].flatMap((x) => [at(x, -149), at(x, 149)])

    expect(inkedOf(svg, clear)).toEqual([])
    expect(bareOf(svg, beside)).toEqual([])
  })

  it('leaves a door beside a sharp junction of thick walls clear', () => {
    const walls = [
      wall('east', [at(0, 0), at(3000, 0)], 450),
      wall('slant', [at(0, 0), at(2121.32, 2121.32)], 450),
      wall('north', [at(0, 0), at(0, 3000)], 450),
    ]
    const svg = exportOf(houseOf(walls, [door('slant', 566.5, 813)]))
    // Points of the doorway that lie in neither of the other two walls.
    const doorway = [at(240, 240), at(283, 283), at(424, 424), at(318, 530), at(530, 318)]

    expect(inkedOf(svg, doorway)).toEqual([])
    expect(bareOf(svg, [at(848, 848), at(1500, 0), at(0, 1500)])).toEqual([])
  })

  it.each([
    { host: 'long', position: 2000, x: 2000 },
    { host: 'short', position: 2000, x: 3000 },
  ])('clears an opening of the $host one of two walls on one line', ({ host, position, x }) => {
    const walls = [
      wall('long', [at(0, 0), at(6000, 0)], 150),
      wall('short', [at(1000, 0), at(4000, 0)], 150),
    ]
    const svg = exportOf(houseOf(walls, [door(host, position)]))

    expect(inkedOf(svg, [at(x, -70), at(x, 0), at(x, 70)])).toEqual([])
    expect(bareOf(svg, [at(500, 0), at(5000, 0)])).toEqual([])
  })

  it('clears the open stretch of the wall under a bay and inks its facets corner to corner', () => {
    const svg = exportOf(withPlanOrigin(houseProject(houseFloor([southBay({ facets: [] })]))))
    const open = [at(3200, 0), at(4000, 0), at(4800, 0)]
    const corners = [at(2800, 0), at(3400, -600), at(4600, -600), at(5200, 0)]
    const facets = [at(3100, -300), at(4000, -600), at(4900, -300)]

    expect(inkedOf(svg, open)).toEqual([])
    expect(bareOf(svg, [at(2600, 0), at(5400, 0), ...corners, ...facets])).toEqual([])
  })

  it('draws a wall with a construction profile as thick as its layers', () => {
    const profiled = {
      ...wall('profiled', [at(0, 0), at(4000, 0)]),
      constructionProfile: 'solid-masonry-brick',
    }
    const svg = exportOf(houseOf([profiled]))

    expect(bareOf(svg, [at(2000, -114), at(2000, 114)])).toEqual([])
    expect(inkedOf(svg, [at(2000, -117), at(2000, 117)])).toEqual([])
  })
})

describe('the wall shapes of an exported plan', () => {
  it('fills one path for each floor, in floor order, with the wall ink and no stroke', () => {
    const paths = wallPathsOf(exportOf(createTwoFloorProject()))
    const styleOf = (path: Element) =>
      ['data-floor-id', 'fill', 'fill-rule', 'stroke'].map((name) => path.getAttribute(name))

    expect(paths.map(styleOf)).toEqual([
      [FIRST_FLOOR_ID, WALL_INK, 'nonzero', null],
      ['floor-second', WALL_INK, 'nonzero', null],
    ])
    const layer = paths[0]?.parentElement
    expect([...(layer?.children ?? [])]).toEqual(paths)
  })

  it('has no path for a floor with no walls', () => {
    const walls = [wall('south', [at(0, 0), at(4000, 0)])]
    const project = houseProject(floorOf([], [], 'empty'), floorOf(walls, [], 'built'))

    expect(floorIdsOfWallPaths(exportOf(project))).toEqual(['built'])
  })

  it('keeps an empty walls layer for a plan with no walls', () => {
    const svg = exportOf(houseProject(floorOf([])))

    expect(svg.querySelector('[data-layer="walls"]')?.children).toHaveLength(0)
  })

  it('cuts the walls of a floor by the openings of that floor only', () => {
    const walls = (id: string) => [wall(id, [at(0, 0), at(4000, 0)])]
    const ground = floorOf(walls('lower'), [door('lower', 2000)])
    const upper = floorOf(walls('upper'), [], 'upper')
    const svg = exportOf(withPlanOrigin(houseProject(ground, upper)))

    expect(inkedOf(svg, [at(2000, 0)], 'ground')).toEqual([])
    expect(bareOf(svg, [at(2000, 0)], 'upper')).toEqual([])
  })

  it('writes the rings of the wall cut of the floor, point for point', () => {
    const walls = [
      wall('south', [at(0, 0), at(4000, 0)], 300),
      wall('east', [at(4000, 0), at(4000, 3000)]),
    ]
    const project = houseOf(walls, [door('south', 2000)])
    const graph = deriveSceneGraph(project)
    const svg = exportOf(project)
    const origin = planOriginOf(svg)

    const { solid } = cutWallsOfFloor(graph.walls, graph.openings)
    const rings = wallRingsOf(svg)

    expect(rings.map((ring) => ring.length)).toEqual(solid.map((ring) => ring.length))
    const expected = solid.flat()
    rings.flat().forEach((point, index) => {
      expect(point.x - origin.x).toBeCloseTo(expected[index]!.x, 2)
      expect(origin.y - point.y).toBeCloseTo(expected[index]!.y, 2)
    })
  })
})

describe('the frame of an exported plan around its wall shapes', () => {
  function framed(walls: Wall[]) {
    const svg = exportOf(houseProject(floorOf(walls)), { annotations: false })
    const size = (name: string) => Number(svg.documentElement.getAttribute(name))
    return { width: size('width'), height: size('height'), box: wallBoxOf(svg) }
  }

  function expectMarginsAround({ width, height, box }: ReturnType<typeof framed>): void {
    expect(box.minX).toBeCloseTo(MARGIN_MM, 2)
    expect(box.minY).toBeCloseTo(MARGIN_MM, 2)
    expect(box.maxX).toBeCloseTo(width - MARGIN_MM, 2)
    expect(box.maxY).toBeCloseTo(height - MARGIN_MM, 2)
  }

  it('fits the corners of a slanted free wall exactly', () => {
    const frame = framed([wall('slope', [at(0, 0), at(3000, 4000)], 300)])

    expectMarginsAround(frame)
    // Its corners run from x = -120 to 3120 and from y = -90 to 4090.
    expect(frame.width).toBeCloseTo(3240 + 2 * MARGIN_MM, 2)
    expect(frame.height).toBeCloseTo(4180 + 2 * MARGIN_MM, 2)
  })

  it('holds a sharp corner that reaches past half of the thickness', () => {
    const frame = framed([
      wall('east', [at(0, 0), at(3000, 0)], 300),
      wall('slant', [at(0, 0), at(2298.133, 1928.363)], 300),
    ])

    expectMarginsAround(frame)
    // The outer faces of the two walls, 40 degrees apart, cross at x = -412.1.
    expect(frame.width).toBeCloseTo(3412.12 + 2 * MARGIN_MM, 0)
    expect(frame.height).toBeCloseTo(2193.27 + 2 * MARGIN_MM, 0)
  })
})
