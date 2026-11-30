'use client'

import { createContext, useContext } from 'react'
import { HUB_PAGES } from '@/components/dashboard/hub-pages'
import type { Role } from '@/lib/session'

const ViewerContext = createContext<Role | null>(null)

export function ViewerProvider({ role, children }: { role: Role | null; children: React.ReactNode }) {
  return <ViewerContext.Provider value={role}>{children}</ViewerContext.Provider>
}

/** Hub pages the signed-in viewer may open; partners never see owner-only pages such as gaji. */
export function useHubPages() {
  const partner = useContext(ViewerContext) === 'partner'
  return partner ? HUB_PAGES.filter((page) => !page.ownerOnly) : HUB_PAGES
}
