// Convert a hex color to rgba so we can use transparent theme colors
export function hexToRgba(hex, alpha = 1) {
  const clean = hex.replace('#', '')

  const value = clean.length === 3
    ? clean.split('').map(char => char + char).join('')
    : clean

  const num = Number.parseInt(value, 16)

  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255

  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}