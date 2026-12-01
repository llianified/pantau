import type { Role } from '@/lib/session'

export const DEV_PREVIEW_PATH = '/dev'
export const DEV_PREVIEW_API_PREFIX = '/api/dev/'

export function isDevPreviewEnabled() {
  return process.env.NODE_ENV === 'development'
}

/** `?as=partner` previews a page the way a partner sees it; anything else previews the owner's view. */
export function previewRole(as: string | string[] | null | undefined): Role {
  return (Array.isArray(as) ? as[0] : as) === 'partner' ? 'partner' : 'owner'
}

/** The dev API endpoint for a page, carrying the previewed role along. */
export function previewEndpoint(name: string, role: Role) {
  return `${DEV_PREVIEW_API_PREFIX}${name}${role === 'partner' ? '?as=partner' : ''}`
}
