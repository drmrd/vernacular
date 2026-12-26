import * as THREE from 'three'

const POSITION_SIZE = 3

/** The place of each vertex as the skeleton draws it, in the space of the mesh. */
function posedPositions(mesh: THREE.SkinnedMesh): THREE.BufferAttribute {
  const { count } = mesh.geometry.getAttribute('position')
  const posed = new THREE.Float32BufferAttribute(count * POSITION_SIZE, POSITION_SIZE)
  const position = new THREE.Vector3()
  for (let index = 0; index < count; index += 1) {
    mesh.getVertexPosition(index, position)
    posed.setXYZ(index, position.x, position.y, position.z)
  }
  return posed
}

/** The normals or tangents turned with the skeleton. The fourth value of a tangent is a sign. */
function posedDirections(mesh: THREE.SkinnedMesh, name: 'normal' | 'tangent') {
  const stored = mesh.geometry.getAttribute(name)
  const { count, itemSize } = stored
  const posed = new THREE.Float32BufferAttribute(count * itemSize, itemSize)
  const direction = new THREE.Vector4()
  for (let index = 0; index < count; index += 1) {
    for (let component = 0; component < itemSize; component += 1) {
      posed.setComponent(index, component, stored.getComponent(index, component))
    }
    // With a fourth value of zero the bones turn the vector and do not move it.
    direction.set(stored.getX(index), stored.getY(index), stored.getZ(index), 0)
    mesh.applyBoneTransform(index, direction)
    direction.normalize()
    posed.setXYZ(index, direction.x, direction.y, direction.z)
  }
  return posed
}

/**
 * A copy of the geometry in the pose of the skeleton. The posed values go into new float
 * attributes, because the stored ones can be normalized integers, which hold nothing past 1.
 */
function posedGeometry(mesh: THREE.SkinnedMesh): THREE.BufferGeometry {
  const geometry = mesh.geometry.clone()
  geometry.setAttribute('position', posedPositions(mesh))
  for (const name of ['normal', 'tangent'] as const) {
    if (geometry.hasAttribute(name)) geometry.setAttribute(name, posedDirections(mesh, name))
  }
  geometry.deleteAttribute('skinIndex')
  geometry.deleteAttribute('skinWeight')
  geometry.morphAttributes = {}
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

/** Puts a plain mesh in the pose of the skeleton where the skinned mesh was in the tree. */
function replaceWithPosedMesh(mesh: THREE.SkinnedMesh): void {
  const plain = new THREE.Mesh().copy(mesh, false)
  plain.geometry = posedGeometry(mesh)
  for (const child of [...mesh.children]) plain.add(child)
  // Adding every sibling again, in order, gives the plain mesh the place of the skinned one.
  mesh.parent?.add(...mesh.parent.children.map((sibling) => (sibling === mesh ? plain : sibling)))
  mesh.removeFromParent()
}

/**
 * Fixes every skinned mesh of a model in the pose of its file, as a plain mesh (ADR-0322). A
 * clone of a skinned mesh shares the skeleton of the original, so it is drawn in the place of
 * the original. The bones stay in the tree as empty nodes.
 */
export function bakeRestPose(model: THREE.Object3D): void {
  model.updateMatrixWorld(true)
  const skinnedMeshes: THREE.SkinnedMesh[] = []
  model.traverse((object) => {
    if (object instanceof THREE.SkinnedMesh) skinnedMeshes.push(object)
  })
  skinnedMeshes.forEach(replaceWithPosedMesh)
  // Meshes can share a geometry or a skeleton, so nothing is freed before all are replaced.
  for (const mesh of skinnedMeshes) {
    mesh.geometry.dispose()
    mesh.skeleton.dispose()
  }
}
