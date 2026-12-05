import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginForm } from '@/components/login-form'
import { TerminalBar } from '@/components/terminal-bar'
import { DEV_PREVIEW_PATH, isDevPreviewEnabled } from '@/lib/dev-preview'

export const metadata: Metadata = {
  title: 'Masuk — Pantau Hub',
  robots: { index: false, follow: false },
}

export default function LoginPage() {
  const configured = Boolean(process.env.DASHBOARD_PASSWORD)

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col">
        <TerminalBar path="~/login" />
        <div className="flex flex-col gap-6 border border-t-0 border-border p-5 sm:p-6">
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              <span aria-hidden="true">$ </span>ssh pantau@hub
            </p>
            <h1 className="font-sans text-xl font-bold tracking-tight text-balance">
              Pantau Hub
              <span aria-hidden="true" className="terminal-cursor ml-2" />
            </h1>
            <p className="text-sm text-muted-foreground"># ping + nokosly. masukkan password untuk lanjut.</p>
          </div>
          {configured ? (
            <LoginForm />
          ) : (
            <p className="flex gap-3 border border-foreground p-3 text-sm">
              <span className="h-fit shrink-0 bg-foreground px-1.5 text-xs font-bold text-background">ERR</span>
              <span className="text-pretty">
                <code className="font-bold normal-case">DASHBOARD_PASSWORD</code> belum diisi. Tambahkan di menu Vars, lalu muat
                ulang halaman ini.
              </span>
            </p>
          )}
          {isDevPreviewEnabled() && (
            <p className="border-t border-border pt-4 text-xs text-muted-foreground">
              # mode development:{' '}
              <Link
                href={DEV_PREVIEW_PATH}
                className="text-foreground underline underline-offset-4 hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none"
              >
                buka dev preview
              </Link>{' '}
              pakai data contoh.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
