import React, { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, Compass, Layers3, MapPin, MoveRight, Pencil, Plus, Route, Truck } from 'lucide-react'
import { useApp } from '../../store/AppStore'
import type { Area, Zone } from '../../types/domain'
import { MapCanvas } from '../../components/maps'
import type { MapCircle, MapMarker } from '../../components/maps'
import {
  Button, Card, DataRow, DemoDataTag, Drawer, EmptyState, Field, InlineNotice, KpiCard, Modal, PageHeader,
  SearchBox, SectionTitle, StatusChip, cn, humanize,
} from '../../components/ui'
import { fmtCapacity } from '../../utils/format'

const AREA_TYPES: Area['areaType'][] = ['sector', 'markaz', 'neighbourhood', 'rural_area', 'other']
const ZONE_COLORS = ['#0f766e', '#b45309', '#2563eb', '#6d28d9', '#be123c', '#0e7490', '#4d7c0f']

const AREA_TYPE_LABEL: Record<Area['areaType'], string> = {
  sector: 'Sector', markaz: 'Markaz', neighbourhood: 'Neighbourhood', rural_area: 'Rural area', other: 'Other',
}

type ZoneDraft = Omit<Zone, 'id'>
const emptyZone = (index: number): ZoneDraft => ({ zoneCode: `ZONE-${index}`, name: `Zone ${index}`, description: '', displayColor: ZONE_COLORS[(index - 1) % ZONE_COLORS.length], isActive: true })

type AreaDraft = Omit<Area, 'id'>
const emptyArea = (zoneId: string | null): AreaDraft => ({ zoneId, areaCode: '', name: '', areaType: 'sector', notes: '', isActive: true, mappingConfirmed: false })

export default function AreasPage() {
  const { state, can, saveZone, saveArea, assignPoint, toast } = useApp()
  const canManage = can('areas.manage')
  const globalZone = state.policy.zoneFilter
  const [selectedZone, setSelectedZone] = useState<string>(globalZone !== 'all' ? globalZone : 'all')
  const [query, setQuery] = useState('')
  const [pointQuery, setPointQuery] = useState('')
  const [zoneModal, setZoneModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [zoneDraft, setZoneDraft] = useState<ZoneDraft>(emptyZone(6))
  const [areaModal, setAreaModal] = useState<{ open: boolean; id?: string }>({ open: false })
  const [areaDraft, setAreaDraft] = useState<AreaDraft>(emptyArea(null))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [focusZone, setFocusZone] = useState<Zone | null>(null)

  useEffect(() => { setSelectedZone(globalZone !== 'all' ? globalZone : 'all') }, [globalZone])

  const zoneById = useMemo(() => new Map(state.zones.map((z) => [z.id, z])), [state.zones])
  const areaById = useMemo(() => new Map(state.areas.map((a) => [a.id, a])), [state.areas])

  const zoneStats = useMemo(() => state.zones.map((zone) => {
    const areas = state.areas.filter((a) => a.zoneId === zone.id)
    const points = state.points.filter((p) => p.zoneId === zone.id)
    const containers = state.containers.filter((c) => points.some((p) => p.id === c.pointId))
    const activeTasks = state.tasks.filter((t) => t.zoneId === zone.id && ['assigned', 'in_progress', 'pending'].includes(t.taskStatus))
    const fleet = activeTasks.map((task) => {
      const asg = state.assignments.find((a) => a.taskId === task.id && ['assigned', 'active'].includes(a.assignmentStatus))
      const truck = state.trucks.find((t) => t.id === asg?.truckId)
      const driver = state.drivers.find((d) => d.id === asg?.driverId)
      const driverUser = state.users.find((u) => u.id === driver?.userId)
      return { task, truck, driverName: driverUser?.fullName, assignment: asg }
    }).filter((x) => x.truck)
    return { zone, areas, points, containers, fleet, activeTasks }
  }), [state.zones, state.areas, state.points, state.containers, state.tasks, state.assignments, state.trucks, state.drivers, state.users])

  const areaRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.areas.filter((a) => {
      if (selectedZone !== 'all' && a.zoneId !== selectedZone) return false
      if (!q) return true
      return `${a.areaCode} ${a.name} ${AREA_TYPE_LABEL[a.areaType]} ${zoneById.get(a.zoneId ?? '')?.name ?? 'unassigned'}`.toLowerCase().includes(q)
    }).sort((a, b) => (zoneById.get(a.zoneId ?? '')?.name ?? 'zzz').localeCompare(zoneById.get(b.zoneId ?? '')?.name ?? 'zzz') || a.name.localeCompare(b.name))
  }, [state.areas, selectedZone, query, zoneById])

  const visiblePoints = useMemo(() => state.points.filter((p) => selectedZone === 'all' || p.zoneId === selectedZone), [state.points, selectedZone])
  const pointGroupRows = useMemo(() => {
    const q = pointQuery.trim().toLowerCase()
    return visiblePoints.filter((p) => !q || `${p.code} ${p.name} ${areaById.get(p.areaId ?? '')?.name ?? ''}`.toLowerCase().includes(q)).sort((a, b) => a.code.localeCompare(b.code))
  }, [visiblePoints, pointQuery, areaById])

  // Illustrative zone circles around the centroid of each zone's demo points.
  const zoneOverlays = useMemo<MapCircle[]>(() => state.zones.map<MapCircle | null>((zone) => {
    const pts = state.points.filter((p) => p.zoneId === zone.id && p.latitude !== null && p.longitude !== null)
    if (!pts.length) return null
    const lat = pts.reduce((s, p) => s + (p.latitude ?? 0), 0) / pts.length
    const lng = pts.reduce((s, p) => s + (p.longitude ?? 0), 0) / pts.length
    return { id: `circle-${zone.id}`, lat, lng, radius: 1250, color: zone.displayColor, label: `${zone.name} · illustrative footprint (CDA confirmation required)` }
  }).filter((c): c is MapCircle => Boolean(c)), [state.zones, state.points])

  const markers: MapMarker[] = useMemo(() => visiblePoints.map((p) => ({
    id: p.id, lat: p.latitude ?? 33.7, lng: p.longitude ?? 73.06, kind: 'point',
    tone: p.operationalStatus === 'active' ? 'teal' : p.operationalStatus === 'needs_attention' ? 'amber' : p.operationalStatus === 'under_review' ? 'violet' : 'slate',
    label: p.name, sublabel: `${areaById.get(p.areaId ?? '')?.name ?? 'No area'} · ${humanize(p.pointType)}`, statusLabel: zoneById.get(p.zoneId ?? '')?.name ?? 'Unassigned zone',
  })), [visiblePoints, areaById, zoneById])

  const circles = selectedZone === 'all' ? zoneOverlays : zoneOverlays.filter((c) => c.id === `circle-${selectedZone}`)
  const selectedZoneObj = selectedZone !== 'all' ? zoneById.get(selectedZone) ?? null : null
  const activeZoneStats = focusZone ? zoneStats.find((s) => s.zone.id === focusZone.id) ?? null : null

  const unassignedPoints = state.points.filter((p) => !p.zoneId || !p.areaId).length

  const openZoneModal = (zone?: Zone) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to manage zones.'); return }
    setErrors({})
    if (zone) { setZoneDraft({ zoneCode: zone.zoneCode, name: zone.name, description: zone.description, displayColor: zone.displayColor, isActive: zone.isActive }); setZoneModal({ open: true, id: zone.id }) }
    else { setZoneDraft(emptyZone(state.zones.length + 1)); setZoneModal({ open: true }) }
  }

  const submitZone = () => {
    const e: Record<string, string> = {}
    if (!zoneDraft.zoneCode.trim()) e.zoneCode = 'Zone code is required.'
    else if (state.zones.some((z) => z.zoneCode.toUpperCase() === zoneDraft.zoneCode.trim().toUpperCase() && z.id !== zoneModal.id)) e.zoneCode = 'That zone code is already in use.'
    if (zoneDraft.name.trim().length < 2) e.name = 'Zone name is required.'
    if (!/^#[0-9a-fA-F]{6}$/.test(zoneDraft.displayColor)) e.color = 'Choose a 6-digit hex colour.'
    if (!zoneDraft.description.trim()) e.description = 'Describe the demo grouping and any confirmation caveat.'
    setErrors(e)
    if (Object.keys(e).length) return
    const result = saveZone({ ...zoneDraft, zoneCode: zoneDraft.zoneCode.trim().toUpperCase(), name: zoneDraft.name.trim(), description: zoneDraft.description.trim() }, zoneModal.id)
    if (!result.ok) { toast('danger', 'Could not save zone', result.error); return }
    toast('success', zoneModal.id ? 'Zone updated' : 'Zone added', `${zoneDraft.name.trim()} · UI colour and grouping are demo-only.`)
    setZoneModal({ open: false })
  }

  const openAreaModal = (area?: Area) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to manage areas.'); return }
    setErrors({})
    if (area) { setAreaDraft({ zoneId: area.zoneId, areaCode: area.areaCode, name: area.name, areaType: area.areaType, notes: area.notes ?? '', isActive: area.isActive, mappingConfirmed: area.mappingConfirmed }); setAreaModal({ open: true, id: area.id }) }
    else { setAreaDraft(emptyArea(selectedZone !== 'all' ? selectedZone : state.zones[0]?.id ?? null)); setAreaModal({ open: true }) }
  }

  const submitArea = () => {
    const e: Record<string, string> = {}
    if (!areaDraft.areaCode.trim()) e.areaCode = 'Area code is required.'
    else if (state.areas.some((a) => a.areaCode.toUpperCase() === areaDraft.areaCode.trim().toUpperCase() && a.id !== areaModal.id)) e.areaCode = 'That area code is already in use.'
    if (areaDraft.name.trim().length < 2) e.name = 'Area name is required.'
    if (!areaDraft.zoneId) e.zoneId = 'Choose a zone for this area.'
    setErrors(e)
    if (Object.keys(e).length) return
    const result = saveArea({ ...areaDraft, areaCode: areaDraft.areaCode.trim().toUpperCase(), name: areaDraft.name.trim(), notes: areaDraft.notes?.trim() || null }, areaModal.id)
    if (!result.ok) { toast('danger', 'Could not save area', result.error); return }
    toast('success', areaModal.id ? 'Area updated' : 'Area added', areaModal.id ? 'Points in this area now follow the updated zone grouping.' : `${areaDraft.name.trim()} is ready for point assignment.`)
    setAreaModal({ open: false })
  }

  const movePoint = (pointId: string, areaId: string) => {
    if (!canManage) { toast('warning', 'Administrator role required', 'Switch to the Authority / Admin demo role to re-group points.'); return }
    const area = areaId ? areaById.get(areaId) : null
    const result = assignPoint(pointId, area?.id ?? null, area?.zoneId ?? null)
    const point = state.points.find((p) => p.id === pointId)
    if (!result.ok) toast('danger', 'Could not move point', result.error)
    else toast('success', 'Point re-grouped', `${point?.code ?? 'Point'} → ${area ? `${area.name} (${zoneById.get(area.zoneId ?? '')?.name ?? 'unassigned zone'})` : 'No area / unassigned zone'}. Priority estimates were refreshed.`)
  }

  const showZone = (zoneId: string) => {
    setSelectedZone(zoneId)
    const zone = zoneById.get(zoneId)
    setFocusZone(zone ?? null)
    if (zone) setZoneDraft({ zoneCode: zone.zoneCode, name: zone.name, description: zone.description, displayColor: zone.displayColor, isActive: zone.isActive })
  }

  return (
    <>
      <PageHeader
        eyebrow="Module 03 · Zones and sectors"
        title="Area Management"
        description="Group collection points into demo zones and sectors so dashboards, tasks and routes can be filtered consistently. All five zone names, boundary colours and sector mappings are UI demonstration values and require CDA confirmation before operational use."
        actions={<><DemoDataTag /><Button variant="secondary" icon={<Layers3 size={15} />} disabled={!canManage} onClick={() => openAreaModal()}>Add area</Button><Button variant="primary" icon={<Plus size={16} />} disabled={!canManage} onClick={() => openZoneModal()}>Add zone</Button></>}
      />

      {!canManage ? <div className="mb-4"><InlineNotice tone="info" title="Read-only for your demo role">Zone cards, area mappings and the illustrative overlay are visible to supervisors and officers. Only the Administrator demo role can create or edit zones, areas or point groupings.</InlineNotice></div> : null}

      <div className="kpi-grid">
        <KpiCard label="Demo zones" value={state.zones.length} hint="Fixed five-zone structure · colours are UI-only" icon={<Layers3 size={16} />} />
        <KpiCard label="Active areas" value={state.areas.filter((a) => a.isActive).length} hint={`${state.areas.filter((a) => !a.mappingConfirmed).length} mappings still need CDA confirmation`} tone="blue" icon={<Compass size={16} />} />
        <KpiCard label="Grouped points" value={state.points.filter((p) => p.areaId && p.zoneId).length} hint={`${state.points.length} points in the demo register`} tone="teal" icon={<MapPin size={16} />} />
        <KpiCard label="Awaiting grouping" value={unassignedPoints} hint="Points without a complete area and zone link" tone={unassignedPoints ? 'amber' : 'slate'} icon={<MoveRight size={16} />} />
      </div>

      <SectionTitle title="Zone overview" subtitle="Select a zone card to focus the illustrative map, area table and point grouping panel. Fleet chips show trucks currently allocated to that zone — cross-zone allocation is allowed." />
      <div className="zone-card-grid">
        {zoneStats.map(({ zone, areas, points, containers, fleet }) => (
          <button
            key={zone.id}
            type="button"
            className={cn('zone-card', selectedZone === zone.id && 'selected')}
            style={{ ['--zone-color' as string]: zone.displayColor }}
            onClick={() => showZone(zone.id)}
            aria-pressed={selectedZone === zone.id}
          >
            <span className="zone-card-band" aria-hidden="true" />
            <span className="zone-card-top">
              <span className="zone-card-code">{zone.zoneCode}</span>
              <span className={cn('zone-card-status', zone.isActive ? 'on' : 'off')}>{zone.isActive ? 'Active' : 'Inactive'}</span>
            </span>
            <strong className="zone-card-name">{zone.name}</strong>
            <span className="zone-card-desc">{zone.description}</span>
            <span className="zone-card-stats">
              <span><b>{areas.length}</b> areas</span>
              <span><b>{points.length}</b> points</span>
              <span><b>{containers.reduce((s, c) => s + c.quantity, 0)}</b> containers</span>
            </span>
            <span className="zone-card-fleet">
              <Truck size={13} aria-hidden="true" />
              {fleet.length ? fleet.map((f) => <em key={f.task.id}>{f.truck?.vehicleCode} · {f.task.taskReference.replace('TASK-2026-', '#')}</em>) : <em>No truck currently allocated</em>}
            </span>
            <span className="zone-card-foot">
              <span>Illustrative boundary · CDA confirmation required</span>
              <span className="zone-card-actions">
                <span className="zone-edit-link" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); openZoneModal(zone) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); openZoneModal(zone) } }}><Pencil size={13} /> Edit</span>
                <ArrowRight size={14} />
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="areas-layout section-gap">
        <Card className="map-panel">
          <div className="panel-head">
            <div><h2>Illustrative zone overlay</h2><p>{selectedZone === 'all' ? 'All zones shown as schematic footprints around demo points' : `${selectedZoneObj?.name ?? 'Zone'} footprint and points`}</p></div>
            <span className="panel-meta">{visiblePoints.length} points</span>
          </div>
          <div className="map-panel-body">
            <MapCanvas markers={markers} circles={circles} fitKey={`areas-${selectedZone}-${visiblePoints.length}`} height={430} ariaLabel="Illustrative zone footprint map with collection points" />
          </div>
          <div className="map-footnote zone-disclaimer">
            <InlineNotice tone="warning" title="Boundaries are illustrative, not official">{selectedZoneObj ? selectedZoneObj.description : 'Zone circles are drawn around the average demo coordinates of grouped points. They are not CDA boundaries, and sector-to-zone mappings must be confirmed by the authority before use.'}</InlineNotice>
          </div>
        </Card>

        <div className="stack stack-4">
          <Card className="zone-spotlight" style={{ ['--zone-color' as string]: selectedZoneObj?.displayColor ?? '#0f766e' }}>
            <div className="zone-spotlight-head">
              <div>
                <span className="eyebrow">Selected focus</span>
                <h2>{selectedZoneObj?.name ?? 'All zones'}</h2>
                <p>{selectedZoneObj?.description ?? 'Combined view of every demo zone. Pick a zone card above to inspect and manage one grouping.'}</p>
              </div>
              <StatusChip label="Demo grouping" tone="amber" />
            </div>
            {selectedZoneObj ? (
              <>
                <div className="zone-spotlight-metrics">
                  {(activeZoneStats?.fleet ?? []).map((f) => (
                    <div key={f.task.id} className="zone-fleet-row">
                      <span className="zone-fleet-icon"><Truck size={15} /></span>
                      <div>
                        <strong>{f.truck?.vehicleCode} · {f.task.taskReference}</strong>
                        <small>{f.driverName ?? 'Unassigned driver'} · {humanize(f.task.taskStatus)} · {f.task.taskTitle}</small>
                      </div>
                      <StatusChip status={f.task.taskStatus} />
                    </div>
                  ))}
                  {!(activeZoneStats?.fleet ?? []).length ? <p className="helper-text">No truck is currently allocated to an active task in this zone. Dispatch may still allocate a fleet vehicle from another zone when demand changes.</p> : null}
                </div>
                <div className="zone-crossnote"><Route size={14} /><span><strong>Cross-zone fleet note:</strong> truck allocation is based on availability and capacity, not on the zone label. A truck from another zone can serve this zone when needed.</span></div>
              </>
            ) : (
              <div className="zone-all-fleet">
                {zoneStats.filter((z) => z.fleet.length).map((z) => (
                  <span key={z.zone.id} className="zone-fleet-chip"><i style={{ background: z.zone.displayColor }} />{z.zone.name}: {z.fleet.map((f) => f.truck?.vehicleCode).join(', ')}</span>
                ))}
                <p className="helper-text">Fleet chips come from live demo assignments. Cross-zone deployments are allowed and are recorded in the task audit trail.</p>
              </div>
            )}
          </Card>

          <Card className="coverage-card">
            <div className="panel-head">
              <div><h2>Grouping coverage</h2><p>Points linked to an area and zone</p></div>
              <span className="panel-meta">{state.points.length - unassignedPoints}/{state.points.length}</span>
            </div>
            <div className="coverage-body">
              {zoneStats.map(({ zone, points }) => {
                const pct = state.points.length ? Math.round((points.length / state.points.length) * 100) : 0
                return (
                  <button key={zone.id} type="button" className="coverage-row" onClick={() => showZone(zone.id)}>
                    <span className="coverage-label"><i style={{ background: zone.displayColor }} />{zone.name}</span>
                    <span className="coverage-bar"><span style={{ width: `${pct}%`, background: zone.displayColor }} /></span>
                    <b>{points.length}</b>
                  </button>
                )
              })}
              {state.points.some((p) => !p.zoneId) ? <div className="coverage-unassigned"><span><i />Unassigned zone</span><b>{state.points.filter((p) => !p.zoneId).length}</b></div> : null}
            </div>
          </Card>
        </div>
      </div>

      <div className="section-gap">
        <SectionTitle title="Areas and sector mappings" subtitle="Each area belongs to one demo zone. Updating an area’s zone moves every point linked to that area." action={<Button variant="secondary" size="sm" icon={<Plus size={14} />} disabled={!canManage} onClick={() => openAreaModal()}>Add area</Button>} />
        <div className="filter-bar">
          <SearchBox value={query} onChange={setQuery} placeholder="Search area, code or zone…" ariaLabel="Search areas" />
          <select value={selectedZone} onChange={(e) => setSelectedZone(e.target.value)} aria-label="Filter areas by zone">
            <option value="all">All zones</option>
            {state.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
          <span className="filter-count">{areaRows.length} areas</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Area</th><th>Zone (demo)</th><th>Type</th><th>Points</th><th>CDA mapping</th><th>Status</th><th className="cell-right">Actions</th></tr></thead>
            <tbody>
              {areaRows.map((area) => {
                const pts = state.points.filter((p) => p.areaId === area.id)
                const zone = area.zoneId ? zoneById.get(area.zoneId) : null
                return (
                  <tr key={area.id}>
                    <td><span className="cell-strong"><strong>{area.name}</strong><small><span className="mono">{area.areaCode}</span> · {area.notes ?? 'No notes'}</small></span></td>
                    <td>{zone ? <span className="row gap-2"><i className="zone-dot" style={{ background: zone.displayColor }} />{zone.name}</span> : <span className="muted">Unassigned</span>}</td>
                    <td>{AREA_TYPE_LABEL[area.areaType]}</td>
                    <td><strong>{pts.length}</strong> <span className="muted">points</span></td>
                    <td><StatusChip label={area.mappingConfirmed ? 'Confirmed' : 'Needs CDA confirmation'} tone={area.mappingConfirmed ? 'green' : 'amber'} /></td>
                    <td><StatusChip status={area.isActive ? 'active' : 'inactive'} /></td>
                    <td><div className="cell-actions"><Button variant="ghost" size="sm" icon={<Pencil size={14} />} disabled={!canManage} onClick={() => openAreaModal(area)}>Edit</Button></div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!areaRows.length ? <div className="table-empty"><EmptyState icon={<Compass size={22} />} title="No areas in view" message="Change the zone filter, clear the search or add a new area." /></div> : null}
        </div>
      </div>

      <div className="section-gap">
        <SectionTitle title="Assign or move collection points" subtitle="Choose a new area for a point. Its zone is updated automatically from that area, and priority estimates are refreshed. Changes are saved immediately to local demo storage." />
        <div className="filter-bar">
          <SearchBox value={pointQuery} onChange={setPointQuery} placeholder="Search point code, name or current area…" ariaLabel="Search points to group" />
          <span className="filter-count">{pointGroupRows.length} points in {selectedZone === 'all' ? 'all zones' : (selectedZoneObj?.name ?? 'zone')}</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Point</th><th>Current area</th><th>Current zone</th><th>Assign to area</th><th>Containers</th></tr></thead>
            <tbody>
              {pointGroupRows.map((p) => {
                const cont = state.containers.filter((c) => c.pointId === p.id)
                return (
                  <tr key={p.id}>
                    <td><span className="cell-strong"><strong>{p.code} · {p.name}</strong><small>{p.addressOrLandmark}</small></span></td>
                    <td>{areaById.get(p.areaId ?? '')?.name ?? <span className="amber-text">Unassigned</span>}</td>
                    <td>{zoneById.get(p.zoneId ?? '')?.name ?? <span className="amber-text">Unassigned</span>}</td>
                    <td>
                      <select className="control area-move-select" aria-label={`Assign ${p.code} to an area`} value={p.areaId ?? ''} disabled={!canManage} onChange={(e) => movePoint(p.id, e.target.value)}>
                        <option value="">Unassigned (no area / zone)</option>
                        {state.zones.map((zone) => (
                          <optgroup key={zone.id} label={zone.name}>
                            {state.areas.filter((a) => a.zoneId === zone.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                          </optgroup>
                        ))}
                      </select>
                    </td>
                    <td><span className="muted">{cont.reduce((s, c) => s + c.quantity, 0)} units</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!pointGroupRows.length ? <div className="table-empty"><EmptyState icon={<MapPin size={22} />} title="No points to group" message="No points match this zone and search combination." /></div> : null}
        </div>
      </div>

      <Drawer open={Boolean(focusZone)} onClose={() => setFocusZone(null)} eyebrow={focusZone?.zoneCode} title={focusZone?.name ?? ''} width="md">
        {activeZoneStats ? (
          <>
            <div className="drawer-summary">
              <div className="row row-wrap gap-2"><StatusChip label="UI demo colour" tone="teal" /><span className="chip chip-amber">Mapping requires CDA confirmation</span></div>
              <p>{activeZoneStats.zone.description}</p>
            </div>
            <div className="detail-section">
              <h3>Zone record</h3>
              <dl className="data-list">
                <DataRow label="Zone code"><span className="mono">{activeZoneStats.zone.zoneCode}</span></DataRow>
                <DataRow label="Display colour"><span className="row gap-2"><i className="zone-dot" style={{ background: activeZoneStats.zone.displayColor }} />{activeZoneStats.zone.displayColor}</span></DataRow>
                <DataRow label="Areas">{activeZoneStats.areas.map((a) => a.name).join(', ') || 'None yet'}</DataRow>
                <DataRow label="Collection points">{activeZoneStats.points.map((p) => p.code).join(', ') || 'None yet'}</DataRow>
                <DataRow label="Containers">{activeZoneStats.containers.map((c) => `${c.quantity}× ${c.containerType === 'wheel_bin' ? 'wheel bin' : c.containerType}`).join(', ') || 'None recorded'}</DataRow>
                <DataRow label="Reference capacity total">{(() => {
                  const m3 = activeZoneStats.containers.reduce((s, c) => s + (c.capacityUnit === 'm3' ? c.capacityValue * c.quantity : 0), 0)
                  const litres = activeZoneStats.containers.reduce((s, c) => s + (c.capacityUnit === 'litre' ? c.capacityValue * c.quantity : 0), 0)
                  return `${fmtCapacity(Number(m3.toFixed(2)), 'm3')} + ${litres.toLocaleString('en-GB')} L (container reference only)`
                })()}</DataRow>
              </dl>
            </div>
            <div className="detail-section">
              <h3>Current fleet allocation</h3>
              {activeZoneStats.fleet.length ? activeZoneStats.fleet.map((f) => (
                <div key={f.task.id} className="zone-fleet-row">
                  <span className="zone-fleet-icon"><Truck size={15} /></span>
                  <div><strong>{f.truck?.vehicleCode} · {f.task.taskReference}</strong><small>{f.driverName ?? 'Unassigned driver'} · {humanize(f.task.taskStatus)}</small></div>
                  <StatusChip status={f.task.taskStatus} />
                </div>
              )) : <p className="helper-text">No truck currently allocated on an active or pending task for this zone.</p>}
            </div>
          </>
        ) : null}
      </Drawer>

      <Modal
        open={zoneModal.open}
        onClose={() => setZoneModal({ open: false })}
        title={zoneModal.id ? 'Edit demo zone' : 'Add demo zone'}
        eyebrow="Area Management"
        description="Zone names, colours and groupings are UI demonstration values. Do not treat them as official CDA boundaries."
        footer={<><Button variant="secondary" onClick={() => setZoneModal({ open: false })}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={submitZone}>{zoneModal.id ? 'Save zone' : 'Create zone'}</Button></>}
      >
        <div className="form-grid">
          <Field label="Zone code" htmlFor="zone-code" error={errors.zoneCode} required><input id="zone-code" value={zoneDraft.zoneCode} onChange={(e) => setZoneDraft({ ...zoneDraft, zoneCode: e.target.value.toUpperCase() })} placeholder="ZONE-6" /></Field>
          <Field label="Zone name" htmlFor="zone-name" error={errors.name} required><input id="zone-name" value={zoneDraft.name} onChange={(e) => setZoneDraft({ ...zoneDraft, name: e.target.value })} placeholder="Zone 6" /></Field>
          <Field label="Display colour" htmlFor="zone-color" error={errors.color} hint="UI-only colour for cards, map circles and tables." required>
            <div className="color-input-row">
              <input id="zone-color" type="color" value={/^#[0-9a-fA-F]{6}$/.test(zoneDraft.displayColor) ? zoneDraft.displayColor : '#0f766e'} onChange={(e) => setZoneDraft({ ...zoneDraft, displayColor: e.target.value })} aria-label="Zone display colour picker" />
              <input value={zoneDraft.displayColor} onChange={(e) => setZoneDraft({ ...zoneDraft, displayColor: e.target.value })} placeholder="#0f766e" aria-label="Zone display colour hex value" />
            </div>
          </Field>
          <Field label="Status" htmlFor="zone-active">
            <select id="zone-active" value={zoneDraft.isActive ? 'yes' : 'no'} onChange={(e) => setZoneDraft({ ...zoneDraft, isActive: e.target.value === 'yes' })}><option value="yes">Active</option><option value="no">Inactive</option></select>
          </Field>
          <Field label="Description and caveat" htmlFor="zone-desc" error={errors.description} className="span-2" required><textarea id="zone-desc" value={zoneDraft.description} onChange={(e) => setZoneDraft({ ...zoneDraft, description: e.target.value })} placeholder="What does this demo grouping cover? Note that official mapping requires CDA confirmation." /></Field>
        </div>
        <div className="mt-3"><InlineNotice tone="warning">Renaming or recolouring a zone updates filters and map overlays only. It does not change any official boundary or sector allocation.</InlineNotice></div>
      </Modal>

      <Modal
        open={areaModal.open}
        onClose={() => setAreaModal({ open: false })}
        title={areaModal.id ? 'Edit area' : 'Add area'}
        eyebrow="Area Management"
        description="Areas are sectors, markaz or neighbourhoods grouped under a demo zone. Sector-to-zone links need CDA confirmation."
        footer={<><Button variant="secondary" onClick={() => setAreaModal({ open: false })}>Cancel</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={submitArea}>{areaModal.id ? 'Save area' : 'Create area'}</Button></>}
      >
        <div className="form-grid">
          <Field label="Area code" htmlFor="area-code" error={errors.areaCode} required><input id="area-code" value={areaDraft.areaCode} onChange={(e) => setAreaDraft({ ...areaDraft, areaCode: e.target.value.toUpperCase() })} placeholder="e.g. G-11" /></Field>
          <Field label="Area name" htmlFor="area-name" error={errors.name} required><input id="area-name" value={areaDraft.name} onChange={(e) => setAreaDraft({ ...areaDraft, name: e.target.value })} placeholder="e.g. G-11 Markaz" /></Field>
          <Field label="Area type" htmlFor="area-type" required>
            <select id="area-type" value={areaDraft.areaType} onChange={(e) => setAreaDraft({ ...areaDraft, areaType: e.target.value as Area['areaType'] })}>{AREA_TYPES.map((t) => <option key={t} value={t}>{AREA_TYPE_LABEL[t]}</option>)}</select>
          </Field>
          <Field label="Demo zone" htmlFor="area-zone" error={errors.zoneId} required>
            <select id="area-zone" value={areaDraft.zoneId ?? ''} onChange={(e) => setAreaDraft({ ...areaDraft, zoneId: e.target.value || null })}>
              <option value="">Select zone</option>
              {state.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </Field>
          <Field label="Notes" htmlFor="area-notes" className="span-2"><textarea id="area-notes" value={areaDraft.notes ?? ''} onChange={(e) => setAreaDraft({ ...areaDraft, notes: e.target.value })} placeholder="Context, source of naming or caveats…" /></Field>
          <label className="checkbox-row span-2"><input type="checkbox" checked={areaDraft.isActive} onChange={(e) => setAreaDraft({ ...areaDraft, isActive: e.target.checked })} /> Area is active for demo planning</label>
          <label className="checkbox-row span-2"><input type="checkbox" checked={areaDraft.mappingConfirmed} onChange={(e) => setAreaDraft({ ...areaDraft, mappingConfirmed: e.target.checked })} /> I confirm this zone mapping against an authority-approved source <span className="muted">(leave unchecked for demo-only groupings)</span></label>
        </div>
        {areaModal.id ? <div className="mt-3"><InlineNotice tone="warning">Changing the zone here will re-group every collection point currently linked to this area and refresh their priority estimates.</InlineNotice></div> : null}
      </Modal>
    </>
  )
}
