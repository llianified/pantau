export const DEV_PREVIEW_PATH = '/dev'
export const DEV_PREVIEW_API_PREFIX = '/api/dev/'

export function isDevPreviewEnabled() {
  return process.env.NODE_ENV === 'development'
}
