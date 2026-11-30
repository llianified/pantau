// Every query is a read-only aggregate; no user rows leave the database.

export async function loadPing(sql) {
  const [[wallets], providers, dailyMargin, dailyBonus] = await Promise.all([
    sql`
      select coalesce(sum(balance), 0)::float8 as total, count(*) filter (where balance > 0)::int as users from wallets`,
    sql`
      select distinct on (provider) provider, balance_usd::float8 as usd, observed_at
      from provider_balance_observations
      where outcome = 'SUCCESS' and balance_usd is not null and observed_at is not null
      order by provider, observed_at desc`,
    sql`
      select to_char((completed_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(price_idr - provider_cost_usd * fx_rate), 0)::float8 as value,
        count(*)::int as orders
      from orders where status = 'COMPLETED' and completed_at >= now() - interval '15 days'
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from wallet_ledger where type in ('ADJUSTMENT', 'REFUND') and created_at >= now() - interval '15 days'
      group by 1`,
  ])
  return {
    wallets,
    providers: [...providers],
    dailyMargin: [...dailyMargin],
    dailyBonus: [...dailyBonus],
  }
}

// Totals since the payoff baseline, plus per-day values after it for yesterday and today only.
export async function loadPingPayoff(sql, baseline) {
  const [[margin], [bonus], dailyMargin, dailyBonus] = await Promise.all([
    sql`
      select coalesce(sum(price_idr - provider_cost_usd * fx_rate), 0)::float8 as margin, count(*)::int as orders
      from orders where status = 'COMPLETED' and completed_at >= ${baseline}`,
    sql`
      select coalesce(sum(amount), 0)::float8 as bonus
      from wallet_ledger where type in ('ADJUSTMENT', 'REFUND') and created_at >= ${baseline}`,
    sql`
      select to_char((completed_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(price_idr - provider_cost_usd * fx_rate), 0)::float8 as value
      from orders
      where status = 'COMPLETED' and completed_at >= greatest(${baseline}::timestamptz, now() - interval '2 days')
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from wallet_ledger
      where type in ('ADJUSTMENT', 'REFUND') and created_at >= greatest(${baseline}::timestamptz, now() - interval '2 days')
      group by 1`,
  ])
  return { margin, bonus, dailyMargin: [...dailyMargin], dailyBonus: [...dailyBonus] }
}

export async function loadNokoslyPayoff(sql, baseline) {
  const [[margin], [bonus], dailyMargin, dailyBonus] = await Promise.all([
    sql`
      select coalesce(sum(price - coalesce(cost, 0)), 0)::float8 as margin, count(*)::int as orders
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${baseline}`,
    sql`
      select coalesce(sum(amount), 0)::float8 as bonus from adjustments where created_at >= ${baseline}`,
    sql`
      select to_char((coalesce(closed_at, received_at, created_at) at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(price - coalesce(cost, 0)), 0)::float8 as value
      from orders
      where status = 'done'
        and coalesce(closed_at, received_at, created_at) >= greatest(${baseline}::timestamptz, now() - interval '2 days')
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from adjustments where created_at >= greatest(${baseline}::timestamptz, now() - interval '2 days')
      group by 1`,
  ])
  return { margin, bonus, dailyMargin: [...dailyMargin], dailyBonus: [...dailyBonus] }
}

// Weekly (Monday, WIB) Ping order margin per provider since `from`, the same per-order margin as the dashboard.
// Profit sharing only uses it to tell how much of Ping's reported net profit came through the deposit accounts.
export async function loadPingWeeklyMarginByProvider(sql, from) {
  const rows = await sql`
    select to_char(date_trunc('week', completed_at at time zone 'Asia/Jakarta'), 'YYYY-MM-DD') as week, provider,
      coalesce(sum(price_idr - provider_cost_usd * fx_rate), 0)::float8 as value
    from orders where status = 'COMPLETED' and completed_at >= ${from}
    group by 1, 2`
  return [...rows]
}

  // Every completed Ping order since `from`, oldest first, so the shared deposits can be spent down order by order.
  export async function loadPingOrderCosts(sql, from) {
  const rows = await sql`
  select completed_at as at, provider, provider_cost_usd::float8 as cost_usd,
  (provider_cost_usd * fx_rate)::float8 as cost_idr,
  (price_idr - provider_cost_usd * fx_rate)::float8 as margin
  from orders where status = 'COMPLETED' and completed_at >= ${from}
  order by completed_at`
  return [...rows]
  }
  
  // Same for Nokosly, with the margin rules of loadNokoslyWeeklyProfit; cost is in rupiah.
  export async function loadNokoslyOrderCosts(sql, from) {
  const rows = await sql`
  select coalesce(closed_at, received_at, created_at) as at, provider_id as provider, coalesce(cost, 0)::float8 as cost_idr,
  (case when refund is null then price - coalesce(cost, 0) else -coalesce(cost, 0) end)::float8 as margin
  from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${from}
  order by 1`
  return [...rows]
  }
  
  // Weekly (Monday, WIB) Nokosly profit since `from`, margins per provider, following Ping's rules for the combined profit sharing:
// - a `done` order refunded by hand gave the full price back but still used the provider, so it counts as -cost;
// - mission/bonus credits are promotions and get subtracted (read from ledger_entries; `rewards` is not granted);
// - manual balance adjustments are left out, like Ping's admin_adjustment, because they can be compensation.
export async function loadNokoslyWeeklyProfit(sql, from) {
  const [margins, promotions] = await Promise.all([
    sql`
      select to_char(date_trunc('week', coalesce(closed_at, received_at, created_at) at time zone 'Asia/Jakarta'), 'YYYY-MM-DD') as week,
        provider_id as provider,
        coalesce(sum(case when refund is null then price - coalesce(cost, 0) else -coalesce(cost, 0) end), 0)::float8 as value
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${from}
      group by 1, 2`,
    sql`
      select to_char(date_trunc('week', created_at at time zone 'Asia/Jakarta'), 'YYYY-MM-DD') as week,
        coalesce(sum(amount), 0)::float8 as value
      from ledger_entries where kind in ('bonus', 'mission') and created_at >= ${from}
      group by 1`,
  ])
  return { margins: [...margins], promotions: [...promotions] }
}

export async function loadNokosly(sql) {
  const [[wallets], providers, fx, dailyMargin, dailyBonus] = await Promise.all([
    sql`
      select coalesce(sum(balance), 0)::float8 as total, count(*) filter (where balance > 0)::int as users from wallets`,
    sql`
      select id, name, balance_raw::float8 as usd, checked_at from providers where balance_raw is not null`,
    sql`select idr_per_unit::float8 as rate from fx_rates where currency = 'USD' limit 1`,
    sql`
      select to_char((coalesce(closed_at, received_at, created_at) at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(price - coalesce(cost, 0)), 0)::float8 as value,
        count(*)::int as orders
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= now() - interval '15 days'
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from adjustments where created_at >= now() - interval '15 days'
      group by 1`,
  ])
  return {
    wallets,
    providers: [...providers],
    fxRate: fx[0]?.rate ?? null,
    dailyMargin: [...dailyMargin],
    dailyBonus: [...dailyBonus],
  }
}
