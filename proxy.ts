import { NextResponse, type NextRequest } from 'next/server'
import { DEV_PREVIEW_API_PREFIX, DEV_PREVIEW_PATH, isDevPreviewEnabled } from '@/lib/dev-preview'
import { isPartnerPath, PARTNER_HOME } from '@/lib/partner-access'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const role = await readSessionRole(request.cookies.get(SESSION_COOKIE)?.value)
  if (role === 'owner') return NextResponse.next()
  if (role === 'partner') {
    if (isPartnerPath(pathname)) return NextResponse.next()
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    return NextResponse.redirect(new URL(PARTNER_HOME, request.url))
  }

  if (isDevPreviewEnabled()) {
    if (
      pathname === DEV_PREVIEW_PATH ||
      pathname.startsWith(`${DEV_PREVIEW_PATH}/`) ||
      pathname.startsWith(DEV_PREVIEW_API_PREFIX)
    ) {
      return NextResponse.next()
    }
    if (pathname === '/') return NextResponse.redirect(new URL(DEV_PREVIEW_PATH, request.url))
    if (pathname === '/orders' || pathname === '/topups' || pathname === '/saldo' || pathname === '/posisi' || pathname === '/kas' || pathname === '/atur' || pathname === PARTNER_HOME) {
      return NextResponse.redirect(new URL(`${DEV_PREVIEW_PATH}${pathname}`, request.url))
    }
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return NextResponse.redirect(new URL('/login', request.url))
}

export const config = {
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico|icon|apple-icon).*)'],
}
