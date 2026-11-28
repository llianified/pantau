export function maskEmail(email: string | null | undefined) {
  if (!email) return null
  const [local, domain] = email.split('@')
  if (!domain) return `${local.slice(0, 1)}***`
  const visible = local.length <= 2 ? local.slice(0, 1) : `${local.slice(0, 2)}`
  return `${visible}***@${domain}`
}

export function maskPhone(phone: string | null | undefined) {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 7) return '•••'
  return `+${digits.slice(0, 4)}•••${digits.slice(-4)}`
}
