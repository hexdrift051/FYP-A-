import React, { useMemo, useState } from 'react'
import { Award, Crown, Medal, Settings2, Star, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { useApp, ledgerBalance } from '../../store/AppStore'
import type { PointsLedgerEntry, User } from '../../types/domain'
import { Avatar, Button, Card, DataRow, DemoDataTag, Drawer, EmptyState, Field, InlineNotice, KpiCard, PageHeader, SearchBox, StatusChip, humanize } from '../../components/ui'
import { fmtDateTime } from '../../utils/format'

type Period = 'all' | 'month' | 'window'

function inPeriod(entry: PointsLedgerEntry, period: Period) {
  if (period === 'all') return true
  const t = new Date(entry.createdAt).getTime()
  const now = new Date('2026-12-26T09:30:00.000Z').getTime()
  return period === 'month' ? t >= new Date('2026-12-01T00:00:00.000Z').getTime() : now - t <= 14 * 86_400_000
}

export default function LeaderboardPage() {
  const { state, currentUser, updatePolicy, toast, isPreviewAll } = useApp()
  const [period, setPeriod] = useState<Period>('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [awardValue, setAwardValue] = useState(String(state.policy.awardPoints))
  const canConfigure = Boolean(currentUser && (isPreviewAll || ['resident', 'supervisor', 'municipal_officer', 'admin'].includes(currentUser.role)))

  const residents = useMemo(() => state.users.filter((u) => u.role === 'resident'), [state.users])
  const ranked = useMemo(() => {
    const rows = residents.map((u) => {
      const entries = state.ledger.filter((l) => l.residentId === u.id && inPeriod(l, period))
      const balance = entries.reduce((s, e) => s + e.pointsDelta, 0)
      const verified = state.reports.filter((r) => r.residentId === u.id && r.status === 'verified' && inPeriod({ createdAt: r.submittedAt } as PointsLedgerEntry, period)).length
      const submitted = state.reports.filter((r) => r.residentId === u.id).length
      return { user: u, balance, verified, submitted, entries: entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }
    })
    return rows.sort((a, b) => b.balance - a.balance || b.verified - a.verified || a.user.fullName.localeCompare(b.user.fullName))
  }, [residents, state.ledger, state.reports, period])

  const filtered = ranked.filter((r) => !query.trim() || r.user.fullName.toLowerCase().includes(query.trim().toLowerCase()))
  const selected = selectedId ? ranked.find((r) => r.user.id === selectedId) ?? null : null
  const myEntry = ranked.find((r) => r.user.id === currentUser?.id)
  const positiveTotal = state.ledger.filter((l) => l.pointsDelta > 0).reduce((s, l) => s + l.pointsDelta, 0)
  const reversalTotal = state.ledger.filter((l) => l.pointsDelta < 0).reduce((s, l) => s + l.pointsDelta, 0)
  const pointName = (id: string | null) => state.points.find((p) => p.id === id)?.name
  const reportRef = (id: string | null) => state.reports.find((r) => r.id === id)?.reference ?? '—'

  const saveAward = () => {
    const value = Number(awardValue)
    if (!Number.isFinite(value) || value < 5 || value > 100) { toast('warning', 'Award value out of range', 'Choose a whole number between 5 and 100 sample points.'); return }
    updatePolicy({ awardPoints: Math.round(value) })
    toast('success', 'Sample award value updated', `Future verified reports will award ${Math.round(value)} points. Existing ledger entries are unchanged.`)
  }

  const podium = ranked.slice(0, 3)
  const podiumClass = ['podium-1', 'podium-2', 'podium-3']

  return (
    <>
      <PageHeader
        eyebrow="Module 07 · Citizen Leaderboard"
        title="Citizen Leaderboard"
        description="A transparent demo ranking derived entirely from the points ledger. Only verified reports earn sample points; balances and ranks are recalculated from ledger entries, never stored as a separate score."
        actions={<DemoDataTag />}
      />

      <div className="kpi-grid">
        <KpiCard label="Contributors ranked" value={ranked.length} hint="Resident accounts in the demo dataset" icon={<Trophy size={16} />} />
        <KpiCard label="Points awarded" value={`+${positiveTotal}`} hint="Positive ledger entries (verified reports)" tone="teal" icon={<TrendingUp size={16} />} />
        <KpiCard label="Points reversed" value={reversalTotal} hint="Negative reversal entries — original awards remain visible" tone={reversalTotal < 0 ? 'red' : 'slate'} icon={<TrendingDown size={16} />} />
        <KpiCard label="Sample award value" value={`${state.policy.awardPoints} pts`} hint="Configurable demo policy · applied once per verified report" tone="blue" icon={<Star size={16} />} />
      </div>

      {myEntry ? (
        <Card className="my-rank-card mb-4">
          <div className="row row-wrap gap-3">
            <Avatar name={myEntry.user.fullName} size="lg" />
            <div style={{ flex: 1, minWidth: 200 }}>
              <div className="eyebrow">Your standing · {period === 'all' ? 'all time' : period === 'month' ? 'December 2026' : 'last 14 days'}</div>
              <h3 style={{ margin: '2px 0', fontSize: 20 }}>{myEntry.user.fullName}</h3>
              <span className="muted">{myEntry.verified} verified report{myEntry.verified === 1 ? '' : 's'} in this period · rank #{ranked.findIndex((r) => r.user.id === myEntry.user.id) + 1} of {ranked.length}</span>
            </div>
            <div style={{ textAlign: 'right' }}><div className="kpi-value" style={{ margin: 0 }}>{myEntry.balance}</div><span className="muted">sample points</span></div>
            <Button variant="secondary" onClick={() => setSelectedId(myEntry.user.id)}>View my history</Button>
          </div>
        </Card>
      ) : <div className="mb-4"><InlineNotice tone="info">You are viewing the leaderboard with a non-resident demo role. Ranks are derived from resident ledger entries only; sign in as a Citizen to see your own standing.</InlineNotice></div>}

      <div className="filter-bar">
        <div className="segmented" role="tablist" aria-label="Leaderboard period">
          {([['all', 'All time'], ['month', 'December 2026'], ['window', 'Last 14 days']] as Array<[Period, string]>).map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={period === v} className={period === v ? 'active' : ''} onClick={() => setPeriod(v)}>{label}</button>
          ))}
        </div>
        <SearchBox value={query} onChange={setQuery} placeholder="Search contributors by name…" ariaLabel="Search leaderboard" />
        <span className="filter-count">{filtered.length} of {ranked.length} contributors</span>
      </div>

      {podium.length ? (
        <div className="podium-grid mb-4">
          {podium.map((row, i) => (
            <button key={row.user.id} type="button" className={`podium-card ${podiumClass[i]}`} onClick={() => setSelectedId(row.user.id)}>
              <span className="podium-medal">{i === 0 ? <Crown size={20} /> : <Medal size={18} />}</span>
              <Avatar name={row.user.fullName} size="lg" tone={i === 0 ? 'amber' : 'teal'} />
              <strong>{row.user.fullName}</strong>
              <span className="podium-rank">Rank #{i + 1}</span>
              <span className="podium-points">{row.balance} <small>pts</small></span>
              <span className="podium-meta">{row.verified} verified report{row.verified === 1 ? '' : 's'}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Rank</th><th>Contributor</th><th>Sample points</th><th>Verified reports</th><th>Ledger entries</th><th className="cell-right">Details</th></tr></thead>
          <tbody>
            {filtered.map((row) => {
              const rank = ranked.findIndex((r) => r.user.id === row.user.id) + 1
              return (
                <tr key={row.user.id} className={row.user.id === currentUser?.id ? 'selected clickable' : 'clickable'} onClick={() => setSelectedId(row.user.id)}>
                  <td><span className={`rank-badge rank-${Math.min(rank, 4)}`}>{rank}</span></td>
                  <td><span className="person-cell"><Avatar name={row.user.fullName} size="sm" /><span className="cell-strong"><strong>{row.user.fullName}{row.user.id === currentUser?.id ? ' (you)' : ''}</strong><small>{row.user.email}</small></span></span></td>
                  <td><strong>{row.balance}</strong> <span className="muted">pts</span></td>
                  <td>{row.verified}</td>
                  <td>{row.entries.length}</td>
                  <td><div className="cell-actions"><button type="button" className="icon-btn" aria-label={`View ${row.user.fullName}`} onClick={(e) => { e.stopPropagation(); setSelectedId(row.user.id) }}><Award size={15} /></button></div></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!filtered.length ? <div className="table-empty"><EmptyState icon={<Trophy size={22} />} title="No contributors match" message="Clear the search to see the full ranking." /></div> : null}
      </div>

      <div className="leaderboard-foot mt-4">
        <Card>
          <div className="row row-between gap-3 row-wrap mb-2"><h3 style={{ margin: 0, fontSize: 15 }}><Settings2 size={16} /> Demo award policy</h3><StatusChip label="Frontend demo only" tone="slate" /></div>
          <p className="helper-text">Change the sample points awarded when an officer verifies a future report. This is a demonstration value only — there are no cash rewards, vouchers or payments.</p>
          <div className="row row-wrap gap-2" style={{ alignItems: 'flex-end' }}>
            <Field label="Sample award per verified report" htmlFor="award-value" hint="Whole number from 5 to 100."><input id="award-value" type="number" min={5} max={100} step={1} value={awardValue} disabled={!canConfigure} onChange={(e) => setAwardValue(e.target.value)} style={{ width: 150 }} /></Field>
            <Button variant="primary" disabled={!canConfigure || Number(awardValue) === state.policy.awardPoints} onClick={saveAward}>Save award value</Button>
          </div>
        </Card>
        <Card>
          <h3 style={{ margin: '0 0 6px', fontSize: 15 }}><Star size={16} /> How points work</h3>
          <ul className="how-list plain">
            <li><strong>Ledger is the source of truth.</strong><span>Balance = sum of a resident&rsquo;s ledger entries; rank is sorted from that balance.</span></li>
            <li><strong>Verified reports only.</strong><span>Approval adds +{state.policy.awardPoints} once per report. Rejected or still-awaiting reports earn nothing.</span></li>
            <li><strong>Reversals are additive.</strong><span>Revoking an approval adds a negative entry; the original +{state.policy.awardPoints} award is never deleted.</span></li>
          </ul>
        </Card>
      </div>

      <Drawer open={Boolean(selected)} onClose={() => setSelectedId(null)} eyebrow="Contributor history" title={selected ? selected.user.fullName : ''} width="md">
        {selected ? (
          <>
            <div className="drawer-summary">
              <div className="row row-wrap gap-2"><StatusChip label={`Rank #${ranked.findIndex((r) => r.user.id === selected.user.id) + 1}`} tone="teal" icon={<Trophy size={13} />} /><span className="muted">{selected.user.email}</span></div>
              <p>Ledger-derived balance for this period: <strong>{selected.balance} sample points</strong> from {selected.entries.length} entries.</p>
            </div>
            <div className="detail-section">
              <h3>Summary</h3>
              <dl className="data-list">
                <DataRow label="Verified reports (period)">{selected.verified}</DataRow>
                <DataRow label="Reports submitted (all time)">{selected.submitted}</DataRow>
                <DataRow label="Awards in period">{selected.entries.filter((e) => e.entryType === 'award').length}</DataRow>
                <DataRow label="Reversals in period">{selected.entries.filter((e) => e.entryType === 'reversal').length}</DataRow>
              </dl>
            </div>
            <div className="detail-section">
              <h3>Ledger entries</h3>
              {selected.entries.length ? selected.entries.map((entry) => (
                <div key={entry.id} className="ledger-row">
                  <div className="row row-between gap-2"><StatusChip label={humanize(entry.entryType)} tone={entry.pointsDelta >= 0 ? 'green' : 'red'} /><strong className={entry.pointsDelta >= 0 ? 'success-text' : 'danger-text'}>{entry.pointsDelta >= 0 ? '+' : ''}{entry.pointsDelta} pts</strong></div>
                  <div className="ledger-reason">{entry.reason}</div>
                  <div className="row row-wrap gap-2 muted"><span className="mono">{reportRef(entry.reportId)}</span><span>{fmtDateTime(entry.createdAt)}</span></div>
                </div>
              )) : <p className="helper-text">No ledger entries in this period.</p>}
            </div>
            {selected.entries.some((e) => e.entryType === 'reversal') ? <InlineNotice tone="neutral">Reversed awards keep their original positive entry alongside the negative reversal so the history stays auditable.</InlineNotice> : null}
          </>
        ) : null}
      </Drawer>
    </>
  )
}
