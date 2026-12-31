import { collection, getDocs } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import { Card } from '../../../components/ui/Card'
import { IconGrid } from '../../../components/icons'
import { db } from '../../../firebase/client'
import { getDirectionClickCount, getVisitCount } from '../../../lib/visits'

interface LocationStat {
  id: string
  name: string
  branchName: string
  visits: number
  directionClicks: number
}

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  const pct = max > 0 ? Math.max((value / max) * 100, value > 0 ? 4 : 0) : 0
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function AnalyticsPage() {
  const { claims } = useAuth()
  const tenantId = claims.tenantId!
  const [stats, setStats] = useState<LocationStat[] | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const branchesSnap = await getDocs(collection(db, 'tenants', tenantId, 'branches'))
      const perBranch = await Promise.all(
        branchesSnap.docs.map(async (branchDoc) => {
          const branchName = (branchDoc.data().name as string) ?? branchDoc.id
          const locSnap = await getDocs(collection(db, 'tenants', tenantId, 'branches', branchDoc.id, 'locations'))
          return Promise.all(
            locSnap.docs.map(async (locDoc) => {
              const [visits, directionClicks] = await Promise.all([
                getVisitCount(tenantId, branchDoc.id, locDoc.id),
                getDirectionClickCount(tenantId, branchDoc.id, locDoc.id),
              ])
              return { id: locDoc.id, name: locDoc.data().name as string, branchName, visits, directionClicks }
            }),
          )
        }),
      )
      if (!cancelled) setStats(perBranch.flat().sort((a, b) => b.visits - a.visits))
    }
    load()
    return () => {
      cancelled = true
    }
  }, [tenantId])

  const maxVisits = stats ? Math.max(1, ...stats.map((s) => s.visits)) : 1
  const maxClicks = stats ? Math.max(1, ...stats.map((s) => s.directionClicks)) : 1

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Compare how much attention each location gets — page visits vs. how often visitors actually tap "Get directions".
        </p>
      </div>

      {!stats ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : stats.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center text-slate-400">
          <IconGrid className="h-8 w-8" />
          No locations yet.
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {stats.map((s) => (
            <Card key={s.id} className="flex flex-col gap-3">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                <p className="text-xs text-slate-400">{s.branchName}</p>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 text-slate-500 dark:text-slate-400">Page visits</span>
                  <Bar value={s.visits} max={maxVisits} className="bg-brand-500" />
                  <span className="w-8 shrink-0 text-right font-medium text-slate-700 dark:text-slate-200">{s.visits}</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 text-slate-500 dark:text-slate-400">Directions taps</span>
                  <Bar value={s.directionClicks} max={maxClicks} className="bg-accent-500" />
                  <span className="w-8 shrink-0 text-right font-medium text-slate-700 dark:text-slate-200">
                    {s.directionClicks}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
