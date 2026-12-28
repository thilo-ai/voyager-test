/** Screens that get the lighter drawing. */
export const PHONE = '(max-width: 860px), (max-height: 500px) and (pointer: coarse)'

export const calm = matchMedia('(prefers-reduced-motion: reduce)')

export const hasWebGL = () => {
  const gl = document.createElement('canvas').getContext('webgl2')
  // Browsers allow only a few of these at a time, so give it straight back.
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}
