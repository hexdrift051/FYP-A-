import React, { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, MapPin, PlayCircle, Search, Truck, XCircle } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { useApp } from '../../store/AppStore'
import type { CollectionRecord, TaskStop } from '../../types/domain'
import { MapCanvas, routeToneForStop } from '../../components/maps'
import type { MapMarker, MapRoute } from '../../components/maps'
import { Button, Card, DemoDataTag, EmptyState, Field, InlineNotice, KpiCard, PageHeader, SearchBox, SimulatedTag, StatusChip, cn, humanize } from '../../components/ui'
import { fmtDateTime, fmtLoad, fmtNumber, fmtTime } from '../../utils/format'

type Outcome = 'completed' | 'incomplete' | 'missed'

interface OutcomeDraft {
  stopId: string
  outcome: Outcome
  notes: string
  proof: string
}

const TODAY = '2026-12-26'

export default function CollectionMonitoringPage() {
  const { state, currentUser, isPreviewAll, can, startRoute, recordStopOutcome, toast } = useApp()
  const driverProfile = useMemo(() => state.drivers.find((d) => d.userId === currentUser?.id) ?? null, [state.drivers, currentUser])
  const driverOnly = currentUser?.role === 'driver' && !isPreviewAll
  const zoneFilter = state.policy.zoneFilter
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<OutcomeDraft | null>(null)
  const [error, setError] = useState('')
  const [historyQuery, setHistoryQuery] = useState('')
  const [outcomeFilter, setOutcomeFilter] = useState('all')

  const taskById = useMemo(() => new Map(state.tasks.map((t) => [t.id, t])), [state.tasks])
  const truckById = useMemo(() => new Map(state.trucks.map((t) => [t.id, t])), [state.trucks])
  const driverById = useMemo(() => new Map(state.drivers.map((d) => [d.id, d])), [state.drivers])
  const userById = useMemo(() => new Map(state.users.map((u) => [u.id, u])), [state.users])
  const pointById = useMemo(() => new Map(state.points.map((p) => [p.id, p])), [state.points])
  const facilityById = useMemo(() => new Map(state.facilities.map((f) => [f.id, f])), [state.facilities])
  const taskStopById = useMemo(() => new Map(state.taskStops.map((s) => [s.id, s])), [state.taskStops])

  const activeRoutes = useMemo(() => {
    return state.routePlans
      .filter((r) => ['assigned', 'in_progress'].includes(r.routeStatus))
      .map((route) => ({ route, asg: state.assignments.find((a) => a.id === route.assignmentId), task: taskById.get(route.taskId) }))
      .filter((row) => {
        if (!row.asg || !row.task) return false
        if (driverOnly) return driverProfile?.id === row.asg.driverId
        if (zoneFilter !== 'all') return row.task.zoneId === zoneFilter
        return true
      })
      .sort((a, b) => b.route.generatedAt.localeCompare(a.route.generatedAt))
  }, [state.routePlans, state.assignments, taskById, driverOnly, driverProfile, zoneFilter])

  useEffect(() => {
    if (selectedId && activeRoutes.some((r) => r.route.id === selectedId)) return
    setSelectedId(activeRoutes[0]?.route.id ?? null)
  }, [activeRoutes, selectedId])

  const active = activeRoutes.find((r) => r.route.id === selectedId) ?? null
  const isAssignedDriver = Boolean(active?.asg && driverProfile && active.asg.driverId === driverProfile.id)
  const canStart = Boolean(active && (isAssignedDriver || (isPreviewAll && can('routes.manage'))))
  const stops: TaskStop[] = active?.task
    ? state.taskStops.filter((s) => s.taskId === active.task!.id).sort((a, b) => (a.stopSequence ?? 99) - (b.stopSequence ?? 99))
    : []

  /* --------------------------------- map data -------------------------------- */
  const markers: MapMarker[] = []
  const routes: MapRoute[] = []
  if (active) {
    const { route, asg, task } = active
    if (route.startLatitude !== null && route.startLongitude !== null) {
      markers.push({ id: 'start', lat: route.startLatitude, lng: route.startLongitude, kind: 'start', tone: 'teal', label: 'Route start', sublabel: route.startLocationLabel, glyph: 'S' })
    }
    const ordered = [...route.stops].sort((a, b) => a.sequenceNumber - b.sequenceNumber)
    const line: [number, number][] = []
    if (route.startLatitude !== null && route.startLongitude !== null) line.push([route.startLatitude, route.startLongitude])
    ordered.forEach((rs) => {
      if (rs.latitude === null || rs.longitude === null) return
      const ts = rs.taskStopId ? taskStopById.get(rs.taskStopId) : null
      line.push([rs.latitude, rs.longitude])
      if (rs.stopType === 'collection') {
        markers.push({
          id: rs.id, lat: rs.latitude, lng: rs.longitude, kind: 'stop', tone: routeToneForStop(ts?.stopStatus ?? rs.stopStatus), glyph: String(rs.sequenceNumber),
          label: `${rs.sequenceNumber}. ${rs.label}`,
          sublabel: ts ? `Expected load ${fmtLoad(ts.expectedLoadValue, ts.expectedLoadUnit)}${ts.delayFlag ? ' · delay / exception flagged' : ''}` : rs.label,
          statusLabel: `${humanize(ts?.stopStatus ?? rs.stopStatus)}${ts?.delayFlag ? ' · delay flagged' : ''}`,
        })
      } else if (rs.stopType === 'landfill') {
        markers.push({ id: rs.id, lat: rs.latitude, lng: rs.longitude, kind: 'landfill', tone: 'slate', label: rs.label, sublabel: 'Final destination · facility typed landfill', statusLabel: humanize(rs.stopStatus) })
      } else {
        markers.push({ id: rs.id, lat: rs.latitude, lng: rs.longitude, kind: 'facility', tone: 'violet', label: rs.label, sublabel: 'Optional intermediate transfer station', statusLabel: humanize(rs.stopStatus) })
      }
    })
    if (line.length > 1) routes.push({ id: `main-${route.id}`, positions: line, tone: 'teal' })
    const truck = truckById.get(asg?.truckId ?? '')
    if (truck && truck.currentLatitude !== null && truck.currentLongitude !== null) {
      if (line.length) routes.push({ id: `landfill-${route.id}`, positions: [[truck.currentLatitude, truck.currentLongitude], line[line.length - 1]], tone: 'slate', dashed: true })
      markers.push({ id: 'truck', lat: truck.currentLatitude, lng: truck.currentLongitude, kind: 'truck', tone: 'dark', label: `${truck.vehicleCode} last demo position`, sublabel: 'DEMO TELEMETRY · illustrative only, no GPS device connected', statusLabel: truck.speedKmh !== null ? `${truck.speedKmh} km/h (demo)` : 'No demo speed' })
    }
    void task
  }

  /* ------------------------------- outcome actions ----------------------------- */
  const beginOutcome = (stop: TaskStop, outcome: Outcome) => {
    setError('')
    setDraft({ stopId: stop.id, outcome, notes: '', proof: '' })
  }

  const saveOutcome = () => {
    if (!draft) return
    setError('')
    if (draft.outcome !== 'completed' && !draft.notes.trim()) {
      setError(draft.outcome === 'incomplete' ? 'Add a short note explaining what was left behind.' : 'Add a short note explaining why the stop was missed.')
      return
    }
    const result = recordStopOutcome(draft.stopId, draft.outcome, draft.notes.trim(), draft.proof.trim() || null)
    if (!result.ok) { setError(result.error); return }
    const stop = taskStopById.get(draft.stopId)
    toast('success', draft.outcome === 'completed' ? 'Stop marked completed' : draft.outcome === 'incomplete' ? 'Incomplete collection recorded' : 'Missed stop recorded',
      `${pointById.get(stop?.pointId ?? '')?.name ?? 'Stop'} · status text and map marker updated.${draft.outcome !== 'completed' ? ' Delay / exception flag is shown separately from progress.' : ''}`)
    setDraft(null)
  }

  const beginRoute = () => {
    if (!active) return
    const result = startRoute(active.route.id)
    if (!result.ok) { toast('danger', 'Could not start route', result.error); return }
    toast('success', 'Route started', 'Record each stop as Completed, Incomplete or Missed. Incomplete and Missed need a short note.')
  }

  /* -------------------------------- history data ------------------------------ */
  const scopedRecords = useMemo(() => {
    return state.collectionRecords.filter((r) => {
      if (driverOnly && driverProfile) return r.driverId === driverProfile.id
      if (!driverOnly && zoneFilter !== 'all') return taskById.get(r.taskId)?.zoneId === zoneFilter
      return true
    }).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
  }, [state.collectionRecords, driverOnly, driverProfile, zoneFilter, taskById])

  const historyRows = scopedRecords.filter((r) => {
    if (outcomeFilter !== 'all' && r.outcome !== outcomeFilter) return false
    const q = historyQuery.trim().toLowerCase()
    if (!q) return true
    const p = pointById.get(r.pointId)
    const t = truckById.get(r.truckId)
    return `${p?.name ?? ''} ${p?.code ?? ''} ${t?.vehicleCode ?? ''} ${r.notes ?? ''} ${r.outcome}`.toLowerCase().includes(q)
  })

  const todayRecords = scopedRecords.filter((r) => r.recordedAt.startsWith(TODAY))
  const doneCount = todayRecords.filter((r) => r.outcome === 'completed').length
  const incompleteCount = todayRecords.filter((r) => r.outcome === 'incomplete').length
  const missedCount = todayRecords.filter((r) => r.outcome === 'missed').length
  const chartData = [
    { name: 'Completed', value: doneCount, color: '#15803d' },
    { name: 'Incomplete', value: incompleteCount, color: '#b45309' },
    { name: 'Missed', value: missedCount, color: '#b91c1c' },
  ]

  const delayFlagged = (rec: CollectionRecord) => taskStopById.get(rec.taskStopId)?.delayFlag ?? rec.outcome !== 'completed'

  return (
    <>
      <PageHeader
        eyebrow="Module 09 · Collection Monitoring"
        title="Collection Monitoring"
        description={`Demo command view of dispatched routes and driver stop outcomes. Operational day start: ${state.policy.dayStartTime} (configurable demo policy). ${driverOnly ? 'As the assigned driver you see only your own routes; start your route and record each stop.' : 'Supervisors, officers and administrators see all routes in scope.'} Vehicle positions are illustrative DEMO TELEMETRY — no GPS or tracking device is connected.`}
        actions={<><DemoDataTag /><SimulatedTag>Demo telemetry</SimulatedTag></>}
      />

      {zoneFilter !== 'all' && !driverOnly ? <div className="mb-4"><InlineNotice tone="neutral">Zone filter active: routes and history are limited to tasks in {state.zones.find((z) => z.id === zoneFilter)?.name ?? 'the selected zone'}.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="Active routes in scope" value={activeRoutes.length} hint="Dispatched or in-progress routes" icon={<Truck size={16} />} />
        <KpiCard label="Completed stops today" value={doneCount} hint="Full waste collection recorded by the driver" tone="teal" icon={<CheckCircle2 size={16} />} />
        <KpiCard label="Incomplete collections" value={incompleteCount} hint="Partial collection — delay/exception flag stays visible" tone="amber" icon={<AlertTriangle size={16} />} />
        <KpiCard label="Missed stops" value={missedCount} hint="No collection or access blocked" tone="red" icon={<XCircle size={16} />} />
      </div>

      <div className="monitor-grid">
        <div className="monitor-routes">
          <Card>
            <div className="row row-between gap-2 mb-2"><h3 style={{ margin: 0, fontSize: 15 }}>{driverOnly ? 'My assigned routes' : 'Active routes'}</h3><span className="telemetry-tag">DEMO TELEMETRY</span></div>
            {activeRoutes.length ? activeRoutes.map(({ route, asg, task }) => {
              const truck = truckById.get(asg!.truckId)
              const driver = driverById.get(asg!.driverId)
              const stopSet = state.taskStops.filter((s) => s.taskId === task!.id)
              const done = stopSet.filter((s) => s.stopStatus === 'completed').length
              return (
                <button key={route.id} type="button" className={cn('monitor-route-item', selectedId === route.id && 'selected')} onClick={() => { setSelectedId(route.id); setDraft(null); setError('') }}>
                  <span className="row row-between gap-2"><strong>{task!.taskReference}</strong><StatusChip status={route.routeStatus} /></span>
                  <span className="muted">{task!.taskTitle}</span>
                  <span className="row row-wrap gap-2 mt-1"><StatusChip label={truck?.vehicleCode ?? 'Truck'} tone="slate" icon={<Truck size={13} />} /><span className="muted">{driver ? userById.get(driver.userId)?.fullName : 'Driver'}</span></span>
                  <span className="monitor-progress-line"><span style={{ width: `${stopSet.length ? (done / stopSet.length) * 100 : 0}%` }} /></span>
                  <span className="muted">{done} of {stopSet.length} stops completed · {route.estimatedDistanceKm ?? '—'} km (illustrative)</span>
                </button>
              )
            }) : <EmptyState icon={<Truck size={22} />} title="No active routes" message={driverOnly ? 'You have no dispatched route assigned right now. A supervisor must allocate a task and dispatch its route.' : 'No route is currently dispatched or in progress. Prepare one in Route Optimization.'} />}
          </Card>

          <Card className="mt-4">
            <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Today&rsquo;s outcomes</h3>
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8e3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <RTooltip />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>{chartData.map((c) => <Cell key={c.name} fill={c.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="helper-text">Recorded outcomes for {TODAY}, scoped to your view. These are saved driver updates, not sensor readings.</p>
          </Card>
        </div>

        <div className="monitor-main">
          {active ? (
            <Card>
              <div className="row row-between gap-2 row-wrap mb-3">
                <div>
                  <div className="eyebrow">{active.task!.taskReference} · Route version {active.route.versionNumber}</div>
                  <h2 style={{ fontSize: 21, margin: '2px 0 0' }}>{active.task!.taskTitle}</h2>
                </div>
                <div className="row row-wrap gap-2">
                  <StatusChip status={active.route.routeStatus} />
                  <StatusChip status={active.route.capacityCheckStatus} />
                  <StatusChip label={active.route.algorithmLabel.includes('priority') ? 'Illustrative demo heuristic (priority + distance)' : 'Illustrative demo heuristic (distance)'} tone="slate" />
                </div>
              </div>

              <div className="monitor-meta-grid">
                <div><small>DRIVER</small><strong>{driverById.get(active.asg!.driverId) ? userById.get(driverById.get(active.asg!.driverId)!.userId)?.fullName : '—'}</strong><span>{driverProfile?.id === active.asg!.driverId ? 'You are the assigned driver' : 'Only the assigned driver can record outcomes'}</span></div>
                <div><small>TRUCK</small><strong>{truckById.get(active.asg!.truckId)?.vehicleCode ?? '—'} · {truckById.get(active.asg!.truckId)?.capacityValue ?? '—'} {truckById.get(active.asg!.truckId)?.capacityUnit === 'm3' ? 'm³' : ''}</strong><span>Own payload capacity · start: {active.route.startLocationLabel.replace(' (demo start)', '')}</span></div>
                <div><small>PLAN ESTIMATE</small><strong>{active.route.estimatedDistanceKm ?? '—'} km · {active.route.estimatedDurationMinutes ?? '—'} min</strong><span>Haversine demo estimate, not a road-network calculation</span></div>
                <div><small>DEMO TELEMETRY</small><strong>{truckById.get(active.asg!.truckId)?.speedKmh ?? 0} km/h · {fmtNumber(truckById.get(active.asg!.truckId)?.odometerKm)} km</strong><span>Last demo reading {fmtDateTime(truckById.get(active.asg!.truckId)?.lastTelemetryAt)}</span></div>
              </div>

              {active.route.routeStatus === 'assigned' ? (
                <div className="mb-3">
                  <InlineNotice tone="info" title="Route dispatched — not started yet">
                    {isAssignedDriver ? 'Start the route to begin recording stop outcomes. Saved updates persist in this browser and stay in sync with the map markers and status text.' : 'The assigned driver must start this route before stop outcomes can be recorded.'}
                    {canStart ? <div className="mt-2"><Button variant="primary" icon={<PlayCircle size={16} />} onClick={beginRoute}>Start route</Button></div> : null}
                  </InlineNotice>
                </div>
              ) : null}

              <MapCanvas markers={markers} routes={routes} fitKey={`monitor-${active.route.id}-${stops.map((s) => s.stopStatus).join('')}`} height={340} ariaLabel={`Map of route stops and demo truck position for ${active.task!.taskReference}`} />
              <p className="helper-text">Solid line: dispatch order from the truck&rsquo;s assigned start location through collection stops to the final landfill. Dashed line: illustrative link from the truck&rsquo;s last demo position. Markers update as stop outcomes are recorded.</p>

              <div className="monitor-stops">
                <h3>Route stops</h3>
                {stops.map((stop) => {
                  const point = pointById.get(stop.pointId)
                  const record = state.collectionRecords.filter((r) => r.taskStopId === stop.id).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0]
                  const rs = active.route.stops.find((s) => s.taskStopId === stop.id)
                  const seq = rs?.sequenceNumber ?? stop.stopSequence ?? '—'
                  const editable = active.route.routeStatus === 'in_progress' && isAssignedDriver && stop.stopStatus === 'pending'
                  const drafting = draft?.stopId === stop.id
                  return (
                    <div key={stop.id} className={cn('monitor-stop', `stop-${stop.stopStatus}`, drafting && 'drafting')}>
                      <div className="monitor-stop-head">
                        <span className={cn('stop-number', `tone-${routeToneForStop(stop.stopStatus)}`)}>{seq}</span>
                        <div className="monitor-stop-copy">
                          <strong>{rs?.label ?? point?.name ?? 'Stop'}</strong>
                          <span className="muted">{point?.code} · {point?.addressOrLandmark}</span>
                          <span className="row row-wrap gap-2 mt-1">
                            <StatusChip status={stop.stopStatus} label={stop.stopStatus === 'pending' ? 'Pending until recorded' : undefined} />
                            {stop.delayFlag ? <StatusChip label="Delay / exception flagged" tone="amber" icon={<AlertTriangle size={13} />} /> : null}
                            <span className="muted">Sample load {fmtLoad(stop.expectedLoadValue, stop.expectedLoadUnit)}</span>
                          </span>
                        </div>
                      </div>
                      {stop.notes ? <p className="monitor-stop-note">{stop.notes}{record ? ` · recorded ${fmtTime(record.recordedAt)}` : ''}</p> : null}
                      {record?.proofPhotoLabel ? <p className="monitor-stop-note"><MapPin size={12} /> Proof reference: {record.proofPhotoLabel} (label only — no file is uploaded in this demo)</p> : null}
                      {editable && !drafting ? (
                        <div className="monitor-stop-actions">
                          <Button variant="primary" size="sm" icon={<CheckCircle2 size={14} />} onClick={() => beginOutcome(stop, 'completed')}>Completed</Button>
                          <Button variant="secondary" size="sm" icon={<AlertTriangle size={14} />} onClick={() => beginOutcome(stop, 'incomplete')}>Incomplete</Button>
                          <Button variant="secondary" size="sm" icon={<XCircle size={14} />} onClick={() => beginOutcome(stop, 'missed')}>Missed</Button>
                          <span className="helper-text" style={{ margin: 0 }}>Completed = all waste collected. Incomplete = partial. Missed = none collected / access blocked.</span>
                        </div>
                      ) : null}
                      {drafting && draft ? (
                        <div className="monitor-outcome-form">
                          <div className="row row-wrap gap-2 mb-2"><strong>Record outcome: {draft.outcome === 'completed' ? 'Completed' : draft.outcome === 'incomplete' ? 'Incomplete' : 'Missed'}</strong>{draft.outcome !== 'completed' ? <StatusChip label="Delay / exception flag will be set" tone="amber" icon={<AlertTriangle size={13} />} /> : null}</div>
                          <Field label={draft.outcome === 'completed' ? 'Notes (optional)' : 'What happened? (required)'} htmlFor={`note-${stop.id}`} hint={draft.outcome === 'incomplete' ? 'Example: only half the skip was cleared; a parked loader blocked access.' : draft.outcome === 'missed' ? 'Example: lane blocked by construction material; vehicle could not enter.' : 'Optional confirmation note.'} required={draft.outcome !== 'completed'}>
                            <textarea id={`note-${stop.id}`} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Short factual note for the supervisor…" />
                          </Field>
                          <Field label="Proof photo label (optional, text only)" htmlFor={`proof-${stop.id}`} hint="Stores a label only — no file is uploaded in this frontend demo."><input id={`proof-${stop.id}`} value={draft.proof} onChange={(e) => setDraft({ ...draft, proof: e.target.value })} placeholder="e.g. f8-skip-after.jpg" /></Field>
                          {error ? <div className="field-msg error" role="alert">{error}</div> : null}
                          <div className="row row-wrap gap-2 mt-2">
                            <Button variant="primary" size="sm" icon={<CheckCircle2 size={14} />} onClick={saveOutcome}>Save outcome</Button>
                            <Button variant="secondary" size="sm" onClick={() => { setDraft(null); setError('') }}>Cancel</Button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
                {active.route.stops.filter((s) => s.stopType !== 'collection').sort((a, b) => a.sequenceNumber - b.sequenceNumber).map((rs) => (
                  <div key={rs.id} className="monitor-stop stop-facility">
                    <div className="monitor-stop-head">
                      <span className={cn('stop-number', rs.stopType === 'landfill' ? 'tone-slate' : 'tone-violet')}>{rs.sequenceNumber}</span>
                      <div className="monitor-stop-copy">
                        <strong>{rs.label}</strong>
                        <span className="muted">{rs.stopType === 'landfill' ? 'Final destination · facility typed landfill (default RWMC Chakbilly Rawat demo reference)' : 'Optional intermediate transfer station'}</span>
                        <span className="row row-wrap gap-2 mt-1"><StatusChip status={rs.stopStatus} /><span className="muted">{facilityById.get(rs.facilityId ?? '')?.addressOrReference ?? 'Demo facility reference — location not verified'}</span></span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {active.route.routeStatus === 'in_progress' && !isAssignedDriver ? <div className="mt-3"><InlineNotice tone="info">You are viewing this route as {driverOnly ? 'a different driver' : 'an observer'}. Only the assigned driver can record stop outcomes. Sign in as Imran Masih (driver) to update TASK-2026-1222.</InlineNotice></div> : null}
              {active.route.routeStatus === 'in_progress' && isAssignedDriver && stops.every((s) => s.stopStatus !== 'pending') ? <div className="mt-3"><InlineNotice tone="success" title="Route complete">All stops on this route have a recorded outcome. Truck and driver were released to available, and the final status is shown above.</InlineNotice></div> : null}
            </Card>
          ) : (
            <Card><EmptyState icon={<Truck size={22} />} title="Select an active route" message="Dispatched and in-progress routes appear on the left with their stop map and quick outcome controls." /></Card>
          )}

          <Card className="mt-4">
            <div className="row row-between gap-2 row-wrap mb-2">
              <div><h3 style={{ margin: 0, fontSize: 15 }}>Recorded collection outcomes</h3><span className="helper-text" style={{ margin: 0 }}>Persisted driver updates · delay flag is stored separately from success</span></div>
              <div className="row row-wrap gap-2">
                <SearchBox value={historyQuery} onChange={setHistoryQuery} placeholder="Search point, truck, notes…" ariaLabel="Search collection history" />
                <select value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)} aria-label="Filter outcomes">
                  <option value="all">All outcomes</option><option value="completed">Completed</option><option value="incomplete">Incomplete</option><option value="missed">Missed</option>
                </select>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Recorded</th><th>Collection point</th><th>Outcome</th><th>Delay flag</th><th>Collected load</th><th>Driver / truck</th><th>Notes</th></tr></thead>
                <tbody>
                  {historyRows.map((r) => (
                    <tr key={r.id}>
                      <td className="nowrap"><strong>{fmtTime(r.recordedAt)}</strong><br /><small className="muted">{fmtDateTime(r.recordedAt).split(' · ')[0]}</small></td>
                      <td>{pointById.get(r.pointId)?.name ?? 'Point'}</td>
                      <td><StatusChip status={r.outcome} /></td>
                      <td>{delayFlagged(r) ? <StatusChip label="Delay / exception flagged" tone="amber" icon={<AlertTriangle size={13} />} /> : <StatusChip label="No delay flag" tone="slate" />}</td>
                      <td>{r.outcome === 'completed' ? fmtLoad(r.collectedLoadValue, r.collectedLoadUnit) : <span className="muted">None collected</span>}</td>
                      <td>{userById.get(driverById.get(r.driverId)?.userId ?? '')?.fullName ?? 'Driver'}<br /><small className="muted">{truckById.get(r.truckId)?.vehicleCode}</small></td>
                      <td className="cell-wrap">{r.notes ?? '—'}{r.proofPhotoLabel ? <small className="muted"> · proof label: {r.proofPhotoLabel}</small> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!historyRows.length ? <div className="table-empty"><EmptyState icon={<Search size={22} />} title="No recorded outcomes match" message="Adjust the search or outcome filter. Driver updates appear here as soon as they are saved." /></div> : null}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
