export const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
export const km = (n: number) => whole.format(Math.floor(n))

export const hms = (seconds: number) => {
  const s = Math.floor(seconds)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)} h ${pad(Math.floor(s / 60) % 60)} min ${pad(s % 60)} s`
}
