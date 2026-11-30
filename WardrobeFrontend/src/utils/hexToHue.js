// convert the current hex color to a slider hue value
export function hexToHue(hex) {
  const n = parseInt(hex.replace('#', ''), 16)
  if (!Number.isFinite(n)) return 260
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min
  if (delta === 0) return 260
  let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return Math.round((hue * 60 + 360) % 360)
}