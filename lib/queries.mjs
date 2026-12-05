// Every query is a read-only aggregate; no user rows leave the database.

// A completed Ping order without a recorded provider cost or rate has an unknown margin, so every margin figure leaves it out.
const pingCosted = (sql) => sql`status = 'COMPLETED' and provider_cost_usd is not null and fx_rate is not null`

// What a paid Ping top-up leaves the business: the unique code the user paid on top of the credited amount, minus the
// gateway's fee. Ping does not store cashi's fee yet, so it is estimated at `feeRate` of what was paid and counted as such.
export function pingTopupKept(sql, feeRate) {
  return sql`(total_amount - requested_amount - coalesce(provider_fee_amount,
    case when provider = 'cashi' then round(total_amount * ${feeRate}::numeric) else 0 end))`
}

const pingTopupEstimated = (sql) => sql`count(*) filter (where provider_fee_amount is null and provider = 'cashi')::int`

// Nokosly's top-ups record the gateway fee; the estimate only covers a cashi row that lacks one.
export function nokoslyTopupKept(sql, feeRate) {
  return sql`(pay_amount - amount - coalesce(gateway_fee,
    case when gateway = 'cashi' then round(pay_amount * ${feeRate}::numeric) else 0 end))`
}

const nokoslyTopupEstimated = (sql) => sql`count(*) filter (where gateway_fee is null and gateway = 'cashi')::int`

// A `done` Nokosly order refunded by hand gave the whole price back but still used the provider, so it counts as −cost.
const nokoslyOrderMargin = (sql) => sql`case when refund is null then price - coalesce(cost, 0) else -coalesce(cost, 0) end`

// Ping wallet credits outside top-ups and orders. A manual credit an admin later linked to a paid payment
// (payment credit review, COMPENSATION) is that payment's top-up, not a bonus.
export const pingBonusEntries = (sql, ledger = 'wallet_ledger') => sql`${sql(ledger)}.type in ('ADJUSTMENT', 'REFUND')
  and not exists (select 1 from payments credited where credited.ledger_entry_id = ${sql(ledger)}.id)`

// Promotions and manual adjustments credited to Nokosly balances; order, refund and top-up entries are money flows, not bonus.
export const NOKOSLY_NOT_BONUS = ['order', 'refund', 'topup']

// Reward-backed credits (referral, mission or streak prize, first top-up bonus); profit sharing subtracts these, not `adjust`.
export const NOKOSLY_PROMOTIONS = ['bonus', 'mission', 'firsttopup']

export async function loadPing(sql, todayStart, feeRate) {
  const [[wallets], providers, dailyMargin, dailyBonus, dailyTopup, usage, api] = await Promise.all([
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
      from orders where ${pingCosted(sql)} and completed_at >= now() - interval '15 days'
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from wallet_ledger where ${pingBonusEntries(sql)} and created_at >= now() - interval '15 days'
      group by 1`,
    sql`
      select to_char((paid_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(${pingTopupKept(sql, feeRate)}), 0)::float8 as value,
        ${pingTopupEstimated(sql)} as estimated
      from payments where status = 'PAID' and paid_at >= now() - interval '15 days'
      group by 1`,
    // Per provider: what completed orders cost it over the last 7 days, and how today's orders that have ended came out.
    sql`
      select provider,
        coalesce(sum(provider_cost_usd) filter (where status = 'COMPLETED' and completed_at >= now() - interval '7 days'), 0)::float8 as spent_usd,
        count(*) filter (where created_at >= ${todayStart} and status = 'COMPLETED')::int as done,
        count(*) filter (where created_at >= ${todayStart} and status in ('CANCELLED', 'EXPIRED', 'FAILED_UPSTREAM'))::int as failed
      from orders
      where provider is not null and (completed_at >= now() - interval '7 days' or created_at >= ${todayStart})
      group by provider`,
    // Per provider: how Ping's calls to its API went over the last hour (every action, from balance checks to buying numbers).
    sql`
      select provider, count(*)::int as calls, count(*) filter (where success)::int as ok,
        coalesce(percentile_cont(0.95) within group (order by duration_ms), 0)::float8 as p95_ms
      from provider_calls
      where provider is not null and created_at >= now() - interval '1 hour'
      group by provider`,
  ])
  return {
    wallets,
    providers: [...providers],
    dailyMargin: [...dailyMargin],
    dailyBonus: [...dailyBonus],
    dailyTopup: [...dailyTopup],
    usage: [...usage],
    api: [...api],
  }
}

// Margin, bonus and top-up totals since `since`; the cash-check anchor needs only these, not the daily series.
export async function loadPingPayoffTotals(sql, since, feeRate) {
  const [[margin], [bonus], [topup]] = await Promise.all([
    sql`
      select coalesce(sum(price_idr - provider_cost_usd * fx_rate), 0)::float8 as margin, count(*)::int as orders
      from orders where ${pingCosted(sql)} and completed_at >= ${since}`,
    sql`
      select coalesce(sum(amount), 0)::float8 as bonus
      from wallet_ledger where ${pingBonusEntries(sql)} and created_at >= ${since}`,
    sql`
      select coalesce(sum(${pingTopupKept(sql, feeRate)}), 0)::float8 as topup, ${pingTopupEstimated(sql)} as estimated
      from payments where status = 'PAID' and paid_at >= ${since}`,
  ])
  return { margin, bonus, topup }
}

// Totals since the payoff baseline, plus per-day values after it for yesterday and today only.
export async function loadPingPayoff(sql, baseline, feeRate) {
  const recent = sql`greatest(${baseline}::timestamptz, now() - interval '2 days')`
  const [{ margin, bonus, topup }, dailyMargin, dailyBonus, dailyTopup] = await Promise.all([
    loadPingPayoffTotals(sql, baseline, feeRate),
    sql`
      select to_char((completed_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(price_idr - provider_cost_usd * fx_rate), 0)::float8 as value
      from orders where ${pingCosted(sql)} and completed_at >= ${recent}
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from wallet_ledger where ${pingBonusEntries(sql)} and created_at >= ${recent}
      group by 1`,
    sql`
      select to_char((paid_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(${pingTopupKept(sql, feeRate)}), 0)::float8 as value
      from payments where status = 'PAID' and paid_at >= ${recent}
      group by 1`,
  ])
  return {
    margin,
    bonus,
    topup,
    dailyMargin: [...dailyMargin],
    dailyBonus: [...dailyBonus],
    dailyTopup: [...dailyTopup],
  }
}

export async function loadNokoslyPayoffTotals(sql, since, feeRate) {
  const [[margin], [bonus], [topup]] = await Promise.all([
    sql`
      select coalesce(sum(${nokoslyOrderMargin(sql)}), 0)::float8 as margin, count(*)::int as orders
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${since}`,
    sql`
      select coalesce(sum(amount), 0)::float8 as bonus
      from ledger_entries where kind::text not in ${sql(NOKOSLY_NOT_BONUS)} and created_at >= ${since}`,
    sql`
      select coalesce(sum(${nokoslyTopupKept(sql, feeRate)}), 0)::float8 as topup, ${nokoslyTopupEstimated(sql)} as estimated
      from topups where status = 'paid' and paid_at >= ${since}`,
  ])
  return { margin, bonus, topup }
}

export async function loadNokoslyPayoff(sql, baseline, feeRate) {
  const recent = sql`greatest(${baseline}::timestamptz, now() - interval '2 days')`
  const [{ margin, bonus, topup }, dailyMargin, dailyBonus, dailyTopup] = await Promise.all([
    loadNokoslyPayoffTotals(sql, baseline, feeRate),
    sql`
      select to_char((coalesce(closed_at, received_at, created_at) at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(${nokoslyOrderMargin(sql)}), 0)::float8 as value
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${recent}
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from ledger_entries where kind::text not in ${sql(NOKOSLY_NOT_BONUS)} and created_at >= ${recent}
      group by 1`,
    sql`
      select to_char((paid_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(${nokoslyTopupKept(sql, feeRate)}), 0)::float8 as value
      from topups where status = 'paid' and paid_at >= ${recent}
      group by 1`,
  ])
  return {
    margin,
    bonus,
    topup,
    dailyMargin: [...dailyMargin],
    dailyBonus: [...dailyBonus],
    dailyTopup: [...dailyTopup],
  }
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

  // Every completed Ping order since `from`, oldest first, so the shared deposits can be spent down order by order. Decimals come
  // as text for exact arithmetic (lib/profit-sharing-calc.ts); refunded_idr is what the customer got back after completion
  // (ledger HOLD, CAPTURE, REFUND), while the provider cost stayed spent.
  export async function loadPingOrderCosts(sql, from) {
  const rows = await sql`
  select o.completed_at as at, o.provider, o.provider_cost_usd::text as cost_usd, o.fx_rate::text as fx_rate, o.price_idr::int as price_idr,
  coalesce((
    select sum(refund.amount) from wallet_ledger refund
    where refund.user_id = o.user_id and refund.reference_type = 'order' and refund.reference_id = o.id and refund.type = 'REFUND'
  ), 0)::int as refunded_idr
  from orders o where o.status = 'COMPLETED' and o.completed_at >= ${from}
  order by o.completed_at, o.id`
  return [...rows]
  }
  
  // Same for Nokosly: the exact USD cost (cost_raw) and the rate it was priced at before the buffer (fx_rate, Nokosly migration
  // 0043). Until that migration has run, to_jsonb finds no fx_rate and the rate is recovered the way the migration backfills it,
  // with Nokosly's default 3% buffer (the settings table is not read here). A `done` order with a refund gave the whole price back.
  export async function loadNokoslyOrderCosts(sql, from) {
  const rows = await sql`
  select coalesce(o.closed_at, o.received_at, o.created_at) as at, o.provider_id as provider, o.cost_raw::text as cost_usd,
  coalesce(
    to_jsonb(o) ->> 'fx_rate',
    case when o.cost_raw > 0 and o.cost > 0 then round(o.cost / (o.cost_raw * 1.03), 4)::text end
  ) as fx_rate,
  o.price::int as price_idr, (o.refund is not null) as refunded
  from orders o where o.status = 'done' and coalesce(o.closed_at, o.received_at, o.created_at) >= ${from}
  order by 1, o.id`
  return [...rows]
  }
  
  // Weekly (Monday, WIB) Nokosly profit since `from`, margins per provider, following Ping's rules for the combined profit sharing:
// - a `done` order refunded by hand gave the full price back but still used the provider, so it counts as -cost;
// - bonus, mission and first top-up credits are promotions and get subtracted (read from ledger_entries; `rewards` is not granted);
// - manual balance adjustments are left out, like Ping's admin_adjustment, because they can be compensation.
export async function loadNokoslyWeeklyProfit(sql, from) {
  const [margins, promotions] = await Promise.all([
    sql`
      select to_char(date_trunc('week', coalesce(closed_at, received_at, created_at) at time zone 'Asia/Jakarta'), 'YYYY-MM-DD') as week,
        provider_id as provider,
        coalesce(sum(${nokoslyOrderMargin(sql)}), 0)::float8 as value
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${from}
      group by 1, 2`,
    sql`
      select to_char(date_trunc('week', created_at at time zone 'Asia/Jakarta'), 'YYYY-MM-DD') as week,
        coalesce(sum(amount), 0)::float8 as value
      from ledger_entries where kind in ${sql(NOKOSLY_PROMOTIONS)} and created_at >= ${from}
      group by 1`,
  ])
  return { margins: [...margins], promotions: [...promotions] }
}

export async function loadNokosly(sql, todayStart, feeRate) {
  const [[wallets], providers, fx, dailyMargin, dailyBonus, dailyTopup, usage] = await Promise.all([
    sql`
      select coalesce(sum(balance), 0)::float8 as total, count(*) filter (where balance > 0)::int as users from wallets`,
    sql`
      select id, name, balance_raw::float8 as usd, checked_at from providers where balance_raw is not null`,
    sql`select idr_per_unit::float8 as rate from fx_rates where currency = 'USD' limit 1`,
    sql`
      select to_char((coalesce(closed_at, received_at, created_at) at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(${nokoslyOrderMargin(sql)}), 0)::float8 as value,
        count(*)::int as orders
      from orders where status = 'done' and coalesce(closed_at, received_at, created_at) >= now() - interval '15 days'
      group by 1`,
    sql`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(amount), 0)::float8 as value
      from ledger_entries where kind::text not in ${sql(NOKOSLY_NOT_BONUS)} and created_at >= now() - interval '15 days'
      group by 1`,
    sql`
      select to_char((paid_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        coalesce(sum(${nokoslyTopupKept(sql, feeRate)}), 0)::float8 as value,
        ${nokoslyTopupEstimated(sql)} as estimated
      from topups where status = 'paid' and paid_at >= now() - interval '15 days'
      group by 1`,
    // Same per-provider usage as Ping's; cost_raw is the provider's USD price of the order.
    sql`
      select provider_id as provider,
        coalesce(sum(cost_raw) filter (
          where status = 'done' and coalesce(closed_at, received_at, created_at) >= now() - interval '7 days'
        ), 0)::float8 as spent_usd,
        count(*) filter (where created_at >= ${todayStart} and status = 'done')::int as done,
        count(*) filter (where created_at >= ${todayStart} and status in ('cancelled', 'expired', 'failed'))::int as failed
      from orders
      where provider_id is not null
        and (coalesce(closed_at, received_at, created_at) >= now() - interval '7 days' or created_at >= ${todayStart})
      group by provider_id`,
  ])
  return {
    wallets,
    providers: [...providers],
    fxRate: fx[0]?.rate ?? null,
    dailyMargin: [...dailyMargin],
    dailyBonus: [...dailyBonus],
    dailyTopup: [...dailyTopup],
    usage: [...usage],
  }
}
