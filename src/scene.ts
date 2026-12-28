// Draws the journey with three.js. Everything is placed relative to the point the
// camera looks at and divided by the camera's distance from it, so one picture
// holds up from 200,000 km to 50 billion km.
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Quaternion,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type InterleavedBufferAttribute,
} from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import flybys from './data/flybys.json'
import {
  AU,
  BODIES,
  FOV,
  covers,
  flights,
  indexAt,
  length,
  minus,
  nameOf,
  plan,
  reading,
  stateAt,
  viewAt,
  type Craft,
  type Journey,
  type Readout,
  type Vec,
} from './journey'
import { loadModel, SPAN } from './model'

const RAD = Math.PI / 180
const OBLIQUITY = 23.4393 * RAD
const CRAFT: Craft[] = ['voyager1', 'voyager2']

/** Cloud colours from pole to pole: simplified, not a map. */
const CLOUDS: Record<string, string[]> = {
  mercury: ['#8f8780'],
  venus: ['#e3cfa0'],
  earth: ['#e8eef2', '#5f86b0', '#7d9d8e', '#5f86b0', '#e8eef2'],
  mars: ['#c07a52'],
  jupiter: [
    '#8d7a69', '#9a8672', '#c9b79c', '#b99b7a', '#e6d9c2', '#a8683f', '#b87a50', '#efe4cf', '#efe6d4', '#9c5c3a',
    '#b9835d', '#e2d2b6', '#c2a686', '#d3c1a4', '#a18c76', '#8a786a',
  ],
  saturn: ['#a9976a', '#c8b27c', '#d9c48f', '#e6d3a1', '#efdfb2', '#eedcab', '#dcc690', '#cbb581', '#b09c6c'],
  uranus: ['#bfe3e4', '#b2dbde', '#aad5da', '#a5d0d6'],
  neptune: ['#5676c4', '#6288d6', '#5b80d0', '#6a90dc', '#5474c2'],
}

function strip(width: number, height: number, paint: (g: CanvasGradient) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  const g = c.createLinearGradient(0, 0, width > height ? width : 0, width > height ? 0 : height)
  paint(g)
  c.fillStyle = g
  c.fillRect(0, 0, width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Turns "up" of a sphere to the planet's own north pole. */
function tilt([ra, dec]: [number, number]) {
  const x = Math.cos(dec * RAD) * Math.cos(ra * RAD)
  const y = Math.cos(dec * RAD) * Math.sin(ra * RAD)
  const z = Math.sin(dec * RAD)
  const north = new Vector3(
    x,
    y * Math.cos(OBLIQUITY) + z * Math.sin(OBLIQUITY),
    z * Math.cos(OBLIQUITY) - y * Math.sin(OBLIQUITY),
  )
  return new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), north)
}

/** Saturn's C, B and A rings with the Cassini Division, km from the centre. */
function rings(segments: number) {
  const [inner, outer] = [74500, 136775]
  const geometry = new RingGeometry(inner, outer, segments, 1)
  const at = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < at.count; i++) uv.setXY(i, (Math.hypot(at.getX(i), at.getY(i)) - inner) / (outer - inner), 0.5)
  const map = strip(1024, 1, (g) => {
    const stop = (km: number, alpha: number) =>
      g.addColorStop((km - inner) / (outer - inner), `rgba(222, 205, 165, ${alpha})`)
    stop(74500, 0.08)
    stop(91900, 0.2)
    stop(92000, 0.65)
    stop(104000, 0.9)
    stop(117500, 0.85)
    stop(117600, 0.04)
    stop(122100, 0.06)
    stop(122200, 0.6)
    stop(136775, 0.5)
  })
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ map, transparent: true, side: DoubleSide, depthWrite: false }))
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

/**
 * `light` is for phones: fewer pixels and rounder numbers, with the thinned data.
 * `changed` is called when there is something new to draw.
 */
export function createScene(
  stage: HTMLElement,
  frame: HTMLElement,
  saved: Journey,
  light: boolean,
  changed: () => void,
  lost: () => void,
) {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    logarithmicDepthBuffer: true,
    powerPreference: light ? 'low-power' : 'default',
  })
  const data = flights(saved)
  const planets = Object.keys(data.planets)
  renderer.domElement.addEventListener('webglcontextlost', lost)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  stage.prepend(renderer.domElement)
  const labels = document.createElement('div')
  labels.className = 'labels'
  labels.setAttribute('aria-hidden', 'true')
  renderer.domElement.after(labels)

  const css = getComputedStyle(document.documentElement)
  const colour = (name: string) => new Color(css.getPropertyValue(name).trim())
  const paint = { voyager1: colour('--gold'), voyager2: colour('--ember') }

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.01, 1e6)
  camera.up.set(0, 0, 1)
  const sunlight = new DirectionalLight('#fff6e6', 3.2)
  scene.add(sunlight, sunlight.target, new AmbientLight('#8c94b8', 0.12))

  const label = (text: string, cls: string) => {
    const el = document.createElement('span')
    el.className = cls
    el.textContent = text
    labels.append(el)
    return el
  }

  const now = Math.min(Date.now() / 1000, data.voyager1.states.at(-1)![0])
  const shots = plan(data, flybys, now)

  const sphere = light ? new SphereGeometry(1, 40, 28) : new SphereGeometry(1, 96, 64)
  const worlds = planets.map((name) => {
    const { radius, polar, pole } = BODIES[name]
    const map = strip(1, 256, (g) => {
      const c = CLOUDS[name]
      c.forEach((v, i) => g.addColorStop(c.length > 1 ? i / (c.length - 1) : 0, v))
    })
    const ball = new Mesh(sphere, new MeshLambertMaterial({ map }))
    ball.scale.set(radius, polar, radius)
    const group = new Group()
    group.quaternion.copy(tilt(pole))
    group.add(ball)
    if (name === 'saturn') group.add(rings(light ? 72 : 180))

    const { orbit } = data.planets[name]
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(orbit.length * 3), 3))
    const line = new Line(geometry, new LineBasicMaterial({ color: colour('--quiet'), transparent: true }))
    line.frustumCulled = false
    scene.add(group, line)
    return { name, radius, group, line, orbit, away: length(orbit[0] as Vec), label: label(nameOf(name), 'world') }
  })

  const fatLine = (points: number, name: Craft, width: number, opacity: number) => {
    const geometry = new LineGeometry()
    geometry.setPositions(new Float32Array(points * 3))
    const line = new Line2(geometry, new LineMaterial({ color: paint[name], linewidth: width, transparent: true, opacity }))
    line.frustumCulled = false
    scene.add(line)
    const buffer = (geometry.getAttribute('instanceStart') as InterleavedBufferAttribute).data
    return { line, geometry, buffer, array: buffer.array as Float32Array }
  }
  const crafts = CRAFT.map((name, i) => ({
    name,
    track: data[name],
    ahead: fatLine(data[name].states.length, name, 1, 0.28),
    flown: fatLine(data[name].states.length + 1, name, 2.25, 1),
    label: label(`Voyager ${i + 1}`, `craft ${i ? 'two' : 'one'}`),
  }))
  const sun = label('Sun', 'star')

  // The spacecraft, in a scene of their own that is drawn over the first: they are
  // far larger than life, and would otherwise cut into the planets they pass.
  const near = new Scene()
  const nearLight = new DirectionalLight('#fff6e6', 3.2)
  near.add(nearLight, nearLight.target, new HemisphereLight('#dfe4ff', '#6b6048', 0.9))
  const models = CRAFT.map(() => {
    const model = new Group()
    model.visible = false
    near.add(model)
    return model
  })
  let loaded = false
  let gone = false
  loadModel().then(
    (model) => {
      if (gone) return
      // The body of the spacecraft, not the middle of the dish, is what is on the path.
      model.position.y = 1.5
      models[0].add(model)
      models[1].add(model.clone())
      loaded = true
      changed()
    },
    // Without the model the dots stay.
    (error) => console.error(error),
  )

  let width = 1
  let height = 1
  let reach = 1
  let largest = 1
  function resize() {
    width = stage.clientWidth
    height = stage.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, light ? 1.5 : 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    // Centre the picture in the part of the stage the text leaves free.
    const box = frame.getBoundingClientRect()
    const home = stage.getBoundingClientRect()
    camera.setViewOffset(
      width,
      height,
      width / 2 - (box.left - home.left + box.width / 2),
      height / 2 - (box.top - home.top + box.height / 2),
      width,
      height,
    )
    reach = height / Math.min(box.width, box.height)
    largest = Math.min(Math.max(Math.min(box.width, box.height) * 0.3, 80), 200)
  }
  resize()

  const v = new Vector3()
  const toView = new Matrix4()
  const basis = new Matrix4()
  const NORTH = new Vector3(0, 0, 1)

  function draw(u: number): Readout {
    const view = viewAt(shots, u)
    const { t, focus } = view
    const scale = view.distance * reach
    const place = (r: ArrayLike<number>, at = 0): Vec => [
      (r[at] - focus[0]) / scale,
      (r[at + 1] - focus[1]) / scale,
      (r[at + 2] - focus[2]) / scale,
    ]

    const [az, el] = [view.az * RAD, view.el * RAD]
    camera.position.set(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el))
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    toView.copy(camera.matrixWorldInverse)
    sunlight.position.set(...place([0, 0, 0])).normalize()
    nearLight.position.copy(sunlight.position)

    /** Where a point is on the stage in pixels, and how many pixels one km is there. */
    const project = (r: Vec) => {
      const p = place(r)
      const depth = -v.set(...p).applyMatrix4(toView).z
      v.set(...p).project(camera)
      const x = ((v.x + 1) / 2) * width
      const y = ((1 - v.y) / 2) * height
      const shown = depth > 0 && x > -80 && x < width + 80 && y > -40 && y < height + 40
      return { x, y, shown, perKm: height / 2 / Math.tan((FOV / 2) * RAD) / (Math.max(depth, 1e-9) * scale) }
    }
    const put = (el: HTMLElement, x: number, y: number, opacity: number) => {
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      el.style.opacity = opacity.toFixed(2)
    }

    const star = project([0, 0, 0])
    put(sun, star.x, star.y, star.shown ? 1 : 0)

    let host = { name: '', r: [0, 0, 0] as Vec, gap: Infinity, radius: 0 }
    for (const w of worlds) {
      const { r } = stateAt(data.planets[w.name], t)
      w.group.position.set(...place(r))
      w.group.scale.setScalar(1 / scale)

      // Up close the line of the orbit is coarser than the planet itself, so it fades away.
      const faint = Math.min(Math.max((view.distance / w.away - 0.04) / 0.2, 0), 1)
      w.line.material.opacity = 0.42 * faint
      w.line.visible = faint > 0
      if (faint) {
        const at = w.line.geometry.getAttribute('position')
        w.orbit.forEach((p, i) => at.setXYZ(i, ...place(p)))
        at.needsUpdate = true
      }

      const p = project(r)
      const size = w.radius * p.perKm
      const clear = Math.min(Math.max((Math.hypot(p.x - star.x, p.y - star.y) - 40) / 30, 0), 1)
      w.label.style.setProperty('--below', `${(Math.max(size, 4) + 6).toFixed(1)}px`)
      w.label.classList.toggle('dot', size < 3)
      // The thinned data follows the inner planets only while they can be told apart.
      const known = covers(data.planets[w.name], t)
      w.group.visible = known && size > 0.5
      put(w.label, p.x, p.y, known && p.shown ? clear : 0)
      const gap = length(minus(r, focus))
      if (gap < host.gap) host = { name: w.name, r, gap, radius: w.radius }
    }

    // Smaller while the two are close together, so that they can be told apart.
    const [one, two] = crafts.map((c) => project(stateAt(c.track, t).r))
    const apart = Math.hypot(one.x - two.x, one.y - two.y)
    const span = Math.min(Math.max(apart * 0.7, 48), largest)

    const readings = crafts.map((c, i) => {
      const { states } = c.track
      const { r } = stateAt(c.track, t)
      const launched = t >= states[0][0]
      const last = indexAt(c.track, t)
      const here = place(r)

      // Each piece of a wide line holds its two ends: x y z, x y z.
      let before = place(states[0], 1)
      for (let i = 1; i < states.length; i++) {
        const p = place(states[i], 1)
        c.ahead.array.set(before, (i - 1) * 6)
        c.ahead.array.set(p, (i - 1) * 6 + 3)
        if (i <= last) {
          c.flown.array.set(before, (i - 1) * 6)
          c.flown.array.set(p, (i - 1) * 6 + 3)
        }
        before = p
      }
      c.flown.array.set(place(states[last], 1), last * 6)
      c.flown.array.set(here, last * 6 + 3)
      c.flown.geometry.instanceCount = last + 1
      c.ahead.buffer.needsUpdate = true
      c.flown.buffer.needsUpdate = true
      c.flown.line.visible = launched

      // Dim the marker while the planet is in front of it.
      const eye = camera.position
      const ball = new Vector3(...place(host.r))
      const way = new Vector3(...here).sub(eye)
      const along = Math.min(Math.max(ball.clone().sub(eye).dot(way) / way.lengthSq(), 0), 1)
      const hidden = along < 1 && ball.distanceTo(way.multiplyScalar(along).add(eye)) < host.radius / scale
      const p = project(r)
      put(c.label, p.x, p.y, launched && p.shown ? (hidden ? 0.3 : 1) : 0)

      const model = models[i]
      model.visible = loaded && launched && p.shown && !hidden
      c.label.classList.toggle('drawn', model.visible)
      if (model.visible) {
        model.position.set(...here)
        model.scale.setScalar(span / (SPAN * p.perKm * scale))
        // The antenna faces the Sun, which from far out is also toward Earth; the long boom leans north.
        const dish = new Vector3(...r).negate().normalize()
        const across = dish.clone().cross(NORTH).normalize()
        model.quaternion.setFromRotationMatrix(basis.makeBasis(across, dish, across.clone().cross(dish)))
        c.label.style.setProperty('--beside', `${(span * 0.13 + 8).toFixed(1)}px`)
      }

      if (!launched) return { km: 0, from: '' }
      const passed = flybys.find((f) => f.craft === c.name && f.planet === host.name)
      return reading(r, t, host.name === 'earth' ? undefined : host, passed)
    })

    renderer.render(scene, camera)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(near, camera)
    renderer.autoClear = true
    return { time: t, near: view.distance < 0.1 * AU, crafts: readings }
  }

  function dispose() {
    gone = true
    renderer.domElement.removeEventListener('webglcontextlost', lost)
    for (const each of [scene, near])
      each.traverse((o) => {
        const { geometry, material } = o as Mesh
        geometry?.dispose()
        for (const m of material ? [material].flat() : []) {
          ;(m as MeshBasicMaterial).map?.dispose()
          m.dispose()
        }
      })
    renderer.dispose()
    renderer.domElement.remove()
    labels.remove()
  }

  return { draw, resize, dispose }
}
