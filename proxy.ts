import { NextResponse, type NextRequest } from 'next/server'
import { DEV_PREVIEW_API_PREFIX, DEV_PREVIEW_PATH, isDevPreviewEnabled } from '@/lib/dev-preview'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get(SESSION_COOKIE)?.value
  if (await verifySessionToken(token)) return NextResponse.next()

  if (isDevPreviewEnabled()) {
    if (
      pathname === DEV_PREVIEW_PATH ||
      pathname.startsWith(`${DEV_PREVIEW_PATH}/`) ||
      pathname.startsWith(DEV_PREVIEW_API_PREFIX)
    ) {
      return NextResponse.next()
    }
    if (pathname === '/') return NextResponse.redirect(new URL(DEV_PREVIEW_PATH, request.url))
    if (pathname === '/orders' || pathname === '/topups' || pathname === '/saldo' || pathname === '/gaji') {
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
