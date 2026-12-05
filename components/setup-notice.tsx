import { TerminalBar } from '@/components/terminal-bar'

const databaseVars = [
  { key: 'PING_DATABASE_URL', example: 'postgresql://user:password@IP-VPS:5432/ping_move_20261023_053041' },
  { key: 'NOKOSLY_DATABASE_URL', example: 'postgresql://user:password@IP-VPS:5432/nokosly_prod' },
]

const pantauVar = { key: 'PANTAU_DATABASE_URL', example: 'postgresql://user:password@ep-xxx.neon.tech/neondb?sslmode=require' }

/** `withPantau` adds pantau's own Neon database, which only the kas page needs. */
export function SetupNotice({ missing, withPantau = false }: { missing: string[]; withPantau?: boolean }) {
  const vars = withPantau ? [...databaseVars, pantauVar] : databaseVars
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="flex w-full max-w-lg flex-col">
        <TerminalBar path="~/setup" />
        <div className="flex flex-col gap-5 border border-t-0 border-border p-5 sm:p-6">
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              <span aria-hidden="true">$ </span>./check-env
            </p>
            <h1 className="font-sans text-xl font-bold tracking-tight">Tinggal sambungkan database</h1>
            <p className="text-sm text-muted-foreground text-pretty">
              {`# isi URL koneksi Postgres untuk ${withPantau ? 'tiap' : 'kedua'} database di menu Vars, lalu muat ulang halaman ini.`}
            </p>
          </div>
          <ul className="flex flex-col gap-2">
            {vars.map((v) => {
              const isMissing = missing.includes(v.key)
              return (
                <li key={v.key} className="flex flex-col gap-1.5 border border-dashed border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-sm font-bold normal-case">{v.key}</code>
                    <span
                      className={
                        isMissing
                          ? 'bg-foreground px-1.5 text-[11px] font-bold text-background'
                          : 'border border-foreground px-1.5 text-[11px] font-bold'
                      }
                    >
                      {isMissing ? 'kosong' : 'ok'}
                    </span>
                  </div>
                  <code className="break-all text-xs normal-case text-muted-foreground">{v.example}</code>
                </li>
              )
            })}
          </ul>
          <p className="text-xs text-muted-foreground text-pretty">
            # pakai IP publik atau domain VPS, bukan localhost. gunakan user database read-only.
          </p>
          {withPantau && (
            <p className="text-xs text-muted-foreground text-pretty">
              # PANTAU_DATABASE_URL adalah neon terpisah milik pantau, butuh hak tulis untuk riwayat cek kas.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
