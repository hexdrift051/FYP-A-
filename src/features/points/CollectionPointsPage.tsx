import React, { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpDown, CheckCircle2, ChevronDown, ChevronUp, Container, History, Layers3, MapPin,
  Navigation, Pencil, Plus, Search, Table2, Trash2, X,
} from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { ContainerDraft, PointDraft } from '../../store/AppStore'
import type { CollectionPoint, ContainerType, PointType, WasteContainer, Zone } from '../../types/domain'
import { DEMO_CONTAINER_REFERENCE, DEMO_NOW } from '../../data/seed'
import { MapCanvas } from '../../components/maps'
import type { MapMarker } from '../../components/maps'
import {
  Button, Card, DataRow, DemoDataTag, Drawer, EmptyState, Field, InlineNotice, KpiCard, Modal, PageHeader,
  SectionTitle, Segmented, SearchBox, SimulatedTag, StatusChip, cn, humanize, statusMeta,
} from '../../components/ui'
import { fmtCapacity, fmtDate, fmtDateTime, relativeToDemo, sortBy } from '../../utils/format'
import type { TableSortDirection } from '../../utils/format'

const POINT_TYPES: PointType[] = ['skip', 'trolley', 'wheel_bin', 'door_to_door', 'green_waste', 'open_dumping', 'other']
const STATUSES: CollectionPoint['operationalStatus'][] = ['active', 'needs_attention', 'under_review', 'inactive']
const CONTAINER_TYPES: ContainerType[] = ['skip', 'trolley', 'wheel_bin', 'other']

function containerDefaults(type: ContainerType, sensorStatus: WasteContainer['sensorStatus'] = 'not_installed'): ContainerDraft {
  const ref = DEMO_CONTAINER_REFERENCE[type as keyof typeof DEMO_CONTAINER_REFERENCE]
  if (ref) return { containerType: type, capacityValue: ref.value, capacityUnit: ref.unit === 'L' ? 'litre' : 'm3', quantity: 1, sensorStatus, containerStatus: 'active' }
  return { containerType: 'other', capacityValue: 0, capacityUnit: 'm3', quantity: 1, sensorStatus, containerStatus: 'active' }
}

function containerTone(point: CollectionPoint): MapMarker['tone'] {
  switch (point.operationalStatus) {
    case 'active': return 'teal'
    case 'needs_attention': return 'amber'
    case 'under_review': return 'violet'
    default: return 'slate'
  }
}

function emptyDraft(zoneId: string, areas: { id: string; zoneId: string | null }[]): PointDraft {
  const area = areas.find((a) => a.zoneId === zoneId) ?? areas[0]
  return {
    code: '', name: '', pointType: 'skip', areaId: area?.id ?? null, zoneId: area?.zoneId ?? null,
    addressOrLandmark: '', latitude: 33.7, longitude: 73.06, operationalStatus: 'active', notes: '',
  }
}

function ContainerEditor({ rows, onChange }: { rows: ContainerDraft[]; onChange: (rows: ContainerDraft[]) => void }) {
  const update = (index: number, patch: Partial<ContainerDraft>) => onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  return (
    <div className="container-editor">
      <div className="container-editor-head">
        <div>
          <strong>Container inventory at this point</strong>
          <small>Container capacities are separate from truck capacity. Skip 8 m³ · Garbage trolley 1.1 m³ · Wheel bin 240 L.</small>
        </div>
        <Button type="button" variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => onChange([...rows, containerDefaults('skip')])}>Add container</Button>
      </div>
      {rows.map((row, index) => {
        const ref = row.containerType !== 'other' ? DEMO_CONTAINER_REFERENCE[row.containerType as keyof typeof DEMO_CONTAINER_REFERENCE] : null
        return (
          <div className="container-row" key={index}>
            <label className="field">
              <span className="sr-only">Container type</span>
              <select value={row.containerType} onChange={(e) => {
                const type = e.target.value as ContainerType
                onChange(rows.map((r, i) => (i === index ? { ...containerDefaults(type, r.sensorStatus), quantity: r.quantity, containerStatus: r.containerStatus } : r)))
              }}>
                {CONTAINER_TYPES.map((t) => <option key={t} value={t}>{t === 'skip' ? 'Garbage skip' : t === 'trolley' ? 'Garbage trolley' : t === 'wheel_bin' ? 'Wheel bin' : 'Other'}</option>)}
              </select>
            </label>
            <label className="field container-cap-field">
              <span className="sr-only">Capacity per container</span>
              <input type="number" min={0} step="0.01" value={row.capacityValue} onChange={(e) => update(index, { capacityValue: Number(e.target.value) })} aria-label="Capacity per container" />
              <span className="unit-suffix">{row.capacityUnit === 'm3' ? 'm³' : row.capacityUnit === 'litre' ? 'L' : 'unit'}</span>
            </label>
            <label className="field container-qty-field">
              <span className="sr-only">Quantity</span>
              <input type="number" min={1} max={50} value={row.quantity} onChange={(e) => update(index, { quantity: Math.max(1, Math.round(Number(e.target.value) || 1)) })} aria-label="Quantity" />
              <span className="unit-suffix">qty</span>
            </label>
            <label className="field">
              <span className="sr-only">Sensor status</span>
              <select value={row.sensorStatus} onChange={(e) => update(index, { sensorStatus: e.target.value as WasteContainer['sensorStatus'] })}>
                <option value="not_installed">Sensor: not installed</option>
                <option value="planned">Sensor: planned</option>
                <option value="connected">Sensor: connected (no fill data)</option>
              </select>
            </label>
            <label className="field">
              <span className="sr-only">Container condition</span>
              <select value={row.containerStatus} onChange={(e) => update(index, { containerStatus: e.target.value as WasteContainer['containerStatus'] })}>
                <option value="active">Active</option>
                <option value="damaged">Damaged</option>
                <option value="unknown">Unknown</option>
                <option value="removed">Removed</option>
              </select>
            </label>
            <button type="button" className="icon-btn container-remove" aria-label="Remove container row" disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, i) => i !== index))}><X size={15} /></button>
            {ref ? <small className="container-ref-note">Reference capacity applied: {ref.label} · {ref.value} {ref.unit}. Adjust only if the actual container differs.</small> : <small className="container-ref-note">Custom container: confirm the capacity and unit from the field record. Do not use truck capacity here.</small>}
          </div>
        )
      })}
    </div>
  )
}

export default function CollectionPointsPage() {
  const { state, can, savePoint, archivePoint, toast, confirm } = useApp()
  const location = useLocation()
  const globalZone = state.policy.zoneFilter
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortKey, setSortKey] = useState<'code' | 'name' | 'zone' | 'status' | 'last'>('code')
  const [sortDir, setSortDir] = useState<TableSortDirection>('asc')
  const [view, setView] = useState<'split' | 'table'>('split')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number; zoom?: number } | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<PointDraft>(() => emptyDraft('z1', state.areas))
  const [containerRows, setContainerRows] = useState<ContainerDraft[]>([containerDefaults('skip')])
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const zoneById = useMemo(() => new Map(state.zones.map((z) => [z.id, z])), [state.zones])
  const areaById = useMemo(() => new Map(state.areas.map((a) => [a.id, a])), [state.areas])
  const pointById = useMemo(() => new Map(state.points.map((p) => [p.id, p])), [state.points])
  const canManage = can('points.manage')

  useEffect(() => {
    const focusId = (location.state as { focusId?: string; focusAt?: number } | null)?.focusId
    if (focusId && pointById.has(focusId)) {
      setSelectedId(focusId)
      const p = pointById.get(focusId)!
      setMapFocus({ lat: p.latitude ?? 33.7, lng: p.longitude ?? 73.06, zoom: 14 })
    }
  }, [location.state, pointById])

  const scoped = useMemo(() => state.points.filter((p) => globalZone === 'all' || p.zoneId === globalZone), [state.points, globalZone])
  const selected = selectedId ? pointById.get(selectedId) ?? null : null
  const selectedContainers = selected ? state.containers.filter((c) => c.pointId === selected.id) : []
  const selectedAssessment = selected ? state.assessments.find((a) => a.pointId === selected.id) : null
  const selectedHistory = selected ? state.collectionRecords.filter((r) => r.pointId === selected.id).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)) : []
  const selectedReports = selected ? state.reports.filter((r) => r.collectionPointId === selected.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)) : []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = scoped.filter((p) => {
      if (typeFilter !== 'all' && p.pointType !== typeFilter) return false
      if (statusFilter !== 'all' && p.operationalStatus !== statusFilter) return false
      if (!q) return true
      return `${p.code} ${p.name} ${p.addressOrLandmark} ${areaById.get(p.areaId ?? '')?.name ?? ''} ${zoneById.get(p.zoneId ?? '')?.name ?? ''}`.toLowerCase().includes(q)
    })
    return sortBy(rows, (p) => {
      switch (sortKey) {
        case 'name': return p.name
        case 'zone': return zoneById.get(p.zoneId ?? '')?.name ?? 'zzz'
        case 'status': return p.operationalStatus
        case 'last': return p.lastCollectedAt ?? ''
        default: return p.code
      }
    }, sortDir)
  }, [scoped, query, typeFilter, statusFilter, sortKey, sortDir, areaById, zoneById])

  const filterKey = useMemo(() => filtered.map((p) => p.id).join('|'), [filtered])
  useEffect(() => { setMapFocus(null) }, [filterKey])

  const markers: MapMarker[] = useMemo(() => filtered.map((p) => ({
    id: p.id, lat: p.latitude ?? 33.7, lng: p.longitude ?? 73.06, kind: 'point', tone: containerTone(p),
    label: p.name, sublabel: `${p.code} · ${areaById.get(p.areaId ?? '')?.name ?? 'No area'} · ${humanize(p.pointType)}`,
    statusLabel: statusMeta(p.operationalStatus).label, selected: p.id === selectedId,
    onSelect: () => { setSelectedId(p.id); setMapFocus(null) },
  })), [filtered, areaById, selectedId])

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setSortDir('asc') }
  }

  const sortIcon = (key: typeof sortKey) => sortKey === key ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ArrowUpDown size={11} />

  const openAdd = () => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to add collection points.'); return }
    setEditingId(null)
    const zone = globalZone !== 'all' ? globalZone : 'z1'
    setDraft(emptyDraft(zone, state.areas))
    setContainerRows([containerDefaults('skip')])
    setFormErrors({})
    setModalOpen(true)
  }

  const openEdit = (point: CollectionPoint) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to edit collection points.'); return }
    setEditingId(point.id)
    setDraft({
      code: point.code, name: point.name, pointType: point.pointType, areaId: point.areaId, zoneId: point.zoneId,
      addressOrLandmark: point.addressOrLandmark, latitude: point.latitude ?? 33.7, longitude: point.longitude ?? 73.06,
      operationalStatus: point.operationalStatus, notes: point.notes ?? '',
    })
    const rows = state.containers.filter((c) => c.pointId === point.id).map((c) => ({
      containerType: c.containerType, capacityValue: c.capacityValue, capacityUnit: c.capacityUnit, quantity: c.quantity, sensorStatus: c.sensorStatus, containerStatus: c.containerStatus,
    }))
    setContainerRows(rows.length ? rows : [containerDefaults('skip')])
    setFormErrors({})
    setModalOpen(true)
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!draft.code.trim()) e.code = 'Point code is required.'
    else if (state.points.some((p) => p.code.toUpperCase() === draft.code.trim().toUpperCase() && p.id !== editingId)) e.code = 'That point code is already in use.'
    if (draft.name.trim().length < 3) e.name = 'Enter a descriptive point name (at least 3 characters).'
    if (!draft.areaId) e.areaId = 'Assign the point to an area.'
    if (!draft.addressOrLandmark.trim()) e.address = 'Add a landmark or street reference.'
    if (!Number.isFinite(draft.latitude) || draft.latitude < 33.3 || draft.latitude > 34.0) e.latitude = 'Latitude must be a demo Islamabad-region value between 33.3 and 34.0.'
    if (!Number.isFinite(draft.longitude) || draft.longitude < 72.7 || draft.longitude > 73.5) e.longitude = 'Longitude must be a demo Islamabad-region value between 72.7 and 73.5.'
    if (!containerRows.length) e.containers = 'Add at least one container.'
    containerRows.forEach((c, i) => {
      if (!(c.capacityValue > 0)) e.containers = `Container row ${i + 1}: capacity must be greater than zero.`
      if (!(c.quantity >= 1)) e.containers = `Container row ${i + 1}: quantity must be at least 1.`
    })
    return e
  }

  const submit = () => {
    const e = validate()
    setFormErrors(e)
    if (Object.keys(e).length) return
    const area = draft.areaId ? areaById.get(draft.areaId) : null
    const payload: PointDraft = { ...draft, zoneId: area?.zoneId ?? draft.zoneId, code: draft.code.trim().toUpperCase(), name: draft.name.trim(), addressOrLandmark: draft.addressOrLandmark.trim(), notes: draft.notes.trim() }
    const result = savePoint(payload, containerRows, editingId ?? undefined)
    if (!result.ok) { toast('danger', 'Could not save collection point', result.error); return }
    toast('success', editingId ? 'Collection point updated' : 'Collection point added', `${payload.code} · ${payload.name}. Demo data saved on this device.`)
    setModalOpen(false)
    if (editingId) setSelectedId(editingId)
  }

  const handleArchive = (point: CollectionPoint) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to archive points.'); return }
    confirm({
      title: `Archive ${point.code}?`, message: `${point.name} will be marked inactive. Its containers, history and reports are kept for audit. You can reactivate it later by editing the point.`, confirmLabel: 'Archive point', tone: 'danger',
      onConfirm: () => {
        const result = archivePoint(point.id)
        if (!result.ok) toast('danger', 'Could not archive point', result.error)
        else toast('success', 'Collection point archived', `${point.code} is now inactive. History was retained.`)
      },
    })
  }

  const areaOptions = state.areas.filter((a) => !draft.zoneId || a.zoneId === draft.zoneId)
  const zoneForDraft = draft.zoneId as string | null

  return (
    <>
      <PageHeader
        eyebrow="Module 02 · Operations register"
        title="Collection Points"
        description="Register every physical pickup location once, with its own containers, zone grouping and demo map pin. Container capacities are recorded separately from truck capacity, and sensor status defaults to “Not installed” — no fill levels are invented."
        actions={<><DemoDataTag /><Button variant="primary" icon={<Plus size={16} />} onClick={openAdd}>Add collection point</Button></>}
      />

      {!canManage ? (
        <div className="mb-4"><InlineNotice tone="info" title="Read-only for your demo role">You can browse points, containers and maps. Adding, editing or archiving points requires the Administrator demo role (or Preview all modules for documentation screenshots).</InlineNotice></div>
      ) : null}

      <div className="kpi-grid">
        <KpiCard label="Points in view" value={scoped.length} hint={globalZone === 'all' ? 'All demo zones · Islamabad region' : `Filtered by ${zoneById.get(globalZone)?.name ?? 'selected zone'}`} icon={<MapPin size={16} />} />
        <KpiCard label="Active points" value={scoped.filter((p) => p.operationalStatus === 'active').length} hint="Open and available for collection tasks" tone="teal" icon={<CheckCircle2 size={16} />} />
        <KpiCard label="Needs attention" value={scoped.filter((p) => p.operationalStatus === 'needs_attention').length} hint="Condition or access follow-up flagged for review" tone="amber" icon={<AlertTriangle size={16} />} />
        <KpiCard label="Container records" value={state.containers.filter((c) => scoped.some((p) => p.id === c.pointId)).reduce((sum, c) => sum + c.quantity, 0)} hint="Physical container units across points in view" tone="blue" icon={<Container size={16} />} />
      </div>

      <div className="filter-bar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search code, point, landmark or area…" ariaLabel="Search collection points" />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by point type">
          <option value="all">All point types</option>
          {POINT_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by operational status">
          <option value="all">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{statusMeta(s).label}</option>)}
        </select>
        <Segmented value={view} onChange={setView} ariaLabel="Toggle points layout" options={[{ value: 'split', label: 'Map + list' }, { value: 'table', label: 'Table focus' }]} />
        <span className="filter-count">{filtered.length} of {scoped.length} points · {globalZone === 'all' ? 'all zones' : zoneById.get(globalZone)?.name}</span>
      </div>

      <div className="points-layout">
        <Card className="map-panel">
          <div className="panel-head">
            <div><h2>Demo point map</h2><p>OpenStreetMap tiles · demo pins, not verified CDA locations</p></div>
            <span className="panel-meta">{filtered.length} pins</span>
          </div>
          <div className="map-panel-body">
            <MapCanvas
              markers={markers}
              fitKey={`${globalZone}-${filterKey}`}
              focus={mapFocus}
              height={470}
              ariaLabel="Map of collection points with demo coordinates"
              loading={false}
            />
          </div>
          <div className="map-footnote"><span><i className="legend-dot teal" /> Active</span><span><i className="legend-dot amber" /> Needs attention</span><span><i className="legend-dot violet" /> Under review</span><span><i className="legend-dot slate" /> Inactive</span><span className="map-footnote-note">Click a pin to inspect the point. Coordinates are synthetic demonstration values.</span></div>
        </Card>

        <Card className="points-side">
          <div className="panel-head">
            <div><h2>Points in current view</h2><p>Sorted by {sortKey === 'code' ? 'point code' : sortKey === 'last' ? 'last pickup' : sortKey} · {sortDir === 'asc' ? 'ascending' : 'descending'}</p></div>
            <div className="row gap-1">
              <button type="button" className="icon-btn" aria-label="Sort by name" title="Sort by name" onClick={() => { if (sortKey === 'name') setSortDir((d) => d === 'asc' ? 'desc' : 'asc'); else { setSortKey('name'); setSortDir('asc') } }}><ArrowUpDown size={15} /></button>
            </div>
          </div>
          <div className="points-list">
            {filtered.length ? filtered.map((p) => {
              const cont = state.containers.filter((c) => c.pointId === p.id)
              return (
                <button key={p.id} type="button" className={cn('point-list-item', selectedId === p.id && 'selected')} onClick={() => { setSelectedId(p.id); setMapFocus({ lat: p.latitude ?? 33.7, lng: p.longitude ?? 73.06, zoom: 14 }) }}>
                  <span className={cn('point-list-pin', `tone-${containerTone(p)}`)}><MapPin size={15} /></span>
                  <span className="point-list-copy">
                    <span className="point-list-top"><strong>{p.code}</strong><StatusChip status={p.operationalStatus} /></span>
                    <span className="point-list-name">{p.name}</span>
                    <small>{areaById.get(p.areaId ?? '')?.name ?? 'No area'} · {zoneById.get(p.zoneId ?? '')?.name ?? 'Unassigned zone'}</small>
                    <span className="point-list-meta">
                      <em>{humanize(p.pointType)}</em>
                      <em>{cont.reduce((n, c) => n + c.quantity, 0)} container{cont.reduce((n, c) => n + c.quantity, 0) === 1 ? '' : 's'}</em>
                      <em>Last pickup {relativeToDemo(p.lastCollectedAt, DEMO_NOW)}</em>
                    </span>
                  </span>
                  <span className="point-list-arrow"><Navigation size={14} /></span>
                </button>
              )
            }) : (
              <EmptyState icon={<Search size={22} />} title="No collection points match" message="Try a different search, point type or status. The topbar zone filter also narrows this list." action={<Button variant="secondary" size="sm" onClick={() => { setQuery(''); setTypeFilter('all'); setStatusFilter('all') }}>Clear filters</Button>} />
            )}
          </div>
        </Card>
      </div>

      <div className="section-gap">
        <SectionTitle title="Point register" subtitle="Complete demo register for the current zone and filters. Click a row to open the inspection panel." action={<span className="kv-inline"><strong>{filtered.length}</strong> rows</span>} />
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th><button type="button" onClick={() => toggleSort('code')}>Code {sortIcon('code')}</button></th>
                <th><button type="button" onClick={() => toggleSort('name')}>Collection point {sortIcon('name')}</button></th>
                <th><button type="button" onClick={() => toggleSort('zone')}>Area / zone {sortIcon('zone')}</button></th>
                <th>Type</th>
                <th>Containers</th>
                <th><button type="button" onClick={() => toggleSort('last')}>Last pickup {sortIcon('last')}</button></th>
                <th><button type="button" onClick={() => toggleSort('status')}>Status {sortIcon('status')}</button></th>
                <th className="cell-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const cont = state.containers.filter((c) => c.pointId === p.id)
                return (
                  <tr key={p.id} className={cn('clickable', selectedId === p.id && 'selected')} onClick={() => setSelectedId(p.id)}>
                    <td><span className="cell-mono">{p.code}</span></td>
                    <td><span className="cell-strong"><strong>{p.name}</strong><small>{p.addressOrLandmark}</small></span></td>
                    <td><span className="cell-strong"><strong>{areaById.get(p.areaId ?? '')?.name ?? 'No area'}</strong><small>{zoneById.get(p.zoneId ?? '')?.name ?? 'Unassigned zone'}</small></span></td>
                    <td><StatusChip status={p.pointType} /></td>
                    <td><span className="cell-strong"><strong>{cont.reduce((n, c) => n + c.quantity, 0)} units</strong><small>{cont.map((c) => `${c.quantity}× ${c.containerType === 'wheel_bin' ? 'wheel bin' : c.containerType}`).join(', ') || 'None recorded'}</small></span></td>
                    <td><span className="cell-strong"><strong>{fmtDate(p.lastCollectedAt, false)}</strong><small>{relativeToDemo(p.lastCollectedAt, DEMO_NOW)}</small></span></td>
                    <td><StatusChip status={p.operationalStatus} /></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="cell-actions">
                        <button type="button" className="icon-btn" aria-label={`Inspect ${p.code}`} title="Inspect" onClick={() => setSelectedId(p.id)}><Search size={15} /></button>
                        <button type="button" className="icon-btn" aria-label={`Edit ${p.code}`} title={canManage ? 'Edit point' : 'Administrator demo role required'} disabled={!canManage} onClick={() => openEdit(p)}><Pencil size={15} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!filtered.length ? <div className="table-empty"><EmptyState icon={<Layers3 size={22} />} title="Nothing to show" message="No points match the current filters and zone selection." /></div> : null}
        </div>
      </div>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        eyebrow={selected ? `${selected.code} · ${zoneById.get(selected.zoneId ?? '')?.name ?? 'Unassigned zone'}` : undefined}
        title={selected?.name ?? ''}
        width="lg"
        footer={selected ? (
          <>
            <Button variant="secondary" icon={<Pencil size={15} />} disabled={!canManage} onClick={() => openEdit(selected)}>Edit point</Button>
            {selected.operationalStatus !== 'inactive' ? <Button variant="danger" icon={<Trash2 size={15} />} disabled={!canManage} onClick={() => handleArchive(selected)}>Archive point</Button> : null}
          </>
        ) : undefined}
      >
        {selected ? (
          <>
            <div className="drawer-summary">
              <div className="row row-wrap gap-2"><StatusChip status={selected.operationalStatus} /><StatusChip status={selected.pointType} /><span className="chip chip-slate">Demo pin</span></div>
              <p>{selected.addressOrLandmark}</p>
              <div className="kv-inline"><span><strong>Lat</strong> {selected.latitude?.toFixed(4) ?? '—'}</span><span><strong>Lng</strong> {selected.longitude?.toFixed(4) ?? '—'}</span><span><strong>Area</strong> {areaById.get(selected.areaId ?? '')?.name ?? 'Not assigned'}</span></div>
            </div>

            <div className="detail-section">
              <h3>Point record</h3>
              <dl className="data-list">
                <DataRow label="Point code"><span className="mono">{selected.code}</span></DataRow>
                <DataRow label="Zone">{zoneById.get(selected.zoneId ?? '')?.name ?? 'Unassigned'} {selected.zoneId ? <span className="muted">· demo grouping</span> : null}</DataRow>
                <DataRow label="Last completed pickup">{fmtDateTime(selected.lastCollectedAt)} <span className="muted">({relativeToDemo(selected.lastCollectedAt, DEMO_NOW)})</span></DataRow>
                <DataRow label="Record updated">{fmtDateTime(selected.updatedAt)}</DataRow>
                <DataRow label="Field notes">{selected.notes ?? 'No notes recorded.'}</DataRow>
              </dl>
            </div>

            <div className="detail-section">
              <h3>Containers at this point</h3>
              {selectedContainers.length ? (
                <div className="drawer-container-list">
                  {selectedContainers.map((c) => (
                    <div className="drawer-container-row" key={c.id}>
                      <span className="drawer-container-icon"><Container size={16} /></span>
                      <div>
                        <strong>{c.quantity}× {c.containerType === 'skip' ? 'Garbage skip' : c.containerType === 'trolley' ? 'Garbage trolley' : c.containerType === 'wheel_bin' ? 'Wheel bin' : 'Other container'}</strong>
                        <small>{fmtCapacity(c.capacityValue, c.capacityUnit)} each · {humanize(c.containerStatus)}</small>
                      </div>
                      <StatusChip status={c.sensorStatus} label={`Sensor: ${statusMeta(c.sensorStatus).label}`} />
                    </div>
                  ))}
                  <p className="helper-text">No fill-level percentage is shown: sensors are not connected in this demo. Container capacity is never used to infer truck capacity.</p>
                </div>
              ) : <InlineNotice tone="neutral">No containers recorded at this point yet.</InlineNotice>}
            </div>

            <div className="detail-section">
              <h3>Simulated priority estimate</h3>
              {selectedAssessment ? (
                <div className="drawer-priority">
                  <div className="row row-between gap-2">
                    <StatusChip status={selectedAssessment.priorityLevel} label={selectedAssessment.priorityLevel === 'high' ? 'High priority' : selectedAssessment.priorityLevel === 'medium' ? 'Medium priority' : selectedAssessment.priorityLevel === 'low' ? 'Low priority' : 'Insufficient data'} />
                    <strong className="drawer-priority-score">{selectedAssessment.priorityScore === null ? 'No score' : `${selectedAssessment.priorityScore}/100`}</strong>
                  </div>
                  <p>{selectedAssessment.explanation}</p>
                  <SimulatedTag>Simulated priority estimate — model/API not connected</SimulatedTag>
                </div>
              ) : null}
            </div>

            <div className="detail-section">
              <h3>Collection history</h3>
              {selectedHistory.length ? (
                <div className="timeline">
                  {selectedHistory.map((record) => (
                    <div key={record.id} className={cn('timeline-item', record.outcome !== 'completed' && 'warn')}>
                      <strong>{humanize(record.outcome)} · {record.collectedLoadValue !== null ? fmtCapacity(record.collectedLoadValue, record.collectedLoadUnit) : 'No load recorded'}</strong>
                      <span>{record.notes ?? 'No driver note attached.'}{record.outcome !== 'completed' ? ' Follow-up flag raised for supervisor review.' : ''}</span>
                      <time>{fmtDateTime(record.recordedAt)} · {state.drivers.find((d) => d.id === record.driverId)?.employeeCode ?? 'Driver'} · demo record</time>
                    </div>
                  ))}
                </div>
              ) : <p className="helper-text">No completed collection records yet. Priority evidence will stay limited until history exists.</p>}
            </div>

            <div className="detail-section">
              <h3>Resident reports linked to this point ({selectedReports.length})</h3>
              {selectedReports.length ? (
                <div className="drawer-linked-reports">
                  {selectedReports.slice(0, 6).map((r) => (
                    <div key={r.id} className="drawer-linked-report">
                      <div><strong>{r.reference} · {humanize(r.reportType)}</strong><small>{r.description}</small></div>
                      <StatusChip status={r.status} />
                    </div>
                  ))}
                </div>
              ) : <p className="helper-text">No citizen reports have been linked to this point.</p>}
            </div>

            <div className="detail-section">
              <h3>Local audit trail</h3>
              <div className="timeline">
                {state.auditLogs.filter((a) => a.entityId === selected.id).slice(0, 5).map((a) => (
                  <div key={a.id} className="timeline-item"><strong>{a.action}</strong><span>{a.details} · {a.actorName}</span><time>{fmtDateTime(a.createdAt)}</time></div>
                ))}
                {!state.auditLogs.some((a) => a.entityId === selected.id) ? <p className="helper-text">No demo audit entries for this seeded point yet.</p> : null}
              </div>
            </div>
          </>
        ) : null}
      </Drawer>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        eyebrow={editingId ? 'Collection point record' : 'New collection point'}
        title={editingId ? `Edit ${draft.code || 'point'}` : 'Add a collection point'}
        description="Use field-confirmed details. The pin is a synthetic demo coordinate and does not represent a CDA-verified location."
        footer={<><Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={submit}>{editingId ? 'Save changes' : 'Create point'}</Button></>}
      >
        <div className="form-grid">
          <Field label="Point code" htmlFor="cp-code" error={formErrors.code} hint="Example: CP-F8-03" required>
            <input id="cp-code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} placeholder="CP-XX-00" />
          </Field>
          <Field label="Point name" htmlFor="cp-name" error={formErrors.name} required>
            <input id="cp-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. F-8/3 Green Waste Point" />
          </Field>
          <Field label="Point type" htmlFor="cp-type" required>
            <select id="cp-type" value={draft.pointType} onChange={(e) => setDraft({ ...draft, pointType: e.target.value as PointType })}>
              {POINT_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
            </select>
          </Field>
          <Field label="Operational status" htmlFor="cp-status" required>
            <select id="cp-status" value={draft.operationalStatus} onChange={(e) => setDraft({ ...draft, operationalStatus: e.target.value as CollectionPoint['operationalStatus'] })}>
              {STATUSES.map((s) => <option key={s} value={s}>{statusMeta(s).label}</option>)}
            </select>
          </Field>
          <Field label="Zone (demo grouping)" htmlFor="cp-zone" hint="Zone colours and sector mappings require CDA confirmation.">
            <select id="cp-zone" value={draft.zoneId ?? ''} onChange={(e) => {
              const zoneId = e.target.value || null
              const validArea = state.areas.find((a) => a.id === draft.areaId && a.zoneId === zoneId) ?? state.areas.find((a) => a.zoneId === zoneId)
              setDraft({ ...draft, zoneId, areaId: validArea?.id ?? null })
            }}>
              <option value="">Unassigned zone</option>
              {state.zones.map((z: Zone) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </Field>
          <Field label="Area / sector" htmlFor="cp-area" error={formErrors.areaId} required>
            <select id="cp-area" value={draft.areaId ?? ''} onChange={(e) => {
              const area = state.areas.find((a) => a.id === e.target.value)
              setDraft({ ...draft, areaId: area?.id ?? null, zoneId: area?.zoneId ?? draft.zoneId })
            }}>
              <option value="">Select area</option>
              {areaOptions.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.areaCode}</option>)}
            </select>
          </Field>
          <Field label="Address or landmark" htmlFor="cp-address" error={formErrors.address} className="span-2" required>
            <input id="cp-address" value={draft.addressOrLandmark} onChange={(e) => setDraft({ ...draft, addressOrLandmark: e.target.value })} placeholder="Street, market side, nearest landmark" />
          </Field>
          <Field label="Demo latitude" htmlFor="cp-lat" error={formErrors.latitude} hint="Between 33.3 and 34.0 for this Islamabad demo" required>
            <input id="cp-lat" type="number" step="0.0001" value={draft.latitude} onChange={(e) => setDraft({ ...draft, latitude: Number(e.target.value) })} />
          </Field>
          <Field label="Demo longitude" htmlFor="cp-lng" error={formErrors.longitude} hint="Between 72.7 and 73.5 for this Islamabad demo" required>
            <input id="cp-lng" type="number" step="0.0001" value={draft.longitude} onChange={(e) => setDraft({ ...draft, longitude: Number(e.target.value) })} />
          </Field>
          <Field label="Field notes" htmlFor="cp-notes" className="span-2" hint="Access constraints, condition observations or mapping caveats.">
            <textarea id="cp-notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Optional notes for supervisors and officers…" />
          </Field>
        </div>
        <div className="divider" />
        {formErrors.containers ? <div className="mb-2"><InlineNotice tone="danger">{formErrors.containers}</InlineNotice></div> : null}
        <ContainerEditor rows={containerRows} onChange={setContainerRows} />
      </Modal>
    </>
  )
}
