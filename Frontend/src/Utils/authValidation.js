export const normalizePhone = (value) => {
  if (typeof value !== 'string') return ''

  const compact = value.trim().replace(/[\s()-]/g, '')
  const nationalNumber = compact.startsWith('+91')
    ? compact.slice(3)
    : compact.length === 12 && compact.startsWith('91')
      ? compact.slice(2)
      : compact

  return /^[6-9]\d{9}$/.test(nationalNumber) ? `+91${nationalNumber}` : ''
}

export const isStrongPassword = (value) =>
  value.length >= 8 &&
  value.length <= 72 &&
  new TextEncoder().encode(value).length <= 72 &&
  /[A-Za-z]/.test(value) &&
  /\d/.test(value)

export const passwordRequirements = (value) => [
  { label: 'At least 8 characters', met: value.length >= 8 },
  { label: 'At least one letter', met: /[A-Za-z]/.test(value) },
  { label: 'At least one number', met: /\d/.test(value) },
]
