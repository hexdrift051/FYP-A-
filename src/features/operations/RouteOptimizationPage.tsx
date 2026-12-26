import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, CheckCircle2, ClipboardList, Info, MapPin, Route, Send, Shuffle, Truck, UserRound } from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { CollectionTask, RoutePlan, TaskStop } from '../../types/domain'
import { MapCanvas } from '../../components/maps'
import type { MapMarker, MapRoute } from '../../components/maps'
import { Button, Card, DemoDataTag, EmptyState, Field, InlineNotice, KpiCard, PageHeader, SimulatedTag, StatusChip, cn, humanize } from '../../components/ui'
import { fmtCapacity, fmtDateTime, fmtLoad, fmtNumber } from '../../utils/format'

interface RouteHandoff {
  taskId?: string
  routeId?: string
}

function planLoadLabel(plan: RoutePlan) {
  if (plan.knownLoadValue === null) return 'Unknown'
  return fmtLoad(plan.knownLoadValue, plan.knownLoadUnit)
}

function planTaskLabel(task: CollectionTask | undefined) {
  return task ? `${task.taskReference} · ${task.taskTitle}` : 'Task no longer available'
}

export default function RouteOptimizationPage() {
  const { state, can, generateRoute, reorderRoute, confirmRoute, dispatchRoute, toast } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const handoff = (location.state as RouteHandoff | null) ?? null
  const canManage = can('routes.manage')

  const [taskId, setTaskId] = useState('')
  const [truckId, setTruckId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [usePriority, setUsePriority] = useState(true)
  const [includeTransferStation, setIncludeTransferStation] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(handoff?.routeId ?? null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')

  const taskById = useMemo(() => new Map(state.tasks.map((t) => [t.id, t])), [state.tasks])
  const truckById = useMemo(() => new Map(state.trucks.map((t) => [t.id, t])), [state.trucks])
  const driverById = useMemo(() => new Map(state.drivers.map((d) => [d.id, d])), [state.drivers])
  const userById = useMemo(() => new Map(state.users.map((u) => [u.id, u])), [state.users])
  const taskStopById = useMemo(() => new Map(state.taskStops.map((s) => [s.id, s])), [state.taskStops])
  const facilityById = useMemo(() => new Map(state.facilities.map((f) => [f.id, f])), [state.facilities])

  const stopsOfTask = (id: string) => state.taskStops.filter((s) => s.taskId === id)
  const activeAssignmentFor = (id: string) => state.assignments.find((a) => a.taskId === id && ['assigned', 'active'].includes(a.assignmentStatus)) ?? null

  /** Tasks that can still be planned: not started or closed, with at least one stop and no recorded outcomes. */
  const readyTasks = useMemo(() => state.tasks.filter((t) => {
    if (['in_progress', 'completed', 'partially_completed', 'cancelled'].includes(t.taskStatus)) return false
    const stops = state.taskStops.filter((s) => s.taskId === t.id)
    return stops.length > 0 && stops.every((s) => s.stopStatus === 'pending')
  }).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)), [state.tasks, state.taskStops])

  const plans = useMemo(() => [...state.routePlans].sort((a, b) => b.generatedAt.localeCompare(a.generatedAt) || b.versionNumber - a.versionNumber), [state.routePlans])

  useEffect(() => {
    setTaskId((current) => {
      const preferred = handoff?.taskId && readyTasks.some((t) => t.id === handoff.taskId) ? handoff.taskId : null
      if (preferred) return preferred
      if (current && readyTasks.some((t) => t.id === current)) return current
      return readyTasks[0]?.id ?? ''
    })
  }, [handoff?.taskId, readyTasks])

  useEffect(() => {
    if (selectedId && state.routePlans.some((r) => r.id === selectedId)) return
    const fromHandoff = handoff?.routeId && state.routePlans.some((r) => r.id === handoff.routeId) ? handoff.routeId : null
    const fromTask = handoff?.taskId ? plans.find((p) => p.taskId === handoff.taskId)?.id ?? null : null
    setSelectedId(fromHandoff ?? fromTask ?? plans[0]?.id ?? null)
  }, [selectedId, handoff?.routeId, handoff?.taskId, plans, state.routePlans])

  const selectedTask = taskId ? taskById.get(taskId) ?? null : null
  const selectedTaskStops = useMemo(() => taskId ? stopsOfTask(taskId) : [], [taskId, state.taskStops])
  const selectedTaskAssignment = taskId ? activeAssignmentFor(taskId) : null
  const effectiveTruckId = selectedTaskAssignment?.truckId ?? truckId
  const effectiveDriverId = selectedTaskAssignment?.driverId ?? driverId
  const chosenTruck = effectiveTruckId ? truckById.get(effectiveTruckId) ?? null : null
  const chosenDriver = effectiveDriverId ? driverById.get(effectiveDriverId) ?? null : null
  const chosenDriverName = chosenDriver ? userById.get(chosenDriver.userId)?.fullName ?? chosenDriver.employeeCode : ''
  const taskKnownLoad = selectedTaskStops.every((s) => s.expectedLoadValue !== null && s.expectedLoadUnit === 'm3')
    ? Number(selectedTaskStops.reduce((sum, s) => sum + (s.expectedLoadValue ?? 0), 0).toFixed(2))
    : null
  const transferFacility = state.facilities.find((f) => f.facilityType === 'transfer_station') ?? null
  const landfill = state.facilities.find((f) => f.facilityType === 'landfill') ?? null

  const selectedPlan = selectedId ? plans.find((p) => p.id === selectedId) ?? null : null
  const selectedPlanTask = selectedPlan ? taskById.get(selectedPlan.taskId) : null
  const selectedPlanAssignment = selectedPlan ? state.assignments.find((a) => a.id === selectedPlan.assignmentId) ?? null : null

  /* --------------------------------- generating ------------------------------- */

  const generate = () => {
    setError('')
    if (!canManage) { setError('Only a supervisor or administrator can prepare routes.'); return }
    if (!selectedTask) { setError('Choose a pending task with collection stops to plan.'); return }
    if (!effectiveTruckId || !effectiveDriverId) { setError('Select both a truck and a driver. The route starts at the truck’s assigned start location.'); return }
    const result = generateRoute({ taskId: selectedTask.id, truckId: effectiveTruckId, driverId: effectiveDriverId, usePriority, includeTransferStation: includeTransferStation && Boolean(transferFacility) })
    if (!result.ok) { setError(result.error); return }
    setSelectedId(result.routeId)
    setActionError('')
    toast('success', 'Illustrative route proposed', `${selectedTask.taskReference} · version ${state.routePlans.filter((p) => p.taskId === selectedTask.id).length + 1}. Check the capacity result before confirming.`)
  }

  /* -------------------------------- plan viewer map --------------------------- */

  const mapData = useMemo(() => {
    const markers: MapMarker[] = []
    const routes: MapRoute[] = []
    if (!selectedPlan) return { markers, routes }
    if (selectedPlan.startLatitude !== null && selectedPlan.startLongitude !== null) {
      markers.push({ id: 'start', lat: selectedPlan.startLatitude, lng: selectedPlan.startLongitude, kind: 'start', tone: 'dark', label: 'Route start', sublabel: selectedPlan.startLocationLabel, glyph: 'S' })
    }
    const ordered = [...selectedPlan.stops].sort((a, b) => a.sequenceNumber - b.sequenceNumber)
    const line: [number, number][] = []
    if (selectedPlan.startLatitude !== null && selectedPlan.startLongitude !== null) line.push([selectedPlan.startLatitude, selectedPlan.startLongitude])
    ordered.forEach((rs) => {
      if (rs.latitude === null || rs.longitude === null) return
      line.push([rs.latitude, rs.longitude])
      const ts = rs.taskStopId ? taskStopById.get(rs.taskStopId) : null
      if (rs.stopType === 'landfill') {
        markers.push({ id: rs.id, lat: rs.latitude, lng: rs.longitude, kind: 'landfill', tone: 'slate', label: rs.label, sublabel: 'Final destination · facility typed landfill', glyph: String(rs.sequenceNumber) })
      } else if (rs.stopType === 'transfer_station') {
        markers.push({ id: rs.id, lat: rs.latitude, lng: rs.longitude, kind: 'facility', tone: 'violet', label: rs.label, sublabel: 'Optional intermediate transfer station', glyph: String(rs.sequenceNumber) })
      } else {
        markers.push({
          id: rs.id, lat: rs.latitude, lng: rs.longitude, kind: 'stop', tone: 'teal', label: `${rs.sequenceNumber}. ${rs.label}`, glyph: String(rs.sequenceNumber),
          sublabel: ts ? `Sample load ${fmtLoad(ts.expectedLoadValue, ts.expectedLoadUnit)} · ${humanize(ts.stopStatus)}` : rs.label,
        })
      }
    })
    if (line.length > 1) routes.push({ id: `route-${selectedPlan.id}`, positions: line, tone: 'teal' })
    return { markers, routes }
  }, [selectedPlan, taskStopById])

  /* --------------------------------- route actions ---------------------------- */

  const runAction = (result: { ok: true } | { ok: false; error: string }, successTitle: string, successMessage: string) => {
    setActionError('')
    if (!result.ok) { setActionError(result.error); toast('danger', 'Action blocked', result.error); return }
    toast('success', successTitle, successMessage)
  }

  const moveStop = (taskStopId: string, direction: -1 | 1) => {
    if (!selectedPlan) return
    const collectionStops = [...selectedPlan.stops].filter((s) => s.stopType === 'collection').sort((a, b) => a.sequenceNumber - b.sequenceNumber)
    const index = collectionStops.findIndex((s) => s.taskStopId === taskStopId)
    const swapWith = index + direction
    if (index < 0 || swapWith < 0 || swapWith >= collectionStops.length) return
    const ids = collectionStops.map((s) => s.taskStopId as string)
    ;[ids[index], ids[swapWith]] = [ids[swapWith], ids[index]]
    runAction(reorderRoute(selectedPlan.id, ids), 'Proposed stop order updated', `Illustrative distance is now ${selectedPlan.estimatedDistanceKm ?? '—'} km before recalculation.`)
  }

  const confirm = () => {
    if (!selectedPlan) return
    runAction(confirmRoute(selectedPlan.id), 'Route confirmed', 'Capacity check passed. Dispatch the route when the crew is ready.')
  }

  const dispatch = () => {
    if (!selectedPlan) return
    runAction(dispatchRoute(selectedPlan.id), 'Route dispatched to driver', 'The assigned driver can now start the route and record stop outcomes in Collection Monitoring.')
  }

  const planningCount = readyTasks.filter((t) => !plans.some((p) => p.taskId === t.id)).length
  const proposedCount = plans.filter((p) => p.routeStatus === 'proposed' || p.routeStatus === 'draft').length
  const approvedCount = plans.filter((p) => p.routeStatus === 'approved').length
  const activeCount = plans.filter((p) => p.routeStatus === 'assigned' || p.routeStatus === 'in_progress').length

  const orderedStops = selectedPlan ? [...selectedPlan.stops].sort((a, b) => a.sequenceNumber - b.sequenceNumber) : []
  const collectionStops = orderedStops.filter((s) => s.stopType === 'collection')
  const facilityStops = orderedStops.filter((s) => s.stopType !== 'collection')
  const canReorder = Boolean(selectedPlan && canManage && ['draft', 'proposed'].includes(selectedPlan.routeStatus) && selectedPlan.capacityCheckStatus !== 'fail')
  const utilisation = selectedPlan && selectedPlan.knownLoadValue !== null && selectedPlan.truckCapacitySnapshot
    ? Math.round((selectedPlan.knownLoadValue / selectedPlan.truckCapacitySnapshot) * 100)
    : null

  return (
    <>
      <PageHeader
        eyebrow="Module 11 · Route Optimization"
        title="Route Optimization"
        description="Prepare an illustrative collection route starting at the truck’s assigned start location, visiting ordered collection stops and ending at a facility typed landfill. Planning uses a transparent frontend demo heuristic — not OR-Tools and not a road-network solver. Known load above known truck capacity is a hard failure; missing data asks for a capacity check."
        actions={<><DemoDataTag /><SimulatedTag>Illustrative demo route</SimulatedTag></>}
      />

      {!canManage ? <div className="mb-4"><InlineNotice tone="info" title="Read-only for your demo role">Supervisors (Sana Riaz) and administrators prepare, confirm and dispatch routes. Drivers can view plans here and operate their dispatched route in Collection Monitoring.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="Tasks ready to plan" value={readyTasks.length} hint={`${planningCount} without any route plan yet`} icon={<ClipboardList size={16} />} />
        <KpiCard label="Proposed routes" value={proposedCount} hint="Awaiting capacity check and confirmation" tone="amber" icon={<Route size={16} />} />
        <KpiCard label="Approved, awaiting dispatch" value={approvedCount} hint="Confirmed and ready to send to the driver" tone="blue" icon={<Send size={16} />} />
        <KpiCard label="Dispatched / in progress" value={activeCount} hint="Operated from Collection Monitoring" tone="teal" icon={<Truck size={16} />} />
      </div>

      <div className="route-layout">
        <div className="route-side">
          <Card>
            <div className="row row-between gap-2 mb-2"><h3 style={{ margin: 0, fontSize: 15 }}>Prepare a route</h3><SimulatedTag>Demo heuristic</SimulatedTag></div>
            <p className="helper-text">Choose a pending task. If it already has a truck and driver, that allocation is reused and the route starts from that truck’s start location.</p>

            <Field label="Collection task" htmlFor="ro-task" hint={readyTasks.length ? 'Only tasks with all stops still pending can be planned.' : 'No task is ready to plan. Create one in Task Assignment.'} required>
              <select id="ro-task" value={taskId} onChange={(e) => { setTaskId(e.target.value); setError('') }} disabled={!readyTasks.length}>
                {!readyTasks.length ? <option value="">No plannable tasks</option> : null}
                {readyTasks.map((t) => <option key={t.id} value={t.id}>{t.taskReference} · {t.taskTitle}</option>)}
              </select>
            </Field>

            {selectedTask ? (
              <div className="route-task-summary mt-3">
                <div className="row row-wrap gap-2"><StatusChip status={selectedTask.taskStatus} /><span className="muted">{selectedTask.shiftLabel}</span></div>
                <p>{selectedTaskStops.length} stop(s) · {taskKnownLoad === null ? 'some sample loads unknown' : `${fmtNumber(taskKnownLoad, 2)} m³ known sample load`} · scheduled {fmtDateTime(selectedTask.scheduledFor)}</p>
                <div className="row row-wrap gap-2 mt-1">{selectedTaskStops.map((s) => <StatusChip key={s.id} label={`${state.points.find((p) => p.id === s.pointId)?.name ?? 'Stop'}: ${s.expectedLoadValue === null ? 'load unknown' : `${fmtNumber(s.expectedLoadValue, 2)} m³`}`} tone="slate" />)}</div>
              </div>
            ) : null}

            {selectedTaskAssignment ? (
              <div className="mt-3"><InlineNotice tone="neutral" title="Existing allocation will be reused">This task is already allocated. The route starts at {truckById.get(selectedTaskAssignment.truckId)?.startLocationLabel ?? 'the assigned truck’s start location'} using {truckById.get(selectedTaskAssignment.truckId)?.vehicleCode ?? 'the assigned truck'} and {userById.get(driverById.get(selectedTaskAssignment.driverId)?.userId ?? '')?.fullName ?? 'the assigned driver'}.</InlineNotice></div>
            ) : (
              <>
                <Field label="Truck" htmlFor="ro-truck" className="mt-3" hint="The route starts from this truck’s saved start location and uses its own payload capacity." required>
                  <select id="ro-truck" value={truckId} onChange={(e) => { setTruckId(e.target.value); setError('') }} disabled={!canManage}>
                    <option value="">Select truck…</option>
                    {state.trucks.map((t) => {
                      const blocked = ['maintenance', 'unavailable'].includes(t.availability)
                      return <option key={t.id} value={t.id} disabled={blocked}>{t.vehicleCode} · {humanize(t.vehicleType)} · cap {fmtCapacity(t.capacityValue, t.capacityUnit)} · {t.availability}{t.isSpare ? ' · spare' : ''}</option>
                    })}
                  </select>
                </Field>
                <Field label="Driver" htmlFor="ro-driver" className="mt-3" hint="Only a driver who is available or assigned can be selected." required>
                  <select id="ro-driver" value={driverId} onChange={(e) => { setDriverId(e.target.value); setError('') }} disabled={!canManage}>
                    <option value="">Select driver…</option>
                    {state.drivers.map((d) => {
                      const blocked = ['off_duty', 'on_leave', 'inactive'].includes(d.availability) || d.employmentStatus !== 'active'
                      return <option key={d.id} value={d.id} disabled={blocked}>{userById.get(d.userId)?.fullName ?? 'Driver'} · {d.employeeCode} · {d.availability}</option>
                    })}
                  </select>
                </Field>
              </>
            )}

            {chosenTruck ? (
              <div className="route-choice-note mt-3">
                <strong>{chosenTruck.vehicleCode}{chosenDriverName ? ` with ${chosenDriverName}` : ''}</strong>
                <span>Start: {chosenTruck.startLocationLabel} ({chosenTruck.latitude?.toFixed(4)}, {chosenTruck.longitude?.toFixed(4)})</span>
                <span>Own capacity: {fmtCapacity(chosenTruck.capacityValue, chosenTruck.capacityUnit)} · container capacities (skip 8 m³, trolley 1.1 m³, wheel bin 240 L) are never used here.</span>
              </div>
            ) : null}

            <div className="route-options mt-3">
              <label className="check-row"><input type="checkbox" checked={usePriority} onChange={(e) => setUsePriority(e.target.checked)} /><span><strong>Consider priority estimate</strong><small>High-priority and verified-report points are preferred when choosing the next stop.</small></span></label>
              <label className={cn('check-row', !transferFacility && 'disabled')}><input type="checkbox" checked={includeTransferStation && Boolean(transferFacility)} disabled={!transferFacility} onChange={(e) => setIncludeTransferStation(e.target.checked)} /><span><strong>Add transfer station stop (optional)</strong><small>{transferFacility ? `${transferFacility.name} as an intermediate stop before the landfill.` : 'No transfer-station facility is configured.'}</small></span></label>
            </div>

            {error ? <div className="mt-3"><InlineNotice tone="danger" title="Route not generated">{error}</InlineNotice></div> : null}

            <div className="mt-3">
              <Button variant="primary" icon={<Shuffle size={15} />} disabled={!canManage || !selectedTask || !effectiveTruckId || !effectiveDriverId} onClick={generate} style={{ width: '100%', justifyContent: 'center' }}>Generate illustrative route</Button>
            </div>
            <p className="helper-text">Each generation saves a new version. Final destination: {landfill ? `${landfill.name} (landfill)` : 'no landfill facility configured'}.</p>
          </Card>

          <Card className="mt-4">
            <div className="row row-between gap-2 mb-2"><h3 style={{ margin: 0, fontSize: 15 }}>Route plans</h3><span className="muted">{plans.length} saved</span></div>
            <div className="route-plan-list">
              {plans.map((plan) => {
                const task = taskById.get(plan.taskId)
                return (
                  <button key={plan.id} type="button" className={cn('route-plan-item', selectedId === plan.id && 'selected')} onClick={() => { setSelectedId(plan.id); setActionError('') }}>
                    <span className="row row-between gap-2"><strong>{task?.taskReference ?? 'Task'}</strong><span className="muted">v{plan.versionNumber}</span></span>
                    <span className="muted">{task?.taskTitle ?? 'Collection task'}</span>
                    <span className="row row-wrap gap-2 mt-1"><StatusChip status={plan.routeStatus} /><StatusChip status={plan.capacityCheckStatus} /></span>
                    <span className="muted route-plan-meta">{planLoadLabel(plan)} sample load · {plan.estimatedDistanceKm ?? '—'} km (illustrative) · {fmtDateTime(plan.generatedAt)}</span>
                  </button>
                )
              })}
              {!plans.length ? <EmptyState icon={<Route size={22} />} title="No route plans yet" message="Generate a route for a pending task to see it here." /> : null}
            </div>
          </Card>
        </div>

        <div className="route-main">
          {selectedPlan ? (
            <Card>
              <div className="row row-between gap-3 row-wrap mb-3">
                <div>
                  <div className="eyebrow">{selectedPlanTask?.taskReference ?? 'Route plan'} · Version {selectedPlan.versionNumber}</div>
                  <h2 style={{ fontSize: 21, margin: '2px 0 0' }}>{selectedPlanTask?.taskTitle ?? 'Collection route'}</h2>
                </div>
                <div className="row row-wrap gap-2">
                  <StatusChip status={selectedPlan.routeStatus} />
                  <StatusChip status={selectedPlan.capacityCheckStatus} label={selectedPlan.capacityCheckStatus === 'unknown' ? 'Capacity data missing' : undefined} />
                  <SimulatedTag>Illustrative demo route · not OR-Tools</SimulatedTag>
                </div>
              </div>

              {selectedPlan.routeStatus !== 'draft' && selectedPlan.routeStatus !== 'proposed' && selectedPlan.routeStatus !== 'cancelled' ? (
                <div className="mb-3"><InlineNotice tone="neutral" title="This route version is locked">Approved, dispatched and operated routes cannot be reordered or regenerated. {selectedPlan.routeStatus === 'assigned' ? 'The driver can start it from Collection Monitoring.' : selectedPlan.routeStatus === 'in_progress' ? 'Stop outcomes are recorded by the assigned driver in Collection Monitoring.' : 'It remains here as the saved version for reference.'}</InlineNotice></div>
              ) : null}

              <div className="route-metric-grid">
                <div><small>KNOWN SAMPLE LOAD</small><strong>{planLoadLabel(selectedPlan)}</strong><span>Sum of supervisor sample estimates, not sensor readings</span></div>
                <div><small>TRUCK OWN CAPACITY</small><strong>{fmtCapacity(selectedPlan.truckCapacitySnapshot, selectedPlan.truckCapacitySnapshot === null ? null : 'm3')}</strong><span>{selectedPlanAssignment ? truckById.get(selectedPlanAssignment.truckId)?.vehicleCode ?? 'Assigned truck' : 'Assigned truck'} · snapshot when generated</span></div>
                <div><small>LOAD VS CAPACITY</small><strong>{utilisation === null ? '—' : `${utilisation}%`}</strong><span>{utilisation === null ? 'Cannot be calculated from missing data' : utilisation > 100 ? 'Known load exceeds truck capacity' : 'Share of known truck capacity used'}</span></div>
              </div>

              {selectedPlan.capacityCheckStatus === 'fail' ? (
                <div className="mb-3"><InlineNotice tone="danger" title="Capacity failure — route is blocked">Known load {planLoadLabel(selectedPlan)} exceeds truck capacity {fmtCapacity(selectedPlan.truckCapacitySnapshot, 'm3')}. Reordering, confirmation and dispatch are blocked. Reduce the load, split the task, or allocate a larger truck and generate a new version.</InlineNotice></div>
              ) : selectedPlan.capacityCheckStatus === 'unknown' ? (
                <div className="mb-3"><InlineNotice tone="warning" title="Capacity data missing / check required">A known load total and a known truck capacity in the same unit (m³) are required. Record the missing sample load or truck capacity, then generate the route again. Confirmation stays blocked until then.</InlineNotice></div>
              ) : (
                <div className="mb-3"><InlineNotice tone="success" title="Capacity check passed">Known sample load {planLoadLabel(selectedPlan)} fits within the truck’s own capacity of {fmtCapacity(selectedPlan.truckCapacitySnapshot, 'm3')}.</InlineNotice></div>
              )}

              <MapCanvas
                markers={mapData.markers}
                routes={mapData.routes}
                fitKey={`route-${selectedPlan.id}-${orderedStops.map((s) => `${s.taskStopId ?? s.id}:${s.sequenceNumber}`).join('|')}`}
                height={340}
                ariaLabel={`Map of illustrative route for ${selectedPlanTask?.taskReference ?? 'collection task'}`}
              />
              <p className="helper-text">Solid line: illustrative straight-line sequence from the start location through collection stops to the final landfill. Distances are scaled haversine demo estimates, not road directions. Facility pins are demo references and require confirmation.</p>

              <div className="route-info-grid mt-3">
                <div><small>START LOCATION</small><strong>{selectedPlan.startLocationLabel}</strong><span>{selectedPlan.startLatitude?.toFixed(4)}, {selectedPlan.startLongitude?.toFixed(4)}</span></div>
                <div><small>FINAL DESTINATION</small><strong>{facilityById.get(selectedPlan.destinationFacilityId)?.name ?? 'Landfill'}</strong><span>Facility type: landfill {selectedPlan.stops.some((s) => s.stopType === 'transfer_station') ? '· with optional transfer station' : '· no transfer station'}</span></div>
                <div><small>ILLUSTRATIVE ESTIMATE</small><strong>{selectedPlan.estimatedDistanceKm ?? '—'} km · {selectedPlan.estimatedDurationMinutes ?? '—'} min</strong><span>{selectedPlan.algorithmLabel}</span></div>
              </div>

              <div className="route-stops-head">
                <div><h3>Ordered route stops</h3><p className="helper-text">Stop 1 is visited first. Collection stops can be reordered while the route is proposed and the capacity check is not a hard failure.</p></div>
                {!canReorder && selectedPlan.routeStatus === 'proposed' && selectedPlan.capacityCheckStatus === 'fail' ? <StatusChip label="Reordering blocked by capacity failure" tone="red" icon={<AlertTriangle size={13} />} /> : null}
              </div>

              <ol className="route-stop-list">
                {collectionStops.map((rs, index) => {
                  const ts: TaskStop | undefined = rs.taskStopId ? taskStopById.get(rs.taskStopId) : undefined
                  return (
                    <li key={rs.id} className="route-stop-row">
                      <span className="stop-number tone-teal">{rs.sequenceNumber}</span>
                      <div className="route-stop-copy">
                        <strong>{rs.label}</strong>
                        <span className="muted">{ts ? `Sample load ${fmtLoad(ts.expectedLoadValue, ts.expectedLoadUnit)} · stop status ${humanize(ts.stopStatus)}` : 'Collection stop'}{rs.latitude !== null && rs.longitude !== null ? ` · ${rs.latitude.toFixed(4)}, ${rs.longitude.toFixed(4)}` : ''}</span>
                        {ts?.delayFlag ? <StatusChip label="Delay / exception flagged" tone="amber" icon={<AlertTriangle size={13} />} /> : null}
                      </div>
                      {canReorder ? (
                        <div className="route-stop-move">
                          <button type="button" className="icon-btn" aria-label={`Move ${rs.label} earlier`} disabled={index === 0} onClick={() => ts && moveStop(ts.id, -1)}><ArrowUp size={15} /></button>
                          <button type="button" className="icon-btn" aria-label={`Move ${rs.label} later`} disabled={index === collectionStops.length - 1} onClick={() => ts && moveStop(ts.id, 1)}><ArrowDown size={15} /></button>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
                {facilityStops.map((rs) => (
                  <li key={rs.id} className="route-stop-row route-stop-facility">
                    <span className={cn('stop-number', rs.stopType === 'landfill' ? 'tone-slate' : 'tone-violet')}>{rs.sequenceNumber}</span>
                    <div className="route-stop-copy">
                      <strong>{rs.label}</strong>
                      <span className="muted">{rs.stopType === 'landfill' ? 'Final destination · facility typed landfill' : 'Optional intermediate transfer station'} · {facilityById.get(rs.facilityId ?? '')?.addressOrReference ?? 'Demo facility reference — location not verified'}</span>
                      <StatusChip label={rs.stopType === 'landfill' ? 'Final destination' : 'Intermediate stop (optional)'} tone={rs.stopType === 'landfill' ? 'slate' : 'violet'} icon={<MapPin size={13} />} />
                    </div>
                  </li>
                ))}
              </ol>

              {actionError ? <div className="mt-3"><InlineNotice tone="danger" title="Action blocked">{actionError}</InlineNotice></div> : null}

              <div className="route-action-bar">
                <div className="route-action-copy">
                  <strong>{selectedPlan.routeStatus === 'proposed' || selectedPlan.routeStatus === 'draft' ? 'Next: confirm the proposed route' : selectedPlan.routeStatus === 'approved' ? 'Next: dispatch to the assigned driver' : selectedPlan.routeStatus === 'assigned' ? 'Dispatched — waiting for the driver to start' : 'Route is being operated in Collection Monitoring'}</strong>
                  <span>{selectedPlan.routeStatus === 'proposed' || selectedPlan.routeStatus === 'draft' ? 'Confirmation requires a passed capacity check. Dispatch is a separate step.' : selectedPlan.routeStatus === 'approved' ? 'Dispatch sends a notification to the driver and unlocks Start route.' : 'Stop outcomes, delay flags and history live in Collection Monitoring.'}</span>
                </div>
                <div className="row row-wrap gap-2">
                  {canManage && (selectedPlan.routeStatus === 'proposed' || selectedPlan.routeStatus === 'draft') ? (
                    <Button variant="primary" icon={<CheckCircle2 size={15} />} disabled={selectedPlan.capacityCheckStatus !== 'pass'} onClick={confirm}>Confirm route</Button>
                  ) : null}
                  {canManage && selectedPlan.routeStatus === 'approved' ? (
                    <Button variant="primary" icon={<Send size={15} />} disabled={selectedPlan.capacityCheckStatus !== 'pass'} onClick={dispatch}>Dispatch to driver</Button>
                  ) : null}
                  {['assigned', 'in_progress', 'completed'].includes(selectedPlan.routeStatus) ? (
                    <Button variant="primary" icon={<ArrowRight size={15} />} onClick={() => navigate('/collection-monitoring')}>Open Collection Monitoring</Button>
                  ) : null}
                  {selectedPlan.routeStatus === 'cancelled' ? <StatusChip label="No further action for a cancelled route" tone="slate" /> : null}
                </div>
              </div>

              {selectedPlan.capacityCheckStatus !== 'pass' && canManage && ['draft', 'proposed'].includes(selectedPlan.routeStatus) ? (
                <p className="helper-text"><Info size={12} style={{ display: 'inline', verticalAlign: '-2px' }} /> The Confirm button stays disabled until the capacity check passes. You can still generate a corrected version with different loads or a suitable truck.</p>
              ) : null}
            </Card>
          ) : (
            <Card><EmptyState icon={<Route size={22} />} title="No route plan selected" message="Choose a pending task on the left and generate an illustrative route. Saved plans appear in the Route plans list." /></Card>
          )}

          <Card className="mt-4">
            <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Capacity rules used by this demo</h3>
            <div className="route-rule-grid">
              <div><Truck size={16} /><div><strong>Truck payload is its own</strong><span>Only the truck register’s capacity value in m³ is compared with the known route load. Container sizes are never used to infer truck capacity.</span></div></div>
              <div><AlertTriangle size={16} /><div><strong>Known load above known capacity</strong><span>The plan shows a hard capacity failure and blocks reordering, confirmation and dispatch.</span></div></div>
              <div><Info size={16} /><div><strong>Missing load or capacity</strong><span>The plan reports “Capacity data missing / check required” and cannot be confirmed.</span></div></div>
              <div><UserRound size={16} /><div><strong>Driver owns outcomes</strong><span>After dispatch, the assigned driver starts the route and records Completed, Incomplete or Missed per stop.</span></div></div>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
