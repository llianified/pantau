/**
 * A friend who invested once. Their deposit pays the provider cost of orders through the account it sits in first, and every
 * dollar spent comes back to them with a return on top: a fixed commission whatever those orders earned (`fixed`), or a share
 * of those orders' net margin, never below Rp 0 (`margin`).
 */
export type SharingPartner = {
  id: string
  name: string
  /** Label of the provider account holding the deposit; null when an older Ping deploy does not say. */
  provider: string | null
  depositUsd: number
  /** WIB day the deposit joined the capital (Ping's start date when Ping does not send one). */
  depositDate: string
  /** `fixed`: returnPercent of the capital spent. `margin`: returnPercent of `capitalProfit`, floored at 0. */
  returnModel: 'fixed' | 'margin'
  returnPercent: number
  /**
   * Net margin of the orders this deposit paid for (its part of each order). Partners see it only on `margin` deposits, where
   * it is what their share is taken from; on `fixed` deposits it is the manager's figure and null for them.
   */
  capitalProfit: number | null
  /** Ping's daily renewal: the same amount opens again each day once spent, and only the returns pile up. */
  renewDaily: boolean
  /** A daily deposit still renewing: its principal stays invested, so `principal` is 0 and nothing is projected. */
  renewing: boolean
  /** Last WIB day a round may open; null while it keeps renewing, and for one-round deposits. */
  renewUntil: string | null
  /** Rounds opened so far (1 for a one-round deposit that started). */
  rounds: number
  /** Spent across every round. */
  usedUsd: number
  /** Left in the deposit, or in a daily deposit's current round (0 while it waits for tomorrow's). */
  remainingUsd: number
  /**
   * The friend's money the manager still holds outside the deposit account (the account takes whole dollars, so a leftover
   * such as 0.5271 waits here). It is not capital and earns no commission.
   */
  heldUsd: number
  /** `heldUsd` in rupiah at the rate it was bought at, from Ping; owed back as is. 0 while Ping has no purchase rate. */
  held: number
  /** Capital already spent, back in rupiah at the rate of the orders that used it (before any pricing buffer). */
  principal: number
  /** The return on top of the capital: the fixed commission or the margin share, per `returnModel`. */
  commission: number
  /** principal + commission + held */
  owed: number
  paid: number
  /** Part of `paid` rolled into another deposit rather than sent. */
  rolled: number
  /** Rupiah the friend sent in for this deposit; null when Ping does not record it (a rolled-over deposit, or an older one). */
  funded: number | null
  /** The friend's capital still with the manager, in rupiah at today's rate: all of a renewing deposit, else what is unspent. */
  capitalIn: number
  unpaid: number
  /** Part of `owed` from the running week. */
  thisWeek: number
  /** What `owed` reaches once the rest of the deposit is spent, at today's rate; a `margin` deposit projects its capital only. */
  fullOwed: number
}

/** Friends' capital spent that week across Ping + Nokosly. `profit` is the business side; friends see it too (sharingForViewer). */
export type SharingWeek = {
  week: string
  current: boolean
  usedUsd: number
  principal: number
  commission: number
  owed: number
  profit: { total: number; capital: number; ping: number; nokosly: number } | null
}

export type SharingCapital = {
  depositUsd: number
  usedUsd: number
  remainingUsd: number
  exhausted: boolean
  /** When the order that emptied the friends' capital completed; null while capital is left. */
  exhaustedAt: string | null
}

/** What the deposit-account orders earned and what is left after the commissions; shown to friends too (sharingForViewer). */
export type SharingProfit = {
  /** Every deposit-account order's margin since the start, whoever's money paid for it. */
  total: number
  ping: number
  nokosly: number
  /** Margin of the orders paid from friends' capital. */
  capital: number
  /** capital − commissions. */
  managerNet: number
  thisWeek: number
}

/**
 * What comes off one weekly transfer, applied only at the end on its total: the potongan (feePercent of the transfer) and
 * CashIn's flat fee once per partner transferred to. Ping still records the full `transfer`, so the friend's rights stay settled.
 */
export type SharingTransferCut = {
  transfer: number
  /** Partners transferred to, each paying the withdrawal fee once. */
  transfers: number
  fee: number
  withdrawFee: number
  received: number
}

/**
 * The potongan that would just cover what the friends' capital costs to run over the recent weeks: the provider top-up fee
 * on every dollar spent and the friends' part of the monthly running costs (their share of the business profit). CashIn's
 * withdrawal fee is charged on its own, so it is not part of the percent.
 */
export type SharingIdealFee = {
  /** First WIB day of the window and the days it covers, the running week up to now. */
  from: string
  days: number
  transfer: number
  usedUsd: number
  /** Average top-up fee of the deposit accounts, in percent. */
  topupPercent: number
  topupCost: number
  opsMonthlyUsd: number
  /** Share of the business profit earned on the friends' capital (0–1); their part of the running costs. */
  capitalShare: number
  opsCost: number
  /** (topupCost + opsCost) / transfer, in percent; null without a transfer yet. */
  percent: number | null
  /** `percent` rounded up to the next 0.5. */
  suggestedPercent: number | null
}

export type SharingCosts = {
  feePercent: number
  withdrawFee: number
  /** The next transfer day's cut, over what is still unpaid. */
  next: SharingTransferCut
  /** Each week's cut on what that week added, keyed by its Monday. */
  weeks: Record<string, SharingTransferCut>
  /** Null when the business profit is not sent (a request without a session). */
  ideal: SharingIdealFee | null
}

export type ProfitSharing = {
  generatedAt: string
  enabled: boolean
  startDate: string
  notes: string[]
  /**
   * Provider accounts holding the deposits, as labels: Ping's list, or SHARING_PROVIDERS on older Ping deploys. Each account's
   * orders spend only the deposits in it.
   */
  sharedProviders: string[]
  completedWeeks: number
  capital: SharingCapital
  /** Deposit-account orders since the start; `uncosted` ones have no provider cost or rate yet and spend no capital. */
  orders: { counted: number; uncosted: number }
  /** Sums over friends. */
  totals: {
    depositUsd: number
    principal: number
    commission: number
    /** Held money in rupiah, part of `owed`. */
    held: number
    owed: number
    paid: number
    /** Part of `paid` rolled into other deposits rather than sent. */
    rolled: number
    /** Rupiah friends sent in, where Ping records it. */
    funded: number
    /** Capital of renewing deposits, at today's rate: it keeps working and is not owed yet. */
    capitalRenewing: number
    /** Unspent capital of the other deposits, at today's rate: owed back once spent. */
    capitalUnspent: number
    /** Returns (commission or margin share) earned in the running week. */
    commissionThisWeek: number
    unpaid: number
    thisWeek: number
    /** Part of `unpaid` from the running week; never more than `unpaid`. */
    unpaidThisWeek: number
    /**
     * Total `owed` once every deposit is spent, summed over every deposit ever made (includes what was already transferred,
     * and a rolled-over payout counts in both the old and the new deposit), so it is not shown on its own.
     */
    fullOwed: number
    /** Deposits not yet fully spent, in USD: the one-time investments still running. */
    activeDepositUsd: number
    /** What the unspent capital still adds once spent: remaining capital + its commission on fixed deposits, at today's rate. */
    restOwed: number
    /** `fullOwed` minus what each friend already received: what still has to be transferred by then. */
    fullUnpaid: number
  }
  profit: SharingProfit | null
  /** Rupiah per USD from the dashboards (Nokosly's rate, else the configured fallback); only prices unspent capital. */
  fxRate: number
  partners: SharingPartner[]
  weeks: SharingWeek[]
  /** Pantau's own figures on top of Ping's: the transfer cut and the ideal potongan (lib/sharing-costs.ts). */
  costs?: SharingCosts
}
