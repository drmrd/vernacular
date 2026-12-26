import * as THREE from 'three'
import { planToWorld, type FurnitureSceneNode } from '../../core'

// An invented rigged model in memory: a box of 1 by 2 by 1 m, wholly weighted to the second of
// two joints, whose pose turns it a quarter turn about z and leaves it lying 3 m along x, 2 m
// long and 1 m high. A small second mesh without a skin sits inside the posed box.

export const RIGGED_MESH = 'rigged'
export const PLAIN_MESH = 'plain'

/** The posed box in meters is this wide, high, and deep. */
export const POSED_SIZE_M = { x: 2, y: 1, z: 1 }
/** How far the posed box lies along x from the stored one, in meters. */
export const POSE_SHIFT_M = 3
/** The stored, unposed box in meters is this wide, high, and deep. */
export const STORED_SIZE_M = { x: 1, y: 2, z: 1 }

const PLAIN_SIZE_M = 0.2
/** How much longer along its stored y the morph target makes the rigged box, in meters. */
const MORPH_LENGTH_M = 1
/** A node transform in the range of exported rigs, which a skinned mesh ignores. */
const NODE_SCALE = 0.01
const NODE_SHIFT = { x: 7, y: -2, z: 3 }
const NODE_TRANSFORM = {
  translation: Object.values(NODE_SHIFT),
  rotation: [Math.SQRT1_2, 0, 0, Math.SQRT1_2],
  scale: [NODE_SCALE, NODE_SCALE, NODE_SCALE],
}
const JOINT_X = 4
const JOINT_Y = 0.5
const JOINT_AT = [JOINT_X, JOINT_Y, 0]
const QUARTER_TURN_ABOUT_Z = [0, 0, Math.SQRT1_2, Math.SQRT1_2]

const FLOAT = 5126
const SHORT = 5122
const UNSIGNED_SHORT = 5123
const UNSIGNED_BYTE = 5121
const SHORT_MAX = 32767
/** Quantized positions are stored at half size, and the inverse bind matrices double them. */
const QUANTIZED_SCALE = 2
const INFLUENCES = 4
const COMPONENTS = new Map([
  ['VEC3', Object.keys(POSED_SIZE_M).length],
  ['VEC4', INFLUENCES],
  ['MAT4', INFLUENCES * INFLUENCES],
])
const ALIGNMENT = 4

/** Where the quarter turn of the pose takes a direction. */
export function afterQuarterTurn({ x, y, z }: THREE.Vector3): THREE.Vector3 {
  return new THREE.Vector3(0 - y, x, z)
}

function riggedBox(): THREE.BoxGeometry {
  const { x, y, z } = STORED_SIZE_M
  return new THREE.BoxGeometry(x, y, z).translate(0, y / 2, 0)
}

/** A unit tangent in the plane of each stored face, one for each vertex. */
export function storedTangents(): THREE.Vector3[] {
  const normals = riggedBox().getAttribute('normal')
  return Array.from(
    { length: normals.count },
    (_, at) => new THREE.Vector3(normals.getY(at), normals.getZ(at), normals.getX(at)),
  )
}

export function meshNamed(root: THREE.Object3D, name: string): THREE.Mesh {
  const found = root.getObjectByName(name)
  if (!(found instanceof THREE.Mesh)) throw new Error(`expected a mesh named ${name}`)
  return found
}

export function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes
}

/** Where each vertex of the rigged box of a placed copy is drawn, in world millimeters. */
export function drawnVertices({ group }: { group: THREE.Object3D }): THREE.Vector3[] {
  const mesh = meshNamed(group, RIGGED_MESH)
  const { count } = mesh.geometry.getAttribute('position')
  return Array.from({ length: count }, (_, at) =>
    mesh.getVertexPosition(at, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
  )
}

/** The distinct places among the points, in whole millimeters. */
export function placesOf(points: ReadonlyArray<{ x: number; y: number; z: number }>): string[] {
  const places = points.map(({ x, y, z }) => `${Math.round(x)},${Math.round(y)},${Math.round(z)}`)
  return [...new Set(places)].sort()
}

/** The eight corners of the box that a placed piece occupies. */
export function boxCorners({ node }: { node: FurnitureSceneNode }) {
  return node.footprintCorners.flatMap((corner) =>
    [0, node.height].map((height) => planToWorld(corner, height)),
  )
}

interface AccessorSpec {
  data: THREE.TypedArray
  componentType: number
  type: 'SCALAR' | 'VEC3' | 'VEC4' | 'MAT4'
  count: number
  stride?: number
  extra?: object
}

function createBuffer() {
  const chunks: Buffer[] = []
  const bufferViews: object[] = []
  const accessors: object[] = []
  let byteLength = 0
  function add({ data, stride, extra, ...accessor }: AccessorSpec): number {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
    const padded = Buffer.alloc(Math.ceil(bytes.length / ALIGNMENT) * ALIGNMENT)
    bytes.copy(padded)
    const view = { buffer: 0, byteOffset: byteLength, byteLength: bytes.length }
    bufferViews.push(stride === undefined ? view : { ...view, byteStride: stride })
    chunks.push(padded)
    byteLength += padded.length
    accessors.push({ ...accessor, ...extra, bufferView: bufferViews.length - 1 })
    return accessors.length - 1
  }
  const buffers = () => {
    const base64 = Buffer.concat(chunks).toString('base64')
    return [{ byteLength, uri: `data:application/octet-stream;base64,${base64}` }]
  }
  return { add, bufferViews, accessors, buffers }
}

type ModelBuffer = ReturnType<typeof createBuffer>

function floats(
  buffer: ModelBuffer,
  values: ArrayLike<number>,
  type: 'VEC3' | 'VEC4' | 'MAT4',
): number {
  const size = COMPONENTS.get(type)!
  const data = new Float32Array(values)
  return buffer.add({ data, componentType: FLOAT, type, count: data.length / size })
}

function positions(buffer: ModelBuffer, geometry: THREE.BufferGeometry): number {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox!
  return buffer.add({
    data: new Float32Array(geometry.getAttribute('position').array),
    componentType: FLOAT,
    type: 'VEC3',
    count: geometry.getAttribute('position').count,
    extra: { min: min.toArray(), max: max.toArray() },
  })
}

/** Positions as normalized 16-bit integers, padded to four components as alignment requires. */
function quantizedPositions(buffer: ModelBuffer, geometry: THREE.BufferGeometry): number {
  const shrink = 1 / QUANTIZED_SCALE
  const stored = geometry.clone().scale(shrink, shrink, shrink)
  const source = stored.getAttribute('position')
  const data = new Int16Array(source.count * INFLUENCES)
  for (let at = 0; at < source.count; at += 1) {
    const point = new THREE.Vector3().fromBufferAttribute(source, at).multiplyScalar(SHORT_MAX)
    data.set(point.round().toArray(), at * INFLUENCES)
  }
  stored.computeBoundingBox()
  const toStored = (corner: THREE.Vector3) =>
    corner.clone().multiplyScalar(SHORT_MAX).round().toArray()
  const { min, max } = stored.boundingBox!
  return buffer.add({
    data,
    componentType: SHORT,
    type: 'VEC3',
    count: source.count,
    stride: INFLUENCES * Int16Array.BYTES_PER_ELEMENT,
    extra: { normalized: true, min: toStored(min), max: toStored(max) },
  })
}

function indices(buffer: ModelBuffer, geometry: THREE.BufferGeometry): number {
  const data = new Uint16Array(geometry.getIndex()!.array)
  return buffer.add({ data, componentType: UNSIGNED_SHORT, type: 'SCALAR', count: data.length })
}

/** The offsets of a morph target that moves the top of the stored box further along y. */
function lengthening(buffer: ModelBuffer, geometry: THREE.BufferGeometry): number {
  const offsets = geometry.clone()
  const position = offsets.getAttribute('position')
  for (let at = 0; at < position.count; at += 1) {
    position.setXYZ(at, 0, position.getY(at) > 0 ? MORPH_LENGTH_M : 0, 0)
  }
  return positions(buffer, offsets)
}

/** Every vertex follows the second joint alone. */
function skinAttributes(buffer: ModelBuffer, count: number) {
  const joints = new Uint8Array(count * INFLUENCES)
  const weights = new Float32Array(count * INFLUENCES)
  for (let at = 0; at < count; at += 1) {
    joints[at * INFLUENCES] = 1
    weights[at * INFLUENCES] = 1
  }
  return {
    ['JOINTS_0']: buffer.add({ data: joints, componentType: UNSIGNED_BYTE, type: 'VEC4', count }),
    ['WEIGHTS_0']: floats(buffer, weights, 'VEC4'),
  }
}

function riggedPrimitive(buffer: ModelBuffer, { quantized, morphed }: RiggedModelOptions): object {
  const geometry = riggedBox()
  // The quantized model has no tangents, as most model files have none.
  const tangents = storedTangents().flatMap((tangent) => [...tangent.toArray(), 1])
  return {
    attributes: {
      ['POSITION']: (quantized ? quantizedPositions : positions)(buffer, geometry),
      ['NORMAL']: floats(buffer, geometry.getAttribute('normal').array, 'VEC3'),
      ...(quantized ? {} : { ['TANGENT']: floats(buffer, tangents, 'VEC4') }),
      ...skinAttributes(buffer, geometry.getAttribute('position').count),
    },
    indices: indices(buffer, geometry),
    material: 0,
    ...(morphed ? { targets: [{ ['POSITION']: lengthening(buffer, geometry) }] } : {}),
  }
}

function riggedMesh(buffer: ModelBuffer, options: RiggedModelOptions): object {
  const weights = options.morphed ? { weights: [1] } : {}
  return { primitives: [riggedPrimitive(buffer, options)], ...weights }
}

function plainPrimitive(buffer: ModelBuffer): object {
  const geometry = new THREE.BoxGeometry(PLAIN_SIZE_M, PLAIN_SIZE_M, PLAIN_SIZE_M)
  geometry.translate(POSE_SHIFT_M, POSED_SIZE_M.y / 2, 0)
  return {
    attributes: {
      ['POSITION']: positions(buffer, geometry),
      ['NORMAL']: floats(buffer, geometry.getAttribute('normal').array, 'VEC3'),
    },
    indices: indices(buffer, geometry),
    material: 1,
  }
}

export interface RiggedModelOptions {
  /** Stores the rigged positions as normalized 16-bit integers (`KHR_mesh_quantization`). */
  quantized?: boolean
  /** Poses the second joint so that the posed box has no width, and leaves out the plain mesh. */
  flat?: boolean
  /** Gives the node of the rigged mesh a translation, a turn, and a uniform scale. */
  moved?: boolean
  /** Adds one position morph target, at a mesh weight of 1, that lengthens the box by 1 m. */
  morphed?: boolean
}

// Places in the node list.
const RIGGED_NODE = 0
const PLAIN_NODE = 1
const ROOT_JOINT_NODE = 2
const POSE_JOINT_NODE = 3
const JOINTS = [ROOT_JOINT_NODE, POSE_JOINT_NODE]

function nodes({ flat, moved }: RiggedModelOptions): object[] {
  const pose = { translation: JOINT_AT, rotation: QUARTER_TURN_ABOUT_Z }
  return [
    { name: RIGGED_MESH, mesh: 0, skin: 0, ...(moved ? NODE_TRANSFORM : {}) },
    { name: PLAIN_MESH, mesh: 1 },
    { name: 'root-joint' },
    { name: 'pose-joint', ...pose, ...(flat ? { scale: [1, 0, 1] } : {}) },
  ]
}

export function riggedModelBytes(options: RiggedModelOptions = {}): Uint8Array {
  const { quantized = false, flat = false } = options
  const buffer = createBuffer()
  const meshes = [riggedMesh(buffer, options), { primitives: [plainPrimitive(buffer)] }]
  const scale = quantized ? QUANTIZED_SCALE : 1
  const bind = new THREE.Matrix4().makeScale(scale, scale, scale)
  const inverseBindMatrices = floats(buffer, [...bind.elements, ...bind.elements], 'MAT4')
  const extensions = quantized ? ['KHR_mesh_quantization'] : []
  const gltf = {
    asset: { version: '2.0' },
    ...(quantized ? { extensionsUsed: extensions, extensionsRequired: extensions } : {}),
    scene: 0,
    scenes: [{ nodes: [RIGGED_NODE, ...(flat ? [] : [PLAIN_NODE]), ...JOINTS] }],
    nodes: nodes(options),
    meshes,
    materials: [{ name: 'oak' }, { name: 'brass' }],
    skins: [{ joints: JOINTS, inverseBindMatrices }],
    accessors: buffer.accessors,
    bufferViews: buffer.bufferViews,
    buffers: buffer.buffers(),
  }
  return new TextEncoder().encode(JSON.stringify(gltf))
}
