import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PUBLIC_PATHS        = ['/login', '/verify-email']
const ADMIN_PATHS         = ['/admin-dashboard', '/admin-templates']
const EDITOR_PATHS        = ['/workspace', '/editor', '/projects', '/transcription', '/translation', '/video', '/video-editor', '/dubbing', '/voice-clone', '/live-translate', '/shorts']
// Admin can also access these editor routes (to browse templates and use the editor)
const ADMIN_ALLOWED_PATHS = ['/workspace', '/editor']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const role = request.cookies.get('mpp_role')?.value

  // Public marketing landing page — reachable by everyone (logged-in users see
  // an "Open app" CTA in the nav rather than being redirected away).
  if (pathname === '/') {
    return NextResponse.next()
  }

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    if (role) {
      const dest = role === 'admin' ? '/admin-dashboard' : '/workspace'
      return NextResponse.redirect(new URL(dest, request.url))
    }
    return NextResponse.next()
  }

  if (!role) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (ADMIN_PATHS.some((p) => pathname.startsWith(p)) && role !== 'admin') {
    return NextResponse.redirect(new URL('/workspace', request.url))
  }

  if (
    EDITOR_PATHS.some((p) => pathname.startsWith(p)) &&
    role === 'admin' &&
    !ADMIN_ALLOWED_PATHS.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.redirect(new URL('/admin-dashboard', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|fonts|images|assets|SVG|screenshots|crafts|logo.png).*)'],
}
