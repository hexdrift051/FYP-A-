import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, CircleDashed, ClipboardList, Info, MapPin, Minus, Send } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { useApp } from '../../store/AppStore'
import type { CollectionPoint, PriorityAssessment, PriorityLevel } from '../../types/domain'
import { PRIORITY_MODEL, priorityLabel } from '../../services/priority-demo'
import { MapCanvas } from '../../components/maps'
import type { MapMarker } from '../../components/maps'
import { Button, Card, DataRow, DemoDataTag, Drawer, EmptyState, InlineNotice, KpiCard, PageHeader, ProgressBar, SearchBox, Segmented, SimulatedTag, StatusChip, cn, humanize } from '../../components/ui'
import { fmtDateTime, fmtNumber } from '../../utils/format'

type Bucket = 'all' | PriorityLevel
type SortKey = 'score_desc' | 'score_asc' | 'days_desc' | 'reports_desc' | 'name_asc'

interface PriorityRow {
  point: CollectionPoint
  assessment: PriorityAssessment | null
  level: PriorityLevel
  score: number | null
}

const LEVEL_TONE: Record<PriorityLevel, 'red' | 'amber' | 'green' | 'slate'> = {
  high: 'red', medium: 'amber', low: 'green', insufficient_data: 'slate',
}

const LEVEL_COLOR: Record<PriorityLevel, string> = {
  high: '#b91c1c', medium: '#b45309', low: '#15803d', insufficient_data: '#64748b',
}

const LEVEL_ICON: Record<PriorityLevel, ReactNode> = {
  high: <AlertTriangle size={13} />, medium: <Minus size={13} />, low: <CheckCircle2 size={13} />, insufficient_data: <CircleDashed size={13} />,
}

function levelGlyph(row: PriorityRow) {
  return row.score === null ? '?' : String(row.score)
}

export default function AiPrioritizationPage() {
  const { state, can } = useApp()
  const navigate = useNavigate()
  const canReview = can('priorities.review')
  const zoneFilter = state.policy.zoneFilter
  const [bucket, setBucket] = useState<Bucket>('all')
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('score_desc')
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null)
  const [drawerPointId, setDrawerPointId] = useState<string | null>(null)

  const areaById = useMemo(() => new Map(state.areas.map((a) => [a.id, a])), [state.areas])
  const zoneById = useMemo(() => new Map(state.zones.map((z) => [z.id, z])), [state.zones])
  const assessmentByPoint = useMemo(() => new Map(state.assessments.map((a) => [a.pointId, a])), [state.assessments])

  /** All active points, scoped by the topbar zone filter. Inactive points are not assessed for dispatch. */
  const scopedRows: PriorityRow[] = useMemo(() => state.points
    .filter((p) => p.operationalStatus !== 'inactive')
    .filter((p) => zoneFilter === 'all' || p.zoneId === zoneFilter)
    .map((point) => {
      const assessment = assessmentByPoint.get(point.id) ?? null
      return {
        point,
        assessment,
        level: assessment?.priorityLevel ?? 'insufficient_data',
        score: assessment?.priorityScore ?? null,
      }
    }), [state.points, zoneFilter, assessmentByPoint])

  const counts = useMemo(() => {
    const c: Record<Bucket, number> = { all: scopedRows.length, high: 0, medium: 0, low: 0, insufficient_data: 0 }
    scopedRows.forEach((r) => { c[r.level] += 1 })
    return c
  }, [scopedRows])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = scopedRows.filter((row) => {
      if (bucket !== 'all' && row.level !== bucket) return false
      if (!q) return true
      const haystack = `${row.point.name} ${row.point.code} ${row.point.addressOrLandmark} ${areaById.get(row.point.areaId ?? '')?.name ?? ''} ${zoneById.get(row.point.zoneId ?? '')?.name ?? ''} ${row.level}`.toLowerCase()
      return haystack.includes(q)
    })
    const nullsLast = (value: number | null) => (value === null ? Number.NEGATIVE_INFINITY : value)
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case 'score_asc': return (a.score === null ? 1 : 0) - (b.score === null ? 1 : 0) || (a.score ?? 0) - (b.score ?? 0) || a.point.name.localeCompare(b.point.name)
        case 'days_desc': return nullsLast(b.assessment?.daysSinceLastCollection ?? null) - nullsLast(a.assessment?.daysSinceLastCollection ?? null)
        case 'reports_desc': return (b.assessment?.verifiedReportCount ?? 0) - (a.assessment?.verifiedReportCount ?? 0) || nullsLast(b.score) - nullsLast(a.score)
        case 'name_asc': return a.point.name.localeCompare(b.point.name)
        default: return nullsLast(b.score) - nullsLast(a.score) || a.point.name.localeCompare(b.point.name)
      }
    })
  }, [scopedRows, bucket, query, sortKey, areaById, zoneById])

  const drawerRow = drawerPointId ? scopedRows.find((r) => r.point.id === drawerPointId) ?? null : null
  const drawerAssessment = drawerRow?.assessment ?? null

  const chartData: Array<{ name: string; value: number; color: string }> = [
    { name: 'High', value: counts.high, color: LEVEL_COLOR.high },
    { name: 'Medium', value: counts.medium, color: LEVEL_COLOR.medium },
    { name: 'Low', value: counts.low, color: LEVEL_COLOR.low },
    { name: 'Insufficient', value: counts.insufficient_data, color: LEVEL_COLOR.insufficient_data },
  ]

  const markers: MapMarker[] = rows
    .filter((r) => r.point.latitude !== null && r.point.longitude !== null)
    .map((r) => ({
      id: r.point.id,
      lat: r.point.latitude as number,
      lng: r.point.longitude as number,
      kind: 'point',
      tone: LEVEL_TONE[r.level],
      glyph: levelGlyph(r),
      label: `${r.point.name} · ${r.score === null ? 'Insufficient data' : `${r.score} / 100`}`,
      sublabel: r.assessment
        ? `${priorityLabel(r.level)} · ${r.assessment.daysSinceLastCollection === null ? 'no pickup history' : `${r.assessment.daysSinceLastCollection.toFixed(1)} days since pickup`} · ${r.assessment.verifiedReportCount} verified report(s)`
        : 'No assessment on record',
      statusLabel: r.assessment?.explanation ?? 'No assessment on record',
      selected: selectedPointId === r.point.id,
      onSelect: () => { setSelectedPointId(r.point.id); setDrawerPointId(r.point.id) },
    }))

  const selectedRow = selectedPointId ? rows.find((r) => r.point.id === selectedPointId) ?? null : null
  const focus = selectedRow && selectedRow.point.latitude !== null && selectedRow.point.longitude !== null
    ? { lat: selectedRow.point.latitude, lng: selectedRow.point.longitude, zoom: 14 }
    : null

  const highPriorityIds = scopedRows.filter((r) => r.level === 'high').map((r) => r.point.id)
  const handoff = (pointIds: string[]) => navigate('/task-assignment', { state: { pointIds } })

  const openRow = (row: PriorityRow) => {
    setSelectedPointId(row.point.id)
    setDrawerPointId(row.point.id)
  }

  return (
    <>
      <PageHeader
        eyebrow="Module 12 · AI Prioritization"
        title="AI Prioritization"
        description={`Transparent priority estimate for active collection points — ${PRIORITY_MODEL.label}. A configurable frontend demo heuristic ranks points using collection history, days since last pickup, pickup frequency, verified resident reports and location context. No trained model, no API and no sensor fill readings are connected.`}
        actions={<><DemoDataTag /><SimulatedTag>{PRIORITY_MODEL.label}</SimulatedTag></>}
      />

      {!canReview ? <div className="mb-4"><InlineNotice tone="info" title="Read-only demo view">Your demo role can review the estimate and its explanations. Preparing tasks from prioritised points is done by a supervisor or administrator in Task Assignment.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="High priority" value={counts.high} hint="Score 60–100 · plan soon" tone="red" icon={<AlertTriangle size={16} />} />
        <KpiCard label="Medium priority" value={counts.medium} hint="Score 38–59 · routine attention" tone="amber" icon={<Minus size={16} />} />
        <KpiCard label="Low priority" value={counts.low} hint="Score below 38 · recent pickup" tone="teal" icon={<CheckCircle2 size={16} />} />
        <KpiCard label="Insufficient data" value={counts.insufficient_data} hint="No score is forced without usable evidence" tone="slate" icon={<CircleDashed size={16} />} />
      </div>

      <Card className="priority-banner mb-4">
        <div className="priority-banner-icon"><Info size={18} /></div>
        <div>
          <strong>{PRIORITY_MODEL.label}</strong>
          <p>Only <b>verified</b> resident reports from the last {PRIORITY_MODEL.reportWindowDays} days count. Reports awaiting verification, flagged or rejected are excluded, so a new unverified report never changes priority. Container fill percentages are not estimated and no sensor data exists in this demo. Model <code>{PRIORITY_MODEL.name}</code> v{PRIORITY_MODEL.version}.</p>
        </div>
      </Card>

      <div className="priority-toolbar">
        <Segmented<Bucket>
          ariaLabel="Filter by priority level"
          value={bucket}
          onChange={setBucket}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'high', label: 'High', count: counts.high },
            { value: 'medium', label: 'Medium', count: counts.medium },
            { value: 'low', label: 'Low', count: counts.low },
            { value: 'insufficient_data', label: 'Insufficient data', count: counts.insufficient_data },
          ]}
        />
        <div className="priority-toolbar-right">
          <SearchBox value={query} onChange={setQuery} placeholder="Search point, code, sector, zone…" ariaLabel="Search prioritised collection points" />
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} aria-label="Sort priority list" className="control">
            <option value="score_desc">Highest score first</option>
            <option value="score_asc">Lowest score first</option>
            <option value="days_desc">Longest since pickup</option>
            <option value="reports_desc">Most verified reports</option>
            <option value="name_asc">Point name A–Z</option>
          </select>
        </div>
      </div>

      {zoneFilter !== 'all' ? <div className="mb-3"><InlineNotice tone="neutral">Zone filter active: showing points in {zoneById.get(zoneFilter)?.name ?? 'the selected zone'}. Change it in the topbar to see other zones.</InlineNotice></div> : null}

      <div className="priority-grid">
        <Card>
          <div className="row row-between gap-2 row-wrap mb-2">
            <div><h3 style={{ margin: 0, fontSize: 15 }}>Priority list</h3><span className="helper-text" style={{ margin: 0 }}>{rows.length} of {scopedRows.length} active points · refreshed {fmtDateTime(state.assessments[0]?.assessedAt)}</span></div>
            <Button variant="primary" size="sm" icon={<Send size={14} />} disabled={!highPriorityIds.length || !canReview} onClick={() => handoff(highPriorityIds)}>Send {highPriorityIds.length || 0} high-priority point(s) to Task Assignment</Button>
          </div>

          <div className="table-wrap">
            <table className="data-table priority-table">
              <thead>
                <tr>
                  <th>Collection point</th>
                  <th>Priority estimate</th>
                  <th>Days since pickup</th>
                  <th>Pickups (14d)</th>
                  <th>Verified reports (14d)</th>
                  <th>Data completeness</th>
                  <th><span className="sr-only">Explain</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const a = row.assessment
                  const selected = selectedPointId === row.point.id
                  return (
                    <tr key={row.point.id} className={cn('clickable', selected && 'selected')} onClick={() => openRow(row)}>
                      <td>
                        <span className="cell-strong">
                          <strong>{row.point.name}</strong>
                          <small>{row.point.code} · {areaById.get(row.point.areaId ?? '')?.name ?? 'No area'} · {zoneById.get(row.point.zoneId ?? '')?.name ?? 'No zone'}</small>
                        </span>
                      </td>
                      <td>
                        <span className="priority-score-cell">
                          <span className={cn('priority-score-badge', `level-${row.level}`)}>{row.score === null ? '—' : row.score}</span>
                          <StatusChip status={row.level} label={priorityLabel(row.level)} icon={LEVEL_ICON[row.level]} />
                        </span>
                      </td>
                      <td>{a?.daysSinceLastCollection === null || a?.daysSinceLastCollection === undefined ? <span className="muted">No pickup on record</span> : `${a.daysSinceLastCollection.toFixed(1)} days`}</td>
                      <td>{a?.collectionFrequencyIndicator === null || a?.collectionFrequencyIndicator === undefined ? <span className="muted">No history</span> : a.collectionFrequencyIndicator}</td>
                      <td>{a ? a.verifiedReportCount : '—'}</td>
                      <td>
                        {a ? <div className="priority-complete"><ProgressBar value={a.dataCompleteness} tone={a.dataCompleteness >= 90 ? 'teal' : 'amber'} label={`Data completeness ${a.dataCompleteness}%`} /><span>{a.dataCompleteness}%</span></div> : <span className="muted">—</span>}
                      </td>
                      <td><button type="button" className="text-btn" onClick={(e) => { e.stopPropagation(); openRow(row) }}>Why?</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!rows.length ? <div className="table-empty"><EmptyState icon={<ClipboardList size={22} />} title="No collection points match" message="Clear the search or choose a different priority bucket to see estimates." /></div> : null}
          </div>
          <p className="helper-text">Scores are demonstration estimates on a 0–100 scale and must not be treated as official CDA priorities. Rows with insufficient evidence show no score rather than a forced number.</p>
        </Card>

        <div className="priority-side">
          <Card>
            <div className="row row-between gap-2 mb-2"><h3 style={{ margin: 0, fontSize: 15 }}>Priority map</h3><span className="muted">Marker = score or ?</span></div>
            <MapCanvas
              markers={markers}
              focus={focus}
              fitKey={`priority-${zoneFilter}-${bucket}-${query}`}
              height={330}
              ariaLabel="Map of collection points toned by simulated priority estimate"
            />
            <div className="priority-map-legend">
              {(['high', 'medium', 'low', 'insufficient_data'] as PriorityLevel[]).map((level) => <span key={level}><i className={`legend-dot level-${level}`} />{priorityLabel(level)}</span>)}
            </div>
            <p className="helper-text">Select a marker or a table row to open the explanation. Colours are UI-only demo cues.</p>
          </Card>

          <Card className="mt-4">
            <div className="row row-between gap-2 mb-1"><h3 style={{ margin: 0, fontSize: 15 }}>Priority distribution</h3><BarChart3 size={16} /></div>
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8e3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10.5 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <RTooltip />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>{chartData.map((c) => <Cell key={c.name} fill={c.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="helper-text">Active points in the current zone scope. Counts update when reports are verified or collection outcomes are recorded.</p>
          </Card>

          <Card className="mt-4">
            <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>What the estimate uses</h3>
            <ul className="priority-use-list">
              <li><strong>Time since last pickup</strong><span>Days since the last completed collection or recorded last-pickup date.</span></li>
              <li><strong>Collection frequency</strong><span>Completed pickups in the last {PRIORITY_MODEL.reportWindowDays} days.</span></li>
              <li><strong>Verified resident reports only</strong><span>Unverified, flagged and rejected reports do not contribute.</span></li>
              <li><strong>Location &amp; context</strong><span>Point type (for example open-dumping hotspot) and operational status.</span></li>
            </ul>
            <InlineNotice tone="neutral">No sensor fill percentage is shown or inferred. Container capacities are stored separately and are never used as a fill reading.</InlineNotice>
          </Card>
        </div>
      </div>

      <Drawer
        open={Boolean(drawerRow)}
        onClose={() => setDrawerPointId(null)}
        eyebrow="Priority explanation"
        title={drawerRow ? drawerRow.point.name : ''}
        width="md"
        footer={drawerRow ? (
          <>
            <Button variant="secondary" onClick={() => setDrawerPointId(null)}>Close</Button>
            <Button variant="primary" icon={<ArrowRight size={15} />} disabled={drawerRow.level === 'insufficient_data' || !canReview} onClick={() => handoff([drawerRow.point.id])}>Plan task for this point</Button>
          </>
        ) : null}
      >
        {drawerRow && drawerAssessment ? (
          <>
            <div className="priority-drawer-head">
              <div className={cn('priority-score-badge priority-score-lg', `level-${drawerRow.level}`)}>{drawerRow.score === null ? '—' : drawerRow.score}<small>/ 100</small></div>
              <div>
                <div className="row row-wrap gap-2"><StatusChip status={drawerRow.level} label={priorityLabel(drawerRow.level)} icon={LEVEL_ICON[drawerRow.level]} /><SimulatedTag>{PRIORITY_MODEL.label}</SimulatedTag></div>
                <p>{drawerAssessment.conditionSummary}</p>
                <small className="muted">{drawerRow.point.code} · {areaById.get(drawerRow.point.areaId ?? '')?.name ?? 'No area'} · {zoneById.get(drawerRow.point.zoneId ?? '')?.name ?? 'No zone'} · {humanize(drawerRow.point.pointType)}</small>
              </div>
            </div>

            <div className="priority-explain-box">
              <h3>Why this score</h3>
              <p>{drawerAssessment.explanation}</p>
            </div>

            <div className="detail-section">
              <h3>Factor contributions</h3>
              <div className="factor-list">
                {drawerAssessment.factors.map((factor, index) => (
                  <div key={`${factor.label}-${index}`} className="factor-row">
                    <div className="row row-between gap-2"><strong>{factor.label}</strong><span className={cn('factor-points', factor.contribution === 0 && 'zero')}>+{fmtNumber(factor.contribution)} pts</span></div>
                    <div className="factor-bar"><span style={{ width: `${Math.min(100, (factor.contribution / 45) * 100)}%` }} /></div>
                    <p>{factor.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="detail-section">
              <h3>Assessment inputs</h3>
              <dl className="data-list">
                <DataRow label="Days since last pickup">{drawerAssessment.daysSinceLastCollection === null ? 'No completed pickup on record' : `${drawerAssessment.daysSinceLastCollection.toFixed(1)} days`}</DataRow>
                <DataRow label="Completed pickups (14d)">{drawerAssessment.collectionFrequencyIndicator === null ? 'No collection history records' : drawerAssessment.collectionFrequencyIndicator}</DataRow>
                <DataRow label="Verified reports (14d)">{drawerAssessment.verifiedReportCount}</DataRow>
                <DataRow label="Data completeness"><span className="priority-complete"><ProgressBar value={drawerAssessment.dataCompleteness} tone={drawerAssessment.dataCompleteness >= 90 ? 'teal' : 'amber'} label="Data completeness" /><span>{drawerAssessment.dataCompleteness}%</span></span></DataRow>
                <DataRow label="Model">{drawerAssessment.modelName} v{drawerAssessment.modelVersion} (frontend demo heuristic)</DataRow>
                <DataRow label="Assessed at">{fmtDateTime(drawerAssessment.assessedAt)}</DataRow>
              </dl>
            </div>

            <div className="detail-section">
              <InlineNotice tone="warning" title="Simulated priority estimate — model/API not connected">This is a transparent rule-based demonstration, not a trained AI model or official prioritisation. Unverified reports are excluded. No sensor fill levels are used or estimated. Scores update as reports are verified and collection outcomes are recorded.</InlineNotice>
            </div>

            {drawerRow.level === 'insufficient_data' ? <p className="helper-text">This point cannot be sent for task planning until a completed collection or verified report provides usable evidence. Check the point at {drawerRow.point.latitude?.toFixed(4)}, {drawerRow.point.longitude?.toFixed(4)} in the field or record a collection outcome first.</p> : null}
            <p className="helper-text"><MapPin size={12} style={{ display: 'inline', verticalAlign: '-2px' }} /> Location context uses the point’s demo coordinates ({drawerRow.point.latitude?.toFixed(4)}, {drawerRow.point.longitude?.toFixed(4)}) and sector mapping; zone colours and mappings are UI/demo-only and require CDA confirmation.</p>
          </>
        ) : drawerRow ? (
          <EmptyState icon={<Info size={22} />} title="No assessment on record" message="This collection point has no simulated priority estimate yet. Reset demo data or record collection activity to refresh assessments." />
        ) : null}
      </Drawer>
    </>
  )
}
