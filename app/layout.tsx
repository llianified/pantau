import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { GeistPixelSquare } from 'geist/font/pixel'
import { Geist_Mono } from 'next/font/google'
import { cookies } from 'next/headers'
import { ViewerProvider } from '@/components/viewer-context'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import './globals.css'

const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'Pantau — Ping + Nokosly',
  description: 'Hub pantau realtime untuk Ping dan Nokosly: margin, order, topup, dan analitik saldo user.',
  generator: 'v0.app',
  robots: { index: false, follow: false },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#000000',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  return (
    <html lang="id" className={`${geistMono.variable} ${GeistPixelSquare.variable} bg-background`}>
      <body className="scanlines font-mono lowercase antialiased">
        <ViewerProvider role={role}>{children}</ViewerProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
