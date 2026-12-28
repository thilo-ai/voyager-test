// The spacecraft on its own page: turn it, zoom in, and fly to one of its parts.
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Spherical,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { loadModel } from './model'

export const PARTS = ['antenna', 'cameras', 'power', 'magnetometer', 'record'] as const
export type Part = (typeof PARTS)[number]

const FOV = 32
/** Where the camera stands, seen from what it looks at, and how much room it leaves around that. */
const VIEWS: Record<Part | 'whole', { from: [number, number, number]; room: number }> = {
  whole: { from: [0.8, 0.36, -0.55], room: 1.12 },
  antenna: { from: [0.62, 0.62, -0.42], room: 1.25 },
  cameras: { from: [0.96, 0.16, -0.24], room: 1.9 },
  power: { from: [0.86, 0.2, 0.42], room: 1.5 },
  magnetometer: { from: [0.98, 0.1, -0.16], room: 1.15 },
  record: { from: [0.97, 0.12, -0.2], room: 2.6 },
}
/** Where each part is marked. */
const ANCHORS: Record<Part, Vector3> = {
  antenna: new Vector3(0, 1.8, 0),
  cameras: new Vector3(0.72, -2.3, -6.6),
  power: new Vector3(0, -2.8, 7.3),
  magnetometer: new Vector3(0, 8.6, 16.6),
  record: new Vector3(1.97, -2.65, 0),
}
/** How far, in pixels, a press may move and still be a click. */
const CLICK = 6
const BUS = new Vector3(0, -1.5, 0)
const BOOM = [new Vector3(0, -1.6, 3), new Vector3(0, 15.6, 26)]

interface Options {
  stage: HTMLElement
  /** The buttons on the model, which the viewer keeps in place. */
  marks: Record<Part, HTMLElement>
  light: boolean
  /** No flights: jump to the new view. */
  still: () => boolean
  picked: (part: Part) => void
  lost: () => void
}

export async function createViewer({ stage, marks, light, still, picked, lost }: Options) {
  const model = await loadModel()
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'Voyager in 3D. Arrow keys turn it, plus and minus zoom.')
  stage.prepend(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 400)
  // The key light goes round with the camera, so no side is ever left dark.
  const key = new DirectionalLight('#fff6e6', 3)
  key.position.set(-0.6, 0.9, 0.7)
  camera.add(key, key.target)
  key.target.position.set(0, 0, -1)
  scene.add(camera, new HemisphereLight('#dfe4ff', '#6b6048', 1.3), model)
  model.updateMatrixWorld(true)

  const gold = new Color(getComputedStyle(document.documentElement).getPropertyValue('--gold').trim())
  const meshes: Record<string, Mesh[]> = {}
  const points: Record<string, Vector3[]> = {}
  for (const name of [...PARTS, 'body']) {
    meshes[name] = []
    points[name] = []
    model.getObjectByName(name)!.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.material = (o.material as MeshStandardMaterial).clone()
      o.material.emissive.copy(gold)
      o.material.emissiveIntensity = 0
      o.userData.part = name
      meshes[name].push(o)
      const at = o.geometry.getAttribute('position')
      for (let i = 0; i < at.count; i += 3) points[name].push(new Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld))
    })
  }
  const everything = Object.values(points).flat()

  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = !still()
  controls.zoomToCursor = true
  controls.minDistance = 1.5
  controls.maxDistance = 110
  controls.maxTargetRadius = 30

  let width = 1
  let height = 1
  let shown: Part | 'whole' | undefined = 'whole'
  let request = 0
  let flight: ((now: number) => boolean) | undefined

  const ask = () => {
    if (!request) request = requestAnimationFrame(frame)
  }

  /** The nearest camera position that sees all of a part from its chosen side. */
  function fit(name: Part | 'whole') {
    const { from, room } = VIEWS[name]
    const back = new Vector3(...from).normalize()
    const right = new Vector3(0, 1, 0).cross(back).normalize()
    const up = back.clone().cross(right)
    const ty = Math.tan((FOV / 2) * MathUtils.DEG2RAD) / room
    const tx = ty * (width / height)
    const most = [-Infinity, -Infinity, -Infinity, -Infinity]
    for (const p of name === 'whole' ? everything : points[name]) {
      const [x, y, z] = [p.dot(right), p.dot(up), p.dot(back)]
      ;[x + z * tx, -x + z * tx, y + z * ty, -y + z * ty].forEach((n, i) => (most[i] = Math.max(most[i], n)))
    }
    const reach = Math.max((most[0] + most[1]) / 2 / tx, (most[2] + most[3]) / 2 / ty)
    const across = right.multiplyScalar((most[0] - most[1]) / 2).addScaledVector(up, (most[2] - most[3]) / 2)
    // Turn around the part itself: put the target at its depth, not at the model's middle.
    const middle = name === 'whole' ? BUS : ANCHORS[name]
    const target = across.addScaledVector(back, middle.dot(back))
    return { target, distance: reach - middle.dot(back), direction: back }
  }

  function fly(target: Vector3, distance: number, direction: Vector3, arrived?: () => void) {
    const place = (t: Vector3, d: number, s: Spherical) => {
      controls.target.copy(t)
      camera.position.setFromSpherical(s).multiplyScalar(d).add(t)
    }
    const end = new Spherical().setFromVector3(direction)
    end.radius = 1
    if (still()) {
      flight = undefined
      place(target, distance, end)
      ask()
      return arrived?.()
    }
    const away = camera.position.clone().sub(controls.target)
    const start = new Spherical().setFromVector3(away)
    const [from, near] = [controls.target.clone(), start.radius]
    const turn = MathUtils.euclideanModulo(end.theta - start.theta + Math.PI, 2 * Math.PI) - Math.PI
    let began = 0
    flight = (now) => {
      began ||= now
      const w = Math.min((now - began) / 1100, 1)
      const e = w * w * (3 - 2 * w)
      place(
        from.clone().lerp(target, e),
        near * (distance / near) ** e,
        new Spherical(1, MathUtils.lerp(start.phi, end.phi, e), start.theta + turn * e),
      )
      if (w === 1) arrived?.()
      return w < 1
    }
    ask()
  }

  const ray = new Raycaster()
  const v = new Vector3()
  const solid = [...meshes.body, ...meshes.antenna, ...meshes.cameras, ...meshes.power]
  const widths = {} as Record<Part, number>
  const left = {} as Record<Part, boolean>

  function placeMarks() {
    const taken: [number, number, number, number][] = []
    const free = (a: [number, number, number, number]) =>
      taken.every((b) => a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3])
    const spots = PARTS.map((name) => {
      const p = v.copy(ANCHORS[name]).project(camera)
      return { name, x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height, on: p.z < 1 }
    })
    for (const { x, y, on } of spots) if (on) taken.push([x - 10, y - 10, x + 10, y + 10])
    for (const { name, x, y, on } of spots) {
      const mark = marks[name]
      const inside = on && x > 0 && x < width && y > 0 && y < height
      mark.style.visibility = inside ? 'visible' : 'hidden'
      if (!inside) continue
      // The name goes on the side it was on, else on the other, else only the dot stays.
      const box = (l: boolean): [number, number, number, number] =>
        l ? [x - 16 - widths[name], y - 12, x - 11, y + 12] : [x + 11, y - 12, x + 16 + widths[name], y + 12]
      const fits = (l: boolean) => box(l)[0] > 4 && box(l)[2] < width - 4 && free(box(l))
      const side = [!!left[name], !left[name]].find(fits)
      if (side !== undefined) {
        left[name] = side
        taken.push(box(side))
      }
      mark.classList.toggle('bare', side === undefined)
      mark.classList.toggle('left', !!left[name])
      mark.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`

      const way = v.copy(ANCHORS[name]).sub(camera.position)
      const far = way.length()
      ray.set(camera.position, way.normalize())
      ray.far = far - 0.1
      const behind = ray.intersectObjects(solid.filter((m) => m.userData.part !== name), false).length > 0
      mark.classList.toggle('behind', behind)
    }
  }

  function frame(now: number) {
    request = 0
    if (flight && !flight(now)) flight = undefined
    const more = controls.update()
    camera.updateMatrixWorld()
    placeMarks()
    renderer.render(scene, camera)
    if (flight || more) ask()
  }

  /** Fly to a part; `arrived` is not called when something else interrupts the flight. */
  function show(name?: Part, arrived?: () => void) {
    shown = name ?? 'whole'
    for (const part of PARTS)
      for (const mesh of meshes[part]) (mesh.material as MeshStandardMaterial).emissiveIntensity = part === name ? 0.13 : 0
    const { target, distance, direction } = fit(shown)
    fly(target, distance, direction, arrived)
  }

  function zoom(factor: number) {
    const away = camera.position.clone().sub(controls.target)
    const distance = MathUtils.clamp(away.length() * factor, controls.minDistance, controls.maxDistance)
    // From the first view, close in on the spacecraft and not on the empty space beside the boom.
    const target = controls.target.clone()
    if (shown === 'whole' && factor < 1) target.lerp(BUS, 0.5)
    fly(target, distance, away.normalize())
  }

  function turn(right: number, up: number) {
    const away = camera.position.clone().sub(controls.target)
    const s = new Spherical().setFromVector3(away)
    s.theta += right
    s.phi -= up
    s.makeSafe()
    fly(controls.target.clone(), s.radius, new Vector3().setFromSpherical(s).normalize())
  }

  function resize() {
    width = Math.max(stage.clientWidth, 1)
    height = Math.max(stage.clientHeight, 1)
    renderer.setPixelRatio(Math.min(devicePixelRatio, light ? 1.5 : 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    for (const name of PARTS) widths[name] = (marks[name].lastElementChild as HTMLElement).offsetWidth
    if (shown) {
      flight = undefined
      const { target, distance, direction } = fit(shown)
      controls.target.copy(target)
      camera.position.copy(direction).multiplyScalar(distance).add(target)
    }
    ask()
  }

  const partAt = (x: number, y: number) => {
    const at = new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2)
    ray.setFromCamera(at, camera)
    ray.far = Infinity
    const hit = ray.intersectObjects(Object.values(meshes).flat() as Object3D[], false)[0]
    if (hit) return hit.object.userData.part as string
    // The boom is mostly gaps, so near it is enough.
    const [a, b] = BOOM.map((p) => {
      v.copy(p).project(camera)
      return new Vector2(((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height)
    })
    const p = new Vector2(x, y).sub(a)
    const along = b.sub(a)
    const k = MathUtils.clamp(p.dot(along) / along.lengthSq(), 0, 1)
    return p.sub(along.multiplyScalar(k)).length() < 14 ? 'magnetometer' : undefined
  }

  const off = new AbortController()
  const { signal } = off
  const moved = (e: MouseEvent, [x, y]: number[]) => Math.hypot(e.clientX - x, e.clientY - y) > CLICK
  let pressed = [0, 0]
  canvas.addEventListener('pointerdown', (e) => (pressed = [e.clientX, e.clientY]), { signal })
  canvas.addEventListener(
    'click',
    (e) => {
      if (moved(e, pressed)) return
      const part = PARTS.find((name) => name === partAt(e.offsetX, e.offsetY))
      if (part) picked(part)
    },
    { signal },
  )
  canvas.addEventListener(
    'keydown',
    (e) => {
      const step = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, 0.3], ArrowDown: [0, -0.3] }[e.key]
      if (step) turn(step[0], step[1])
      else if (e.key === '+' || e.key === '=') zoom(0.7)
      else if (e.key === '-') zoom(1 / 0.7)
      else return
      shown = undefined
      e.preventDefault()
    },
    { signal },
  )
  canvas.addEventListener('webglcontextlost', lost, { signal })
  // Over a name, a drag turns the model and a mouse wheel zooms, like anywhere else.
  for (const mark of Object.values(marks)) {
    const presses = new Map<number, PointerEvent>()
    let dragged = false
    const release = (e: PointerEvent) => presses.delete(e.pointerId)
    mark.addEventListener(
      'pointerdown',
      (e) => {
        dragged = false
        presses.set(e.pointerId, e)
        // Follow a quick drag off the name too.
        mark.setPointerCapture(e.pointerId)
      },
      { signal },
    )
    mark.addEventListener(
      'pointermove',
      (e) => {
        const press = presses.get(e.pointerId)
        if (!press || !moved(e, [press.clientX, press.clientY])) return
        release(e)
        dragged = true
        // The controls take it from where it began.
        canvas.dispatchEvent(new PointerEvent('pointerdown', press))
        canvas.setPointerCapture(e.pointerId)
      },
      { signal },
    )
    mark.addEventListener('pointerup', release, { signal })
    mark.addEventListener('pointercancel', release, { signal })
    // The end of a drag is not a click; one from the keyboard has no detail.
    mark.addEventListener('click', (e) => dragged && e.detail && e.stopPropagation(), { signal })
    mark.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        canvas.dispatchEvent(new WheelEvent('wheel', e))
      },
      { signal, passive: false },
    )
  }
  controls.addEventListener('start', () => {
    flight = undefined
    shown = undefined
  })
  controls.addEventListener('change', ask)
  const size = new ResizeObserver(resize)
  size.observe(stage)
  resize()

  return {
    show,
    zoom(factor: number) {
      zoom(factor)
      shown = undefined
    },
    dispose() {
      off.abort()
      cancelAnimationFrame(request)
      size.disconnect()
      controls.dispose()
      for (const mesh of Object.values(meshes).flat()) {
        mesh.geometry.dispose()
        const material = mesh.material as MeshStandardMaterial
        material.map?.dispose()
        material.dispose()
      }
      renderer.dispose()
      canvas.remove()
    },
  }
}
