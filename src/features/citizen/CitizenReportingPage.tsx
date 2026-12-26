import React, { useMemo, useRef, useState } from 'react'
import { Camera, CheckCircle2, Clock3, ImageUp, MapPin, Send, ShieldCheck, Sparkles, Star, Trash2 } from 'lucide-react'
import { useApp, ledgerBalance } from '../../store/AppStore'
import type { CitizenReport, ReportType } from '../../types/domain'
import { MapCanvas } from '../../components/maps'
import type { MapMarker } from '../../components/maps'
import {
  Button, Card, DataRow, DemoDataTag, DemoPhoto, Drawer, EmptyState, Field, InlineNotice, Segmented, StatusChip, humanize,
} from '../../components/ui'
import { fmtDateTime, fmtNumber } from '../../utils/format'

const REPORT_TYPES: ReportType[] = ['overflow', 'open_dumping', 'missed_collection', 'damaged_container', 'blocked_access', 'green_waste', 'other']
const TYPE_LABEL: Record<ReportType, string> = {
  overflow: 'Overflowing container or skip', open_dumping: 'Open dumping / waste pile', missed_collection: 'Missed collection',
  damaged_container: 'Damaged container', blocked_access: 'Blocked access to a point', green_waste: 'Green / garden waste', other: 'Other waste issue',
}
const DEMO_PHOTOS = [
  { label: 'demo-overflow-skip.jpg', type: 'overflow' as ReportType },
  { label: 'demo-open-dumping.jpg', type: 'open_dumping' as ReportType },
  { label: 'demo-missed-trolleys.jpg', type: 'missed_collection' as ReportType },
]

const DEFAULT_LAT = 33.706
const DEFAULT_LNG = 73.049

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = (v: number) => (v * Math.PI) / 180
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

function readPhoto(file: File): Promise<{ dataUrl: string; label: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Please choose an image file (JPG, PNG or WebP).')); return }
    if (file.size > 8 * 1024 * 1024) { reject(new Error('That image is larger than 8 MB. Choose a smaller photo.')); return }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('The image could not be read. Try another file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('The image could not be decoded.'))
      img.onload = () => {
        const max = 960
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) { reject(new Error('Image preview is not supported in this browser.')); return }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        try { resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.72), label: file.name }) }
        catch { reject(new Error('The photo preview could not be stored locally. Try a smaller image.')) }
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function CitizenReportingPage() {
  const { state, currentUser, submitReport, toast } = useApp()
  const canSubmit = Boolean(currentUser && (currentUser.role === 'resident' || currentUser.role === 'admin'))
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [tab, setTab] = useState<'new' | 'mine'>('new')
  const [reportType, setReportType] = useState<ReportType>('overflow')
  const [description, setDescription] = useState('')
  const [landmark, setLandmark] = useState('')
  const [lat, setLat] = useState(DEFAULT_LAT)
  const [lng, setLng] = useState(DEFAULT_LNG)
  const [picked, setPicked] = useState(false)
  const [pointId, setPointId] = useState<string | null>(null)
  const [photoLabel, setPhotoLabel] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [success, setSuccess] = useState<{ reference: string; id: string } | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all')

  const pointById = useMemo(() => new Map(state.points.map((p) => [p.id, p])), [state.points])
  const myReports = useMemo(
    () => state.reports.filter((r) => r.residentId === currentUser?.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [state.reports, currentUser],
  )
  const myLedger = useMemo(
    () => (currentUser ? state.ledger.filter((l) => l.residentId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []),
    [state.ledger, currentUser],
  )
  const balance = currentUser ? ledgerBalance(state.ledger, currentUser.id) : 0
  const awaitingCount = myReports.filter((r) => ['submitted', 'under_review', 'needs_manual_review'].includes(r.status)).length
  const verifiedCount = myReports.filter((r) => r.status === 'verified').length

  const nearbyPoints = useMemo(
    () => state.points
      .map((p) => ({ point: p, dist: p.latitude !== null && p.longitude !== null ? km(lat, lng, p.latitude, p.longitude) : 999 }))
      .filter((x) => x.dist <= 1.5)
      .sort((a, b) => a.dist - b.dist),
    [state.points, lat, lng],
  )

  const pickLocation = (nLat: number, nLng: number) => {
    setLat(nLat); setLng(nLng); setPicked(true)
    const nearest = state.points
      .map((p) => ({ p, d: p.latitude !== null && p.longitude !== null ? km(nLat, nLng, p.latitude, p.longitude) : 999 }))
      .sort((a, b) => a.d - b.d)[0]
    setPointId(nearest && nearest.d <= 0.35 ? nearest.p.id : null)
    setErrors((e) => ({ ...e, location: '' }))
  }

  const useMyArea = () => {
    const u = currentUser
    if (u && u.latitude !== null && u.longitude !== null) { pickLocation(u.latitude, u.longitude); setLandmark((v) => v || 'Near my saved demo home neighbourhood'); return }
    pickLocation(DEFAULT_LAT, DEFAULT_LNG)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const photo = await readPhoto(file)
      setPhotoLabel(photo.label); setPhotoDataUrl(photo.dataUrl)
      setErrors((e) => ({ ...e, photo: '' }))
    } catch (err) {
      setErrors((e) => ({ ...e, photo: err instanceof Error ? err.message : 'Could not read that image.' }))
    }
  }

  const useDemoPhoto = (label: string, type: ReportType) => {
    setPhotoLabel(label); setPhotoDataUrl(null); setReportType(type)
    setErrors((e) => ({ ...e, photo: '' }))
  }

  const resetForm = () => {
    setDescription(''); setLandmark(''); setPicked(false); setPointId(null); setPhotoLabel(''); setPhotoDataUrl(null); setConsent(false); setErrors({}); setPicked(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const submit = () => {
    const e: Record<string, string> = {}
    if (!photoLabel) e.photo = 'Add a photo of the waste issue (upload or demo photo).'
    if (!picked) e.location = 'Tap the map to drop the report pin, or use “Use my demo neighbourhood”.'
    if (description.trim().length < 12) e.description = 'Describe what you can see in at least 12 characters.'
    if (landmark.trim().length < 4) e.landmark = 'Add a landmark, street or sector so the officer can find the spot.'
    if (!consent) e.consent = 'Please confirm this is your own photo or a labelled demo photo and the details are accurate.'
    setErrors(e)
    if (Object.keys(e).length) return
    const result = submitReport({
      reportType, description: description.trim(), addressOrLandmark: landmark.trim(), latitude: lat, longitude: lng,
      collectionPointId: pointId, photoLabel, photoDataUrl,
    })
    if (!result.ok) { toast('danger', 'Report not submitted', result.error); return }
    const created = state.reports.find((r) => r.id === result.reportId)
    setSuccess({ reference: created?.reference ?? 'New report', id: result.reportId })
    toast('success', 'Report submitted — awaiting verification', 'Zero points for now. Points are added only if an officer verifies the report.')
    resetForm()
  }

  const reportMarkers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = []
    nearbyPoints.forEach(({ point, dist }) => {
      if (point.latitude === null || point.longitude === null) return
      list.push({ id: `near-${point.id}`, lat: point.latitude, lng: point.longitude, kind: 'point', tone: 'slate', label: point.name, sublabel: `${fmtNumber(dist, 2)} km from pin`, selected: pointId === point.id, glyph: undefined })
    })
    if (picked) list.push({ id: 'picked', lat, lng, kind: 'point', tone: 'teal', label: 'Report location (your pin)', sublabel: `${lat.toFixed(4)}, ${lng.toFixed(4)} · demo coordinates only`, selected: true })
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearbyPoints, picked, lat, lng, pointId])

  const activeReports = myReports.filter((r) => {
    if (statusFilter === 'pending') return ['submitted', 'under_review', 'needs_manual_review'].includes(r.status)
    if (statusFilter === 'verified') return r.status === 'verified'
    if (statusFilter === 'rejected') return r.status === 'rejected' || r.status === 'withdrawn'
    return true
  })

  const detail = detailId ? state.reports.find((r) => r.id === detailId) ?? null : null
  const verificationTrail = (report: CitizenReport) => state.verifications.filter((v) => v.reportId === report.id).sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))
  const ledgerFor = (report: CitizenReport) => state.ledger.filter((l) => l.reportId === report.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const previewReport = { reportType, photoLabel: photoLabel || 'No photo selected', photoDataUrl }

  return (
    <>
      <header className="page-header">
        <div className="page-header-copy">
          <div className="eyebrow">Module 06 · Citizen Reporting</div>
          <div className="page-title-row"><h1>Citizen Reporting</h1></div>
          <p>Photograph a waste problem, describe it and drop a pin. A new report stays <strong>Submitted · Awaiting verification</strong>, earns <strong>zero points</strong> and does not change collection priority until an authorised officer verifies it.</p>
        </div>
        <div className="page-actions"><DemoDataTag /><Button variant={tab === 'mine' ? 'secondary' : 'primary'} icon={<Camera size={16} />} onClick={() => setTab('new')}>New report</Button></div>
      </header>

      {!canSubmit ? <div className="mb-4"><InlineNotice tone="warning" title="Resident sign-in needed to submit">You can browse this screen, but submitting a report needs a resident account. Switch to the Citizen demo role (Ayesha Khan) from the user menu to submit a report.</InlineNotice></div> : null}

      <div className="kpi-grid citizen-kpis">
        <div className="kpi-card kpi-teal"><div className="kpi-top"><span className="kpi-label">My sample points</span><span className="kpi-icon"><Star size={16} /></span></div><div className="kpi-value">{fmtNumber(balance)}</div><div className="kpi-hint">Derived from the ledger · {myLedger.filter((l) => l.entryType === 'award').length} award(s), {myLedger.filter((l) => l.entryType === 'reversal').length} reversal(s)</div></div>
        <div className="kpi-card kpi-amber"><div className="kpi-top"><span className="kpi-label">Awaiting verification</span><span className="kpi-icon"><Clock3 size={16} /></span></div><div className="kpi-value">{awaitingCount}</div><div className="kpi-hint">These reports earn 0 points and do not affect priority</div></div>
        <div className="kpi-card kpi-blue"><div className="kpi-top"><span className="kpi-label">Verified reports</span><span className="kpi-icon"><ShieldCheck size={16} /></span></div><div className="kpi-value">{verifiedCount}</div><div className="kpi-hint">Each verified report awards {state.policy.awardPoints} sample points once</div></div>
        <div className="kpi-card kpi-slate"><div className="kpi-top"><span className="kpi-label">Reports submitted</span><span className="kpi-icon"><Camera size={16} /></span></div><div className="kpi-value">{myReports.length}</div><div className="kpi-hint">Demo records for this account</div></div>
      </div>

      <div className="filter-bar">
        <Segmented value={tab} onChange={setTab} ariaLabel="Citizen reporting view" options={[{ value: 'new', label: 'Report an issue' }, { value: 'mine', label: 'My reports', count: myReports.length }]} />
        {tab === 'mine' ? (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter my reports by status">
            <option value="all">All statuses</option><option value="pending">Awaiting / in review</option><option value="verified">Verified</option><option value="rejected">Rejected / revoked</option>
          </select>
        ) : <span className="filter-count">Frontend demo · no backend or WhatsApp integration</span>}
      </div>

      {tab === 'new' ? (
        <div className="report-grid">
          <Card className="report-form-card">
            {success ? (
              <div className="report-success" role="status">
                <span className="report-success-icon"><CheckCircle2 size={28} /></span>
                <h2>Report submitted — awaiting verification</h2>
                <p><strong>{success.reference}</strong> is now marked <strong>Submitted · Awaiting verification</strong>. An officer will review the photo, location and description.</p>
                <ul>
                  <li><strong>0 points</strong> awarded so far. Points are added only if the report is verified.</li>
                  <li>It does <strong>not</strong> affect the priority of any collection point yet.</li>
                  <li>If a verified report is later revoked, the award is reversed with a negative ledger entry — the original award is kept for transparency.</li>
                </ul>
                <div className="row row-wrap gap-2">
                  <Button variant="primary" icon={<CheckCircle2 size={15} />} onClick={() => { setTab('mine'); setDetailId(success.id) }}>View my report</Button>
                  <Button variant="secondary" onClick={() => setSuccess(null)}>Submit another report</Button>
                </div>
              </div>
            ) : (
              <>
                <div className="report-step-head"><span>1</span><div><strong>Photo of the waste issue</strong><small>A clear photo helps the officer verify. Images stay in this browser only.</small></div></div>
                {photoLabel ? (
                  <div className="report-photo-preview">
                    <DemoPhoto report={previewReport} />
                    <div className="row row-between gap-2 mt-2"><span className="helper-text" style={{ margin: 0 }}>{photoLabel} · {photoDataUrl ? 'local upload preview (compressed)' : 'labelled demo illustration'}</span><Button variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => { setPhotoLabel(''); setPhotoDataUrl(null); if (fileRef.current) fileRef.current.value = '' }}>Remove</Button></div>
                  </div>
                ) : (
                  <button type="button" className="upload-drop" onClick={() => fileRef.current?.click()}>
                    <ImageUp size={24} /><strong>Tap to add a photo</strong><span>JPG, PNG or WebP up to 8 MB — resized locally, never uploaded</span>
                  </button>
                )}
                <input ref={fileRef} id="report-photo" type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
                <div className="row row-wrap gap-2 mt-2">
                  <Button variant="secondary" size="sm" icon={<Camera size={14} />} onClick={() => fileRef.current?.click()}>Choose image file</Button>
                  {DEMO_PHOTOS.map((p) => <button key={p.label} type="button" className="photo-chip" onClick={() => useDemoPhoto(p.label, p.type)}>Demo photo: {humanize(p.type)}</button>)}
                </div>
                {errors.photo ? <div className="field-msg error" role="alert">{errors.photo}</div> : null}

                <div className="report-step-head mt-4"><span>2</span><div><strong>What is the issue?</strong><small>Pick the closest issue type and describe what you can see.</small></div></div>
                <div className="form-grid">
                  <Field label="Issue type" htmlFor="rp-type" required>
                    <select id="rp-type" value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)}>
                      {REPORT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                    </select>
                  </Field>
                  <Field label="Nearest landmark / address" htmlFor="rp-landmark" error={errors.landmark} required><input id="rp-landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="e.g. F-8 Markaz, near the main boulevard" /></Field>
                  <Field label="Description" htmlFor="rp-desc" error={errors.description} hint={`${description.trim().length} characters — at least 12.`} className="span-2" required><textarea id="rp-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is the problem, how long has it been there, and is anything blocking collection?" /></Field>
                </div>

                <div className="report-step-head mt-4"><span>3</span><div><strong>Where is it?</strong><small>Tap the map to drop the pin. You can optionally link it to a nearby collection point.</small></div></div>
                <div className="report-map-wrap">
                  <MapCanvas
                    markers={reportMarkers}
                    fitKey={`citizen-${Math.round(lat * 1000)}-${Math.round(lng * 1000)}-${picked}`}
                    height={280}
                    zoom={12}
                    ariaLabel="Map for choosing the report location"
                    onPick={pickLocation}
                  />
                </div>
                <div className="row row-wrap gap-2 mt-2">
                  <Button variant="secondary" size="sm" icon={<MapPin size={14} />} onClick={useMyArea}>Use my demo neighbourhood</Button>
                  <span className="helper-text" style={{ margin: 0 }}>{picked ? `Pin at ${lat.toFixed(4)}, ${lng.toFixed(4)} (demo coordinates)` : 'No pin placed yet — tap the map.'}</span>
                </div>
                {errors.location ? <div className="field-msg error" role="alert">{errors.location}</div> : null}
                <div className="form-grid mt-3">
                  <Field label="Link to a collection point (optional)" htmlFor="rp-point" hint={nearbyPoints.length ? 'Points within 1.5 km of the pin are listed. Pins within 350 m are matched automatically.' : 'No collection point is within 1.5 km of this pin. The report can still be submitted.'}>
                    <select id="rp-point" value={pointId ?? ''} onChange={(e) => setPointId(e.target.value || null)}>
                      <option value="">Not linked to a known point</option>
                      {nearbyPoints.map(({ point, dist }) => <option key={point.id} value={point.id}>{point.name} · {fmtNumber(dist, 2)} km</option>)}
                    </select>
                  </Field>
                  <div className="report-hint-box">
                    <Sparkles size={15} />
                    <span>Unverified reports never raise a point&rsquo;s priority. Only <strong>verified</strong> reports linked to a point are counted by the demo priority heuristic.</span>
                  </div>
                </div>

                <label className="checkbox-row mt-3"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>I confirm this is my own photo (or a clearly labelled demo photo) and the description is accurate. I understand this is a demonstration, not an official CDA complaint.</span></label>
                {errors.consent ? <div className="field-msg error" role="alert">{errors.consent}</div> : null}

                <div className="report-submit-row mt-4">
                  <Button variant="primary" size="lg" icon={<Send size={16} />} disabled={!canSubmit} onClick={submit}>Submit report</Button>
                  <span className="helper-text" style={{ margin: 0 }}>Awards <strong>0 points</strong> until an officer verifies it.</span>
                </div>
              </>
            )}
          </Card>

          <aside className="report-side">
            <Card className="report-side-card">
              <h3><ShieldCheck size={16} /> How review works</h3>
              <ol className="how-list">
                <li><strong>Submitted · Awaiting verification</strong><span>Zero points, no priority impact.</span></li>
                <li><strong>Manual review (optional)</strong><span>An officer may flag duplicates or reused-looking images for a field check.</span></li>
                <li><strong>Verified</strong><span>+{state.policy.awardPoints} sample points, once per report. Verified reports may count toward the point&rsquo;s demo priority.</span></li>
                <li><strong>Rejected</strong><span>No points. The officer&rsquo;s reason appears in My Reports.</span></li>
                <li><strong>Approval revoked</strong><span>A negative ledger entry reverses the award; the original +{state.policy.awardPoints} entry stays visible.</span></li>
              </ol>
            </Card>
            <Card className="report-side-card">
              <h3><MapPin size={16} /> Demo notice</h3>
              <p>This screen is a frontend demonstration. Photos are resized in your browser and stored with demo data in localStorage. Nothing is uploaded, no GPS is accessed and no CDA system receives the report.</p>
            </Card>
          </aside>
        </div>
      ) : (
        <div className="myreports-list">
          {!myReports.length ? <EmptyState icon={<Camera size={22} />} title="No reports yet" message="Use the “Report an issue” tab to submit your first demo report." action={<Button variant="primary" size="sm" onClick={() => setTab('new')}>Report an issue</Button>} /> : null}
          {activeReports.map((r) => {
            const entries = ledgerFor(r)
            const delta = entries.reduce((s, e) => s + e.pointsDelta, 0)
            return (
              <button key={r.id} type="button" className="myreport-card" onClick={() => setDetailId(r.id)}>
                <span className="myreport-thumb"><DemoPhoto report={r} compact /></span>
                <span className="myreport-body">
                  <span className="row row-wrap gap-2"><StatusChip status={r.status} /><span className="mono muted">{r.reference}</span></span>
                  <strong>{TYPE_LABEL[r.reportType]}</strong>
                  <span className="myreport-desc">{r.description}</span>
                  <span className="row row-wrap gap-2 muted"><MapPin size={13} /> {r.addressOrLandmark} · {fmtDateTime(r.submittedAt)}</span>
                </span>
                <span className="myreport-points">
                  {r.status === 'verified' ? <><em className="success-text">+{fmtNumber(delta)} pts</em><small>verified</small></> : r.status === 'rejected' ? <><em className={delta < 0 ? 'danger-text' : ''}>{delta < 0 ? `${fmtNumber(delta)} pts reversed` : '0 pts'}</em><small>not rewarded</small></> : <><em className="amber-text">+0 pts</em><small>until verified</small></>}
                </span>
              </button>
            )
          })}
          {myReports.length && !activeReports.length ? <EmptyState icon={<Camera size={22} />} title="No reports in this filter" message="Choose another status filter to see your reports." /> : null}
        </div>
      )}

      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        eyebrow="My report"
        title={detail ? `${detail.reference} · ${TYPE_LABEL[detail.reportType]}` : ''}
        width="lg"
        footer={detail ? <Button variant="secondary" onClick={() => setDetailId(null)}>Close</Button> : undefined}
      >
        {detail ? (
          <>
            <DemoPhoto report={detail} />
            <div className="drawer-summary mt-3">
              <div className="row row-wrap gap-2"><StatusChip status={detail.status} /><span className="muted mono">{fmtDateTime(detail.submittedAt)}</span></div>
              <p>{detail.description}</p>
            </div>
            {['submitted', 'under_review'].includes(detail.status) ? <div className="mb-3"><InlineNotice tone="warning" title="Awaiting verification — 0 points">This report has not been verified. It earns no points and is excluded from the priority heuristic until an officer approves it.</InlineNotice></div> : null}
            <div className="detail-section">
              <h3>Report details</h3>
              <dl className="data-list">
                <DataRow label="Issue type">{TYPE_LABEL[detail.reportType]}</DataRow>
                <DataRow label="Location">{detail.addressOrLandmark} <span className="muted">· {detail.latitude?.toFixed(4)}, {detail.longitude?.toFixed(4)} (demo)</span></DataRow>
                <DataRow label="Linked collection point">{detail.collectionPointId ? pointById.get(detail.collectionPointId)?.name ?? 'Point not found' : 'Not linked to a known point'}</DataRow>
                <DataRow label="Photo">{detail.photoLabel} · {detail.photoKind === 'upload' ? 'resident upload stored locally' : 'demo illustration fixture'}</DataRow>
                <DataRow label="Automatic flags">{detail.duplicateFlag || detail.imageReuseFlag ? 'Possible duplicate / reused image — sent for manual review. A flag is not proof of fraud.' : 'None raised'}</DataRow>
              </dl>
            </div>
            <div className="detail-section">
              <h3>Review history</h3>
              {verificationTrail(detail).length ? (
                <div className="timeline">
                  {verificationTrail(detail).map((v) => (
                    <div key={v.id} className="timeline-item"><strong><StatusChip status={v.decision} /></strong><span>{v.reason}</span><time>{fmtDateTime(v.reviewedAt)}</time></div>
                  ))}
                </div>
              ) : <p className="helper-text">No review decision has been recorded yet.</p>}
            </div>
            <div className="detail-section">
              <h3>Points impact</h3>
              {ledgerFor(detail).length ? (
                <div className="table-wrap"><table className="data-table compact-table"><thead><tr><th>Entry</th><th>Points</th><th>Reason</th><th>When</th></tr></thead><tbody>
                  {ledgerFor(detail).map((l) => <tr key={l.id}><td><StatusChip label={humanize(l.entryType)} tone={l.pointsDelta >= 0 ? 'green' : 'red'} /></td><td className={l.pointsDelta >= 0 ? 'success-text' : 'danger-text'}><strong>{l.pointsDelta >= 0 ? '+' : ''}{l.pointsDelta}</strong></td><td className="cell-wrap">{l.reason}</td><td className="nowrap">{fmtDateTime(l.createdAt)}</td></tr>)}
                </tbody></table></div>
              ) : <p className="helper-text">{detail.status === 'verified' ? 'This verified report has no ledger entry on this account yet.' : 'No ledger entries: points are awarded only after verification.'}</p>}
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  )
}
