import React, { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Flag, MapPin, RotateCcw, ShieldCheck, XCircle } from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { CitizenReport } from '../../types/domain'
import { MapCanvas } from '../../components/maps'
import type { MapMarker } from '../../components/maps'
import { Button, Card, DataRow, DemoDataTag, DemoPhoto, EmptyState, Field, InlineNotice, PageHeader, SearchBox, StatusChip, humanize } from '../../components/ui'
import { fmtDateTime, fmtNumber } from '../../utils/format'

type TabKey = 'awaiting' | 'flagged' | 'verified' | 'rejected'

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'awaiting', label: 'Awaiting' }, { key: 'flagged', label: 'Flagged for review' }, { key: 'verified', label: 'Verified' }, { key: 'rejected', label: 'Rejected / revoked' },
]

function tabOf(report: CitizenReport): TabKey {
  if (['submitted', 'under_review'].includes(report.status)) return 'awaiting'
  if (report.status === 'needs_manual_review') return 'flagged'
  if (report.status === 'verified') return 'verified'
  return 'rejected'
}

export default function ReportVerificationPage() {
  const { state, currentUser, can, verifyReport, revokeReport, toast, isPreviewAll } = useApp()
  const authorized = Boolean(can('reports.verify') || can('reports.revoke'))
  const realRoleOk = Boolean(currentUser && (isPreviewAll || ['municipal_officer', 'admin'].includes(currentUser.role)))
  const [tab, setTab] = useState<TabKey>('awaiting')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [revokeReason, setRevokeReason] = useState('')
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [actionError, setActionError] = useState('')

  const userById = useMemo(() => new Map(state.users.map((u) => [u.id, u])), [state.users])
  const pointById = useMemo(() => new Map(state.points.map((p) => [p.id, p])), [state.points])
  const counts = useMemo(() => {
    const c: Record<TabKey, number> = { awaiting: 0, flagged: 0, verified: 0, rejected: 0 }
    state.reports.forEach((r) => { c[tabOf(r)] += 1 })
    return c
  }, [state.reports])

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.reports
      .filter((r) => tabOf(r) === tab)
      .filter((r) => !q || `${r.reference} ${r.description} ${r.addressOrLandmark} ${userById.get(r.residentId)?.fullName ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  }, [state.reports, tab, query, userById])

  const selected = selectedId ? state.reports.find((r) => r.id === selectedId) ?? null : null

  useEffect(() => {
    setReason(''); setRevokeReason(''); setRevokeOpen(false); setActionError('')
  }, [selectedId, tab])

  useEffect(() => {
    if (selected && tabOf(selected) !== tab) setSelectedId(null)
  }, [selected, tab])

  const resident = selected ? userById.get(selected.residentId) : null
  const point = selected?.collectionPointId ? pointById.get(selected.collectionPointId) : null
  const priorReports = selected ? state.reports.filter((r) => r.residentId === selected.residentId && r.id !== selected.id) : []
  const priorVerifications = selected ? state.verifications.filter((v) => v.reportId === selected.id).sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt)) : []
  const ledgerEntries = selected ? state.ledger.filter((l) => l.reportId === selected.id) : []
  const auditEntries = selected ? state.auditLogs.filter((a) => a.entityId === selected.id) : []

  const markers: MapMarker[] = useMemo(() => {
    if (!selected) return []
    const list: MapMarker[] = []
    if (selected.latitude !== null && selected.longitude !== null) list.push({ id: 'report-pin', lat: selected.latitude, lng: selected.longitude, kind: 'point', tone: 'red', label: `Report pin · ${selected.reference}`, sublabel: selected.addressOrLandmark, selected: true })
    if (point && point.latitude !== null && point.longitude !== null) list.push({ id: 'linked-point', lat: point.latitude, lng: point.longitude, kind: 'point', tone: 'teal', label: point.name, sublabel: `Linked point · ${point.code}` })
    return list
  }, [selected, point])

  const afterDecision = () => {
    const idx = list.findIndex((r) => r.id === selectedId)
    const next = list[idx + 1] ?? list[idx - 1] ?? null
    setSelectedId(next ? next.id : null)
    setReason('')
  }

  const decide = (decision: 'approved' | 'rejected' | 'manual_review') => {
    if (!selected) return
    setActionError('')
    const trimmed = reason.trim()
    if ((decision === 'rejected' || decision === 'manual_review') && !trimmed) {
      setActionError(decision === 'rejected' ? 'A rejection reason is required so the resident understands the decision.' : 'Add a short note explaining why manual field review is needed.')
      return
    }
    const run = () => {
      const result = verifyReport(selected.id, decision, trimmed)
      if (!result.ok) { setActionError(result.error); toast('danger', 'Decision not recorded', result.error); return }
      toast('success', decision === 'approved' ? 'Report verified' : decision === 'rejected' ? 'Report rejected' : 'Sent for manual review',
        decision === 'approved' ? `+${state.policy.awardPoints} sample points awarded once to ${resident?.fullName ?? 'the resident'}.` : decision === 'rejected' ? 'No points awarded. The resident sees your reason.' : 'Points remain at zero; priority is unaffected until verification.')
      afterDecision()
    }
    if (decision === 'approved') {
      const alreadyAwarded = ledgerEntries.some((l) => l.entryType === 'award')
      if (!alreadyAwarded && state.policy.awardPoints > 0) run()
      else run()
    } else run()
  }

  const revoke = () => {
    if (!selected) return
    setActionError('')
    if (!revokeReason.trim()) { setActionError('A revocation reason is required.'); return }
    const result = revokeReport(selected.id, revokeReason.trim())
    if (!result.ok) { setActionError(result.error); toast('danger', 'Approval not revoked', result.error); return }
    toast('success', 'Approval revoked', 'A negative reversal ledger entry was added. The original award entry remains in the ledger and rank is recalculated.')
    setRevokeOpen(false); setRevokeReason('')
    afterDecision()
  }

  return (
    <>
      <PageHeader
        eyebrow="Module 08 · Report Verification"
        title="Report Verification"
        description="Officers and administrators review resident reports against the photo, location, description and prior history. Approval awards sample points once; rejection awards nothing; revoking a verification adds a negative ledger entry while keeping the original award."
        actions={<DemoDataTag />}
      />

      {!realRoleOk ? <div className="mb-4"><InlineNotice tone="warning" title="Officer or administrator role required to decide">You can review the queue and evidence, but approve, reject, flag and revoke controls need the Municipal Officer (Daniyal Qureshi) or Authority / Admin demo role. Preview-all mode lets you try the buttons against demo data.</InlineNotice></div> : null}

      <div className="verify-tabs" role="tablist" aria-label="Verification queues">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'active' : ''} onClick={() => { setTab(t.key); setSelectedId(null) }}>
            {t.label}<span>{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="verify-layout">
        <div className="verify-list-col">
          <div className="mb-3"><SearchBox value={query} onChange={setQuery} placeholder="Search reference, resident, landmark…" ariaLabel="Search reports in this queue" /></div>
          {list.length ? list.map((r) => (
            <button key={r.id} type="button" className={`verify-item ${selectedId === r.id ? 'selected' : ''}`} onClick={() => setSelectedId(r.id)}>
              <span className="verify-item-photo"><DemoPhoto report={r} compact /></span>
              <span className="verify-item-body">
                <span className="row row-wrap gap-2"><StatusChip status={r.status} /><span className="mono muted">{r.reference}</span></span>
                <strong>{humanize(r.reportType)} · {userById.get(r.residentId)?.fullName ?? 'Resident'}</strong>
                <span className="verify-item-desc">{r.description}</span>
                <span className="muted">{fmtDateTime(r.submittedAt)}{r.duplicateFlag || r.imageReuseFlag ? ' · flagged image/duplicate' : ''}</span>
              </span>
            </button>
          )) : <EmptyState icon={<ShieldCheck size={22} />} title="Queue is empty" message={tab === 'awaiting' ? 'No resident reports are waiting for verification right now.' : 'Nothing has this status in the demo dataset.'} />}
        </div>

        <div className="verify-detail-col">
          {!selected ? (
            <Card className="verify-placeholder"><ShieldCheck size={26} /><h3>Select a report to review</h3><p>Choose a report from the {TABS.find((t) => t.key === tab)?.label.toLowerCase()} queue to see its photo, map pin, resident history and review actions.</p></Card>
          ) : (
            <Card className="verify-detail">
              <div className="row row-between gap-2 row-wrap mb-3">
                <div><div className="eyebrow">{selected.reference} · {humanize(selected.reportType)}</div><h2 style={{ fontSize: 22, margin: '2px 0 0' }}>{selected.addressOrLandmark}</h2></div>
                <StatusChip status={selected.status} />
              </div>

              <div className="verify-evidence-grid">
                <div>
                  <DemoPhoto report={selected} />
                  <div className="row row-wrap gap-2 mt-2">
                    {selected.duplicateFlag ? <StatusChip label="Possible duplicate" tone="amber" icon={<AlertTriangle size={13} />} /> : null}
                    {selected.imageReuseFlag ? <StatusChip label="Image reuse warning" tone="amber" icon={<AlertTriangle size={13} />} /> : null}
                    {!selected.duplicateFlag && !selected.imageReuseFlag ? <StatusChip label="No automatic flags" tone="slate" /> : null}
                  </div>
                  <p className="helper-text">Flags are screening prompts only — a similar or reused-looking image is not proof of fraud. Field verification is still required.</p>
                </div>
                <div>
                  <MapCanvas markers={markers} fitKey={`verify-${selected.id}`} height={220} ariaLabel={`Map showing the location of report ${selected.reference}`} />
                  <p className="helper-text">Demo coordinates: {selected.latitude?.toFixed(4)}, {selected.longitude?.toFixed(4)}. Not a live GPS fix.</p>
                </div>
              </div>

              <div className="detail-section">
                <h3>Resident description</h3>
                <p className="verify-desc">{selected.description}</p>
                <dl className="data-list">
                  <DataRow label="Resident">{resident ? `${resident.fullName} · ${resident.email}` : 'Resident record not found'}</DataRow>
                  <DataRow label="Submitted">{fmtDateTime(selected.submittedAt)}</DataRow>
                  <DataRow label="Linked collection point">{point ? `${point.name} (${point.code})` : 'Not linked — pin only'}</DataRow>
                  <DataRow label="Photo source">{selected.photoLabel} · {selected.photoKind === 'upload' ? 'resident upload, stored locally' : 'demo illustration fixture'}</DataRow>
                  <DataRow label="Resident's other reports">{priorReports.length} · {priorReports.filter((r) => r.status === 'verified').length} verified, {priorReports.filter((r) => r.status === 'rejected').length} rejected</DataRow>
                  <DataRow label="Points ledger">{ledgerEntries.length ? ledgerEntries.map((l) => `${l.pointsDelta >= 0 ? '+' : ''}${l.pointsDelta} (${humanize(l.entryType)})`).join(' · ') : 'No entries yet'}</DataRow>
                </dl>
              </div>

              {selected.status === 'verified' ? (
                <div className="detail-section">
                  <h3>Revoke approval</h3>
                  <InlineNotice tone="warning">Revoking sets the report to rejected and adds a negative reversal ledger entry for the remaining award. The original +{state.policy.awardPoints} award entry is <strong>not deleted</strong>; balances, ranks and priority are recalculated from the ledger.</InlineNotice>
                  {!revokeOpen ? (
                    <Button variant="danger" icon={<RotateCcw size={15} />} className="mt-3" disabled={!authorized} onClick={() => { setRevokeOpen(true); setActionError('') }}>Revoke verification…</Button>
                  ) : (
                    <div className="revoke-box mt-3">
                      <Field label="Revocation reason" htmlFor="revoke-reason" hint="Required. Shown to the resident and written to the audit trail." required><textarea id="revoke-reason" value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)} placeholder="e.g. Field check found the report outdated and the photo matched a different skip." /></Field>
                      <div className="row row-wrap gap-2 mt-2">
                        <Button variant="danger" icon={<RotateCcw size={15} />} disabled={!authorized} onClick={revoke}>Confirm revocation</Button>
                        <Button variant="secondary" onClick={() => { setRevokeOpen(false); setRevokeReason(''); setActionError('') }}>Cancel</Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="detail-section">
                  <h3>Record a decision</h3>
                  {actionError ? <div className="mb-2"><InlineNotice tone="danger" title="Decision not recorded">{actionError}</InlineNotice></div> : null}
                  <Field label="Review note / reason" htmlFor="review-reason" hint={tab === 'flagged' ? 'Required to reject or flag. A note is recommended for approval too.' : 'Required for rejection. Optional for approval, recommended for the audit trail.'}>
                    <textarea id="review-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What did you confirm from the photo, location and description?" />
                  </Field>
                  <div className="row row-wrap gap-2 mt-3">
                    <Button variant="primary" icon={<CheckCircle2 size={15} />} disabled={!authorized} onClick={() => decide('approved')}>Approve &amp; award +{state.policy.awardPoints}</Button>
                    <Button variant="secondary" icon={<Flag size={15} />} disabled={!authorized} onClick={() => decide('manual_review')}>Flag for manual review</Button>
                    <Button variant="danger" icon={<XCircle size={15} />} disabled={!authorized} onClick={() => decide('rejected')}>Reject</Button>
                  </div>
                  <p className="helper-text">Approval awards {state.policy.awardPoints} sample points once per report and lets verified evidence (within 14 days) count in the demo priority heuristic. Flagging or rejecting keeps the award at zero. {tab === 'flagged' ? 'This report is already flagged; approving it requires a clear reason.' : ''}</p>
                </div>
              )}

              <div className="detail-section">
                <h3>Decision history</h3>
                {priorVerifications.length ? (
                  <div className="timeline">
                    {priorVerifications.map((v) => (
                      <div key={v.id} className="timeline-item"><strong><StatusChip status={v.decision} /></strong><span>{v.reason} · {userById.get(v.reviewerUserId)?.fullName ?? 'Officer'}</span><time>{fmtDateTime(v.reviewedAt)}</time></div>
                    ))}
                  </div>
                ) : <p className="helper-text">No decision has been recorded for this report yet.</p>}
              </div>

              {auditEntries.length ? (
                <div className="detail-section">
                  <h3>Audit trail</h3>
                  <div className="timeline">
                    {auditEntries.slice(0, 6).map((a) => <div key={a.id} className="timeline-item"><strong>{a.action}</strong><span>{a.details} · {a.actorName}</span><time>{fmtDateTime(a.createdAt)}</time></div>)}
                  </div>
                </div>
              ) : null}
            </Card>
          )}
        </div>
      </div>

    </>
  )
}
