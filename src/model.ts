// NASA's model of Voyager, made by scripts/fetch-craft.mjs. The dish opens toward
// +Y, the cameras are toward -Z, the power source and the long boom toward +Z.
import type { Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import url from './assets/voyager.glb?url'

/** From the camera platform to the tip of the boom, in the model's units. */
export const SPAN = 35

export async function loadModel(): Promise<Group> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  return scene
}
