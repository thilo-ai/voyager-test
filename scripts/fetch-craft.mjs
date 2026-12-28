// Downloads NASA's 3D model of Voyager, "Voyager Probe (B)" by Michael D. Carbajal,
// and saves src/assets/voyager.glb: the same shapes and textures, with the parts
// the page explains split off and named, and packed smaller.
//
//   node scripts/fetch-craft.mjs
import { ALL_EXTENSIONS, KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { NodeIO } from '@gltf-transform/core'
import { meshopt, prune, unpartition } from '@gltf-transform/functions'
import draco from 'draco3dgltf'
import { MeshoptEncoder } from 'meshoptimizer'
import { writeFile } from 'node:fs/promises'

const SOURCE =
  'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Voyager%20Probe%20(B)/Voyager%20Probe%20(B).glb'

// NASA's file is three meshes, one per material, with nothing named. These boxes, in
// the model's own units (the dish is 7.86 across, for 3.7 m), say which loose piece is what.
const within = ([lo, hi], piece) => piece.lo.every((n, i) => n >= lo[i]) && piece.hi.every((n, i) => n <= hi[i])
const BOXES = {
  antenna: [[[-1, 1.4, -1], [1, 2.3, 1]]],
  // The housing and the barrels of the two cameras; the rest of the platform is other instruments.
  cameras: [[[-0.8, -2.75, -7.4], [0.72, -1.36, -6.3]]],
  power: [[[-1, -4, 5.5], [1, -2, 9.4]]],
  magnetometer: [
    [[-0.6, -2.4, 2.2], [0.6, 16, 26.3]],
    [[-0.4, -2.4, 2.2], [0.4, -0.8, 3.9]],
  ],
  record: [[[1.93, -3, -0.35], [1.97, -2.3, 0.35]]],
}
function partOf(material, piece) {
  if (material !== 'tex_01') return 'antenna'
  // The boom's own pieces reach high up; what else is in its box belongs to the frame around it.
  const names = Object.keys(BOXES).filter((name) => BOXES[name].some((box) => within(box, piece)))
  return names.find((name) => name !== 'magnetometer' || piece.hi[1] > -1) ?? 'body'
}

/** Groups triangles that touch each other. */
function pieces(position, indices) {
  const parent = Array.from({ length: position.length / 3 }, (_, i) => i)
  const root = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]]
    return a
  }
  const seen = new Map()
  for (let i = 0; i < parent.length; i++) {
    const key = [0, 1, 2].map((k) => Math.round(position[i * 3 + k] * 500)).join()
    if (seen.has(key)) parent[root(i)] = root(seen.get(key))
    else seen.set(key, i)
  }
  for (let i = 0; i < indices.length; i += 3) {
    parent[root(indices[i])] = root(indices[i + 1])
    parent[root(indices[i + 1])] = root(indices[i + 2])
  }
  const found = new Map()
  for (let i = 0; i < indices.length; i++) {
    const id = root(indices[i])
    if (!found.has(id)) found.set(id, { indices: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] })
    const piece = found.get(id)
    piece.indices.push(indices[i])
    for (let k = 0; k < 3; k++) {
      const n = position[indices[i] * 3 + k]
      piece.lo[k] = Math.min(piece.lo[k], n)
      piece.hi[k] = Math.max(piece.hi[k], n)
    }
  }
  return [...found.values()]
}

const response = await fetch(SOURCE)
if (!response.ok) throw new Error(`${response.status} for ${SOURCE}`)
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder })
const doc = await io.readBinary(new Uint8Array(await response.arrayBuffer()))
doc.createExtension(KHRDracoMeshCompression).dispose()
const root = doc.getRoot()
const scene = root.getDefaultScene() ?? root.listScenes()[0]

const meshes = {}
for (const node of root.listNodes()) {
  // "_root" is only Blender's starting cube.
  if (node.getName() !== '_root') {
    const [source] = node.getMesh().listPrimitives()
    const material = source.getMaterial()
    const groups = {}
    for (const piece of pieces(source.getAttribute('POSITION').getArray(), source.getIndices().getArray()))
      (groups[partOf(material.getName(), piece)] ??= []).push(...piece.indices)
    for (const [name, indices] of Object.entries(groups)) {
      // Keep only the corners this part uses.
      const used = [...new Set(indices)]
      const place = new Map(used.map((v, i) => [v, i]))
      const primitive = doc.createPrimitive().setMaterial(material)
      primitive.setIndices(
        doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(indices.map((v) => place.get(v)))),
      )
      for (const semantic of source.listSemantics()) {
        const from = source.getAttribute(semantic)
        const size = from.getElementSize()
        const array = new Float32Array(used.length * size)
        used.forEach((v, i) => array.set(from.getElement(v, []), i * size))
        primitive.setAttribute(semantic, doc.createAccessor().setType(from.getType()).setArray(array))
      }
      meshes[name] ??= doc.createMesh(name)
      meshes[name].addPrimitive(primitive)
    }
  }
}
for (const node of root.listNodes()) node.dispose()
for (const [name, mesh] of Object.entries(meshes)) scene.addChild(doc.createNode(name).setMesh(mesh))
root.getAsset().copyright = 'NASA/Michael D. Carbajal'

await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }), unpartition())
const glb = await io.writeBinary(doc)
await writeFile(new URL('../src/assets/voyager.glb', import.meta.url), glb)
for (const [name, mesh] of Object.entries(meshes))
  console.log(name, mesh.listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0), 'triangles')
console.log(`${Math.round(glb.length / 1024)} KB`)
