import React, { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ClipboardList, Plus, Route, Truck } from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { TaskDraft } from '../../store/AppStore'
import { Button, Card, DataRow, DemoDataTag, Drawer, EmptyState, Field, InlineNotice, KpiCard, Modal, PageHeader, SearchBox, StatusChip, cn, humanize } from '../../components/ui'
import { fmtCapacity, fmtDateTime, fmtNumber, pluralize } from '../../utils/format'

export default function TaskAssignmentPage() {
  const { state, can, createTask, assignTask, toast } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const canManage = can('tasks.manage')
  const [query, setQuery] = useState('')
  const [selectedPoints, setSelectedPoints] = useState<string[]>([])
  const [selectedReports, setSelectedReports] = useState<string[]>([])
  const [taskModal, setTaskModal] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [scheduledFor, setScheduledFor] = useState('2026-12-26T14:00')
  const [shiftLabel, setShiftLabel] = useState('Evening · 14:00–22:00')
  const [taskZone, setTaskZone] = useState<string>('')
  const [taskNotes, setTaskNotes] = useState('')
  const [loads, setLoads] = useState<Record<string, string>>({})
  const [taskError, setTaskError] = useState('')
  const [assignTaskId, setAssignTaskId] = useState<string | null>(null)
  const [truckId, setTruckId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [assignError, setAssignError] = useState('')

  useEffect(() => {
    const handoff = location.state as { pointIds?: string[]; reportIds?: string[] } | null
    if (handoff?.pointIds?.length) setSelectedPoints((prev) => Array.from(new Set([...prev, ...(handoff?.pointIds ?? [])])))
    if (handoff?.reportIds?.length) setSelectedReports((prev) => Array.from(new Set([...prev, ...(handoff?.reportIds ?? [])])))
  }, [location.state])

  const pointById = useMemo(() => new Map(state.points.map((p) => [p.id, p])), [state.points])
  const zoneById = useMemo(() => new Map(state.zones.map((z) => [z.id, z])), [state.zones])
  const areaById = useMemo(() => new Map(state.areas.map((a) => [a.id, a])), [state.areas])
  const truckById = useMemo(() => new Map(state.trucks.map((t) => [t.id, t])), [state.trucks])
  const driverById = useMemo(() => new Map(state.drivers.map((d) => [d.id, d])), [state.drivers])
  const userById = useMemo(() => new Map(state.users.map((u) => [u.id, u])), [state.users])

  const suggestions = useMemo(() => state.points
    .map((p) => ({ point: p, assessment: state.assessments.find((a) => a.pointId === p.id) }))
    .filter((row) => row.point.operationalStatus !== 'inactive')
    .filter((row) => !query.trim() || `${row.point.name} ${row.point.code} ${areaById.get(row.point.areaId ?? '')?.name ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (b.assessment?.priorityScore ?? -1) - (a.assessment?.priorityScore ?? -1)),
    [state.points, state.assessments, query, areaById],
  )

  const linkedReportIds = useMemo(() => new Set(state.taskReportLinks.map((l) => l.reportId)), [state.taskReportLinks])
  const unlinkedReports = useMemo(() => state.reports.filter((r) => r.status === 'verified' && !linkedReportIds.has(r.id)), [state.reports, linkedReportIds])

  const togglePoint = (id: string) => setSelectedPoints((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  const toggleReport = (id: string) => {
    const report = state.reports.find((r) => r.id === id)
    setSelectedReports((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
    if (report?.collectionPointId) setSelectedPoints((pts) => pts.includes(report.collectionPointId as string) ? pts : [...pts, report.collectionPointId as string])
  }

  const openTaskModal = () => {
    if (!canManage) { toast('warning', 'Supervisor or administrator role required', 'Switch demo role to create collection tasks.'); return }
    if (!selectedPoints.length) { toast('warning', 'Select at least one stop', 'Tick suggested collection points or link a verified report first.'); return }
    const first = pointById.get(selectedPoints[0])
    setTaskTitle(`${first?.name ?? 'Collection'} run`)
    setScheduledFor('2026-12-26T14:00'); setShiftLabel('Evening · 14:00–22:00'); setTaskZone(first?.zoneId ?? '')
    setTaskNotes(''); setTaskError('')
    const initialLoads: Record<string, string> = {}
    selectedPoints.forEach((id) => { initialLoads[id] = '' })
    setLoads(initialLoads)
    setTaskModal(true)
  }

  const create = () => {
    setTaskError('')
    if (!taskTitle.trim()) { setTaskError('Task title is required.'); return }
    if (!scheduledFor) { setTaskError('Choose a scheduled date and time.'); return }
    const loadNumbers: Record<string, number | null> = {}
    for (const id of selectedPoints) {
      const raw = (loads[id] ?? '').trim()
      if (raw === '') { loadNumbers[id] = null; continue }
      const n = Number(raw)
      if (!Number.isFinite(n) || n <= 0) { setTaskError(`Sample load for ${pointById.get(id)?.name ?? 'stop'} must be a positive number in m³, or left blank if unknown.`); return }
      loadNumbers[id] = n
    }
    const draft: TaskDraft = {
      taskTitle: taskTitle.trim(), zoneId: taskZone || null, areaId: null, scheduledFor, shiftLabel, priorityLevel: 'medium',
      notes: taskNotes.trim(), pointIds: selectedPoints, reportIds: selectedReports.filter((id) => unlinkedReports.some((r) => r.id === id)), loads: loadNumbers,
    }
    const result = createTask(draft)
    if (!result.ok) { setTaskError(result.error); return }
    toast('success', 'Task created — pending allocation', `${selectedPoints.length} stop(s). Allocate a compatible truck and available driver next.`)
    setTaskModal(false); setSelectedPoints([]); setSelectedReports([])
    setAssignTaskId(result.taskId); setTruckId(''); setDriverId(''); setAssignError('')
  }

  const pendingTasks = state.tasks.filter((t) => t.taskStatus === 'pending').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const assignTaskEntity = assignTaskId ? state.tasks.find((t) => t.id === assignTaskId) ?? null : null

  useEffect(() => {
    if (assignTaskEntity) { setTruckId(''); setDriverId(''); setAssignError('') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignTaskId])

  const stopsOf = (taskId: string) => state.taskStops.filter((s) => s.taskId === taskId)
  const knownLoadOf = (taskId: string) => {
    const stops = stopsOf(taskId)
    const unknown = stops.filter((s) => s.expectedLoadValue === null || s.expectedLoadUnit !== 'm3').length
    const total = stops.reduce((sum, s) => sum + (s.expectedLoadValue ?? 0), 0)
    return { total: Number(total.toFixed(2)), unknown, count: stops.length }
  }

  const pendingLoad = cancelSafeLoad(assignTaskEntity?.id, knownLoadOf)
  const chosenTruck = truckId ? truckById.get(truckId) ?? null : null
  const capacityNote = !chosenTruck ? '' : chosenTruck.capacityValue === null ? 'Capacity data missing / check required — this truck cannot be allocated until its own payload capacity is recorded in the Truck register.'
    : pendingLoad.unknown > 0 ? 'Capacity data missing / check required — at least one stop has no known sample load in m³, so the demo cannot confirm this truck fits.'
      : pendingLoad.total > chosenTruck.capacityValue ? `Warning: known sample load ${pendingLoad.total} m³ exceeds ${chosenTruck.vehicleCode}’s ${chosenTruck.capacityValue} ${chosenTruck.capacityUnit === 'm3' ? 'm³' : chosenTruck.capacityUnit} capacity. Route confirmation will be blocked.`
        : `Known sample load ${pendingLoad.total} m³ fits within ${chosenTruck.vehicleCode}’s ${chosenTruck.capacityValue} ${chosenTruck.capacityUnit === 'm3' ? 'm³' : chosenTruck.capacityUnit} own payload capacity.`

  const allocate = () => {
    if (!assignTaskEntity) return
    setAssignError('')
    if (!truckId || !driverId) { setAssignError('Select both a truck and a driver.'); return }
    const result = assignTask(assignTaskEntity.id, truckId, driverId)
    if (!result.ok) { setAssignError(result.error); return }
    toast('success', 'Truck and driver allocated', `${truckById.get(truckId)?.vehicleCode} + ${userById.get(driverById.get(driverId)?.userId ?? '')?.fullName ?? 'driver'} assigned to ${assignTaskEntity.taskReference}. Next: prepare the route.`)
    setAssignTaskId(null)
  }

  const recentTasks = state.tasks.filter((t) => t.taskStatus !== 'pending').sort((a, b) => b.scheduledFor.localeCompare(a.scheduledFor)).slice(0, 8)

  return (
    <>
      <PageHeader
        eyebrow="Module 10 · Task Assignment"
        title="Task Assignment"
        description="Turn prioritised collection points and verified resident reports into a pending task, then allocate a compatible truck and an available driver. Trucks need their own confirmed payload capacity; cross-zone allocation is allowed when operational demand changes."
        actions={<><DemoDataTag /><Button variant="primary" icon={<Plus size={16} />} disabled={!canManage || !selectedPoints.length} onClick={openTaskModal}>Create task ({selectedPoints.length})</Button></>}
      />

      {!canManage ? <div className="mb-4"><InlineNotice tone="info" title="Read-only for your demo role">Supervisors (Sana Riaz) and administrators create tasks and allocate trucks. You can still review suggested stops, pending tasks and allocations.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="Pending tasks" value={pendingTasks.length} hint="Awaiting truck and driver allocation" tone={pendingTasks.length ? 'amber' : 'slate'} icon={<ClipboardList size={16} />} />
        <KpiCard label="Stops selected" value={selectedPoints.length} hint={`${selectedReports.length} verified report(s) linked to this draft`} icon={<Route size={16} />} />
        <KpiCard label="Verified reports unlinked" value={unlinkedReports.length} hint="Verified reports not yet attached to any task" tone="blue" icon={<CheckCircle2 size={16} />} />
        <KpiCard label="Trucks available now" value={state.trucks.filter((t) => t.availability === 'available').length} hint={`${state.trucks.filter((t) => t.availability === 'available' && t.capacityValue !== null).length} of them have confirmed own capacity`} tone="teal" icon={<Truck size={16} />} />
      </div>

      <div className="assign-grid">
        <Card>
          <div className="row row-between gap-2 row-wrap mb-2"><h3 style={{ margin: 0, fontSize: 15 }}>Suggested stops</h3><SearchBox value={query} onChange={setQuery} placeholder="Search points or sectors…" ariaLabel="Search suggested collection points" /></div>
          <p className="helper-text">Active collection points ordered by the simulated priority estimate. Tick stops, then create a task. You can also attach verified reports so their evidence stays linked.</p>
          <div className="assign-stop-list">
            {suggestions.map(({ point, assessment }) => {
              const checked = selectedPoints.includes(point.id)
              const busy = state.taskStops.some((s) => s.pointId === point.id && s.stopStatus === 'pending' && state.tasks.find((t) => t.id === s.taskId && ['pending', 'assigned'].includes(t.taskStatus)))
              return (
                <label key={point.id} className={cn('assign-stop', checked && 'selected')}>
                  <input type="checkbox" checked={checked} onChange={() => togglePoint(point.id)} />
                  <span className="assign-stop-copy">
                    <strong>{point.name}</strong>
                    <small>{point.code} · {areaById.get(point.areaId ?? '')?.name ?? 'No area'} · {zoneById.get(point.zoneId ?? '')?.name ?? 'No zone'}</small>
                    <span className="row row-wrap gap-2 mt-1">
                      {assessment ? <StatusChip status={assessment.priorityLevel} label={assessment.priorityScore === null ? 'Insufficient data' : `${humanize(assessment.priorityLevel)} · ${assessment.priorityScore}`} /> : null}
                      {busy ? <StatusChip label="Already on an open task" tone="amber" /> : null}
                    </span>
                  </span>
                </label>
              )
            })}
            {!suggestions.length ? <EmptyState icon={<ClipboardList size={22} />} title="No points match" message="Clear the search to see suggested stops." /> : null}
          </div>

          <h3 style={{ margin: '16px 0 6px', fontSize: 15 }}>Verified reports not yet linked</h3>
          {unlinkedReports.length ? unlinkedReports.map((r) => (
            <label key={r.id} className={cn('assign-stop', selectedReports.includes(r.id) && 'selected')}>
              <input type="checkbox" checked={selectedReports.includes(r.id)} onChange={() => toggleReport(r.id)} />
              <span className="assign-stop-copy">
                <strong>{r.reference} · {humanize(r.reportType)}</strong>
                <small>{pointById.get(r.collectionPointId ?? '')?.name ?? 'No linked point'} · {fmtDateTime(r.updatedAt)} · verified</small>
                <span className="muted">{r.description}</span>
              </span>
            </label>
          )) : <p className="helper-text">Every verified report is already linked to a task, or there are none awaiting a task.</p>}
        </Card>

        <Card>
          <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Pending queue</h3>
          <p className="helper-text">Pending tasks have no truck, driver or route yet. Allocation reserves a compatible truck and an available driver; route planning comes next.</p>
          {pendingTasks.length ? pendingTasks.map((t) => {
            const load = knownLoadOf(t.id)
            const stops = stopsOf(t.id)
            return (
              <div key={t.id} className="pending-task">
                <div className="row row-between gap-2 row-wrap"><strong>{t.taskReference} · {t.taskTitle}</strong><StatusChip status={t.taskStatus} /></div>
                <div className="row row-wrap gap-2 mt-1 muted"><span>{zoneById.get(t.zoneId ?? '')?.name ?? 'No zone'}</span><span>· {fmtDateTime(t.scheduledFor)}</span><span>· {t.shiftLabel}</span></div>
                <div className="row row-wrap gap-2 mt-2">
                  {stops.map((s) => <StatusChip key={s.id} label={`${pointById.get(s.pointId)?.name ?? 'Stop'}: ${s.expectedLoadValue === null ? 'load unknown' : `${fmtNumber(s.expectedLoadValue, 2)} m³ sample`}`} tone="slate" />)}
                </div>
                <p className="helper-text">Sample load total: {load.unknown ? `${load.total} m³ known + ${load.unknown} stop(s) unknown — the capacity check will report “Capacity data missing / check required”` : `${load.total} m³ across ${pluralize(load.count, 'stop')}`}.</p>
                {t.notes ? <p className="muted">{t.notes}</p> : null}
                <div className="row row-wrap gap-2">
                  <Button variant="primary" size="sm" icon={<Truck size={14} />} disabled={!canManage} onClick={() => setAssignTaskId(t.id)}>Allocate truck &amp; driver</Button>
                  <Button variant="secondary" size="sm" icon={<ArrowRight size={14} />} onClick={() => navigate('/route-optimization', { state: { taskId: t.id } })}>Open Route Optimization</Button>
                </div>
              </div>
            )
          }) : <EmptyState icon={<ClipboardList size={22} />} title="No pending tasks" message="Create a task from selected stops to put it in the allocation queue." />}

          <h3 style={{ margin: '20px 0 8px', fontSize: 15 }}>Assigned, active &amp; recent tasks</h3>
          <div className="table-wrap">
            <table className="data-table compact-table">
              <thead><tr><th>Task</th><th>Status</th><th>Allocation</th><th>Route</th><th></th></tr></thead>
              <tbody>
                {recentTasks.map((t) => {
                  const asg = state.assignments.find((a) => a.taskId === t.id && ['assigned', 'active'].includes(a.assignmentStatus)) ?? [...state.assignments].reverse().find((a) => a.taskId === t.id)
                  const plan = [...state.routePlans].reverse().find((r) => r.taskId === t.id)
                  return (
                    <tr key={t.id}>
                      <td><span className="cell-strong"><strong>{t.taskReference}</strong><small>{t.taskTitle}</small></span></td>
                      <td><StatusChip status={t.taskStatus} /></td>
                      <td>{asg ? `${truckById.get(asg.truckId)?.vehicleCode ?? 'Truck'} · ${userById.get(driverById.get(asg.driverId)?.userId ?? '')?.fullName ?? 'Driver'}` : <span className="muted">Unallocated</span>}</td>
                      <td>{plan ? <StatusChip status={plan.routeStatus} /> : <span className="muted">No route</span>}</td>
                      <td><button type="button" className="text-btn" onClick={() => navigate('/route-optimization', { state: { taskId: t.id, routeId: plan?.id } })}>View route</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal
        open={taskModal}
        onClose={() => setTaskModal(false)}
        size="lg"
        eyebrow="Task Assignment"
        title="Create a collection task"
        description="The task is saved as Pending. Add sample load estimates in m³ where known — leaving a stop blank records it as unknown, and route planning will then ask for a capacity check instead of guessing."
        footer={<><Button variant="secondary" onClick={() => setTaskModal(false)}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={create}>Create pending task</Button></>}
      >
        {taskError ? <div className="mb-3"><InlineNotice tone="danger" title="Task not created">{taskError}</InlineNotice></div> : null}
        <div className="form-grid">
          <Field label="Task title" htmlFor="ta-title" className="span-2" required><input id="ta-title" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g. F-8 / F-10 priority collection" /></Field>
          <Field label="Scheduled for" htmlFor="ta-when" required><input id="ta-when" type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} /></Field>
          <Field label="Shift" htmlFor="ta-shift" required>
            <select id="ta-shift" value={shiftLabel} onChange={(e) => setShiftLabel(e.target.value)}>
              <option value="Morning · 06:00–14:00">Morning · 06:00–14:00</option>
              <option value="Evening · 14:00–22:00">Evening · 14:00–22:00</option>
              <option value="Midday · 10:00–18:00">Midday · 10:00–18:00</option>
            </select>
          </Field>
          <Field label="Zone" htmlFor="ta-zone" hint="Used for the topbar zone filter and reports.">
            <select id="ta-zone" value={taskZone} onChange={(e) => setTaskZone(e.target.value)}>
              <option value="">No specific zone</option>
              {state.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </Field>
          <Field label="Notes" htmlFor="ta-notes"><input id="ta-notes" value={taskNotes} onChange={(e) => setTaskNotes(e.target.value)} placeholder="Context for the crew or supervisor" /></Field>
        </div>
        <div className="detail-section">
          <h3>Stops &amp; sample load estimates</h3>
          <p className="helper-text">Estimates are demonstration values entered by the supervisor — no sensor data is used. Unit: cubic metres (m³). Leave blank if unknown.</p>
          <div className="table-wrap">
            <table className="data-table compact-table">
              <thead><tr><th>Stop</th><th>Priority estimate</th><th>Sample load (m³)</th></tr></thead>
              <tbody>
                {selectedPoints.map((id) => {
                  const p = pointById.get(id); const a = state.assessments.find((x) => x.pointId === id)
                  return (
                    <tr key={id}>
                      <td><span className="cell-strong"><strong>{p?.name}</strong><small>{p?.code} · {zoneById.get(p?.zoneId ?? '')?.name ?? 'No zone'}</small></span></td>
                      <td>{a ? <StatusChip status={a.priorityLevel} label={a.priorityScore === null ? 'Insufficient data' : `${humanize(a.priorityLevel)} · ${a.priorityScore}`} /> : '—'}</td>
                      <td><input aria-label={`Sample load for ${p?.name}`} type="number" min={0} step="0.1" value={loads[id] ?? ''} placeholder="Unknown" onChange={(e) => setLoads({ ...loads, [id]: e.target.value })} style={{ maxWidth: 130 }} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {selectedReports.length ? <div className="row row-wrap gap-2 mt-2">{selectedReports.map((id) => { const r = state.reports.find((x) => x.id === id); return r ? <StatusChip key={id} label={`Linked report ${r.reference}`} tone="green" icon={<CheckCircle2 size={13} />} /> : null })}</div> : null}
        </div>
      </Modal>

      <Drawer
        open={Boolean(assignTaskEntity)}
        onClose={() => setAssignTaskId(null)}
        eyebrow="Allocate resources"
        title={assignTaskEntity ? `${assignTaskEntity.taskReference} · ${assignTaskEntity.taskTitle}` : ''}
        width="md"
        footer={<><Button variant="secondary" onClick={() => setAssignTaskId(null)}>Cancel</Button><Button variant="primary" icon={<Truck size={15} />} disabled={!canManage} onClick={allocate}>Allocate truck &amp; driver</Button></>}
      >
        {assignTaskEntity ? (
          <>
            {assignError ? <div className="mb-3"><InlineNotice tone="danger" title="Allocation not saved">{assignError}</InlineNotice></div> : null}
            <div className="drawer-summary">
              <div className="row row-wrap gap-2"><StatusChip status={assignTaskEntity.taskStatus} /><StatusChip label={zoneById.get(assignTaskEntity.zoneId ?? '')?.name ?? 'No zone'} tone="slate" /></div>
              <p>{assignTaskEntity.taskTitle} · {fmtDateTime(assignTaskEntity.scheduledFor)} · {assignTaskEntity.shiftLabel}</p>
            </div>
            <dl className="data-list mb-3">
              <DataRow label="Stops">{pendingLoad.count}</DataRow>
              <DataRow label="Known sample load">{pendingLoad.total} m³{pendingLoad.unknown ? ` + ${pendingLoad.unknown} unknown` : ''}</DataRow>
              <DataRow label="Notes">{assignTaskEntity.notes ?? '—'}</DataRow>
            </dl>
            <Field label="Truck" htmlFor="as-truck" hint="Only in-service trucks with a confirmed own payload capacity can be allocated. Trucks in maintenance or unavailable are disabled." required>
              <select id="as-truck" value={truckId} onChange={(e) => setTruckId(e.target.value)}>
                <option value="">Select truck…</option>
                {state.trucks.map((t) => {
                  const blocked = t.capacityValue === null || ['maintenance', 'unavailable'].includes(t.availability)
                  const reason = t.capacityValue === null ? 'capacity not confirmed — cannot allocate' : ['maintenance', 'unavailable'].includes(t.availability) ? t.availability : t.availability === 'assigned' ? 'currently on an assignment — conflict checked on save' : 'ready'
                  return <option key={t.id} value={t.id} disabled={blocked}>{t.vehicleCode} · {humanize(t.vehicleType)} · {fmtCapacity(t.capacityValue, t.capacityUnit)} · {reason}</option>
                })}
              </select>
            </Field>
            {chosenTruck ? <div className="mt-2 mb-3"><InlineNotice tone={chosenTruck.capacityValue === null || pendingLoad.unknown > 0 ? 'warning' : pendingLoad.total > chosenTruck.capacityValue ? 'danger' : 'success'}>{capacityNote}</InlineNotice></div> : null}
            <Field label="Driver" htmlFor="as-driver" hint="Drivers who are off duty, on leave or inactive cannot be allocated." required>
              <select id="as-driver" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                <option value="">Select driver…</option>
                {state.drivers.map((d) => {
                  const unavailable = ['off_duty', 'on_leave', 'inactive'].includes(d.availability) || d.employmentStatus !== 'active'
                  return <option key={d.id} value={d.id} disabled={unavailable}>{userById.get(d.userId)?.fullName ?? 'Driver'} · {d.employeeCode} · {humanize(d.availability)}{d.assignedTruckId ? ` · linked ${truckById.get(d.assignedTruckId)?.vehicleCode ?? ''}` : ''}</option>
                })}
              </select>
            </Field>
            {chosenTruck && assignTaskEntity.zoneId ? <p className="helper-text">If the chosen truck or driver normally serves another zone, the allocation is still allowed — cross-zone support is permitted when operational demand changes.</p> : null}
            <InlineNotice tone="neutral">Capacity here uses the truck’s own payload capacity, never container capacities (skip 8 m³, trolley 1.1 m³, wheel bin 240 L). After allocation, continue to Route Optimization to propose, confirm and dispatch the route.</InlineNotice>
          </>
        ) : null}
      </Drawer>
    </>
  )
}

/** Keeps hook order stable while reading the sample load of the task being allocated. */
function cancelSafeLoad(taskId: string | undefined, compute: (taskId: string) => { total: number; unknown: number; count: number }) {
  return taskId ? compute(taskId) : { total: 0, unknown: 0, count: 0 }
}
