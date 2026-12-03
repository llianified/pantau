import postgres from 'postgres'

type Sql = postgres.Sql

const globalForDb = globalThis as unknown as { pingSql?: Sql; nokoslySql?: Sql; pantauSql?: Sql }

function createClient(url: string): Sql {
  const isLocal = /localhost|127\.0\.0\.1/.test(url)
  const hasSslMode = /[?&]sslmode=/.test(url)
  return postgres(url, {
    max: 2,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
    ...(hasSslMode || isLocal ? {} : { ssl: 'require' as const }),
  })
}

export function pingDb(): Sql {
  const url = process.env.PING_DATABASE_URL
  if (!url) throw new Error('PING_DATABASE_URL belum diisi')
  globalForDb.pingSql ??= createClient(url)
  return globalForDb.pingSql
}

export function nokoslyDb(): Sql {
  const url = process.env.NOKOSLY_DATABASE_URL
  if (!url) throw new Error('NOKOSLY_DATABASE_URL belum diisi')
  globalForDb.nokoslySql ??= createClient(url)
  return globalForDb.nokoslySql
}

/** pantau's own Neon database, the only one it writes to (cash checks); ping and nokosly stay read-only. */
export function pantauDb(): Sql {
  const url = process.env.PANTAU_DATABASE_URL
  if (!url) throw new Error('PANTAU_DATABASE_URL belum diisi')
  globalForDb.pantauSql ??= createClient(url)
  return globalForDb.pantauSql
}
