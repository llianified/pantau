'use client'

import { createContext, useContext } from 'react'
import { HUB_PAGES } from '@/components/dashboard/hub-pages'
import type { Role } from '@/lib/session'

const ViewerContext = createContext<Role | null>(null)

export function ViewerProvider({ role, children }: { role: Role | null; children: React.ReactNode }) {
  return <ViewerContext.Provider value={role}>{children}</ViewerContext.Provider>
}

export function useIsPartner() {
  return useContext(ViewerContext) === 'partner'
}

/** Hub pages the signed-in viewer may open; a partner gets the ones marked `partner` in HUB_PAGES. */
export function useHubPages() {
  const partner = useIsPartner()
  return partner ? HUB_PAGES.filter((page) => page.partner) : HUB_PAGES
}
