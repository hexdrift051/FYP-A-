import type {
  CitizenReport,
  CollectionPoint,
  CollectionRecord,
  PriorityAssessment,
  PriorityFactor,
  PriorityLevel,
} from '../types/domain'

export const PRIORITY_MODEL = {
  name: 'frontend-demo-heuristic',
  version: '0.1',
  label: 'Simulated priority estimate — model/API not connected',
  reportWindowDays: 14,
} as const

const DAY_MS = 86_400_000

function daysBetween(iso: string, nowIso: string) {
  return Math.max(0, (new Date(nowIso).getTime() - new Date(iso).getTime()) / DAY_MS)
}

/**
 * Transparent, configurable demo heuristic. It is deliberately NOT a trained ML model.
 * Only verified reports and completed/saved collection history contribute.
 */
export function computePriorityForPoint(
  point: CollectionPoint,
  allReports: CitizenReport[],
  allRecords: CollectionRecord[],
  nowIso: string,
): PriorityAssessment {
  const verifiedReports = allReports.filter(
    (report) =>
      report.collectionPointId === point.id &&
      report.status === 'verified' &&
      daysBetween(report.submittedAt, nowIso) <= PRIORITY_MODEL.reportWindowDays,
  )

  const completedRecords = allRecords
    .filter((record) => record.pointId === point.id && record.outcome === 'completed')
    .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())

  const completedTimes = completedRecords.map((record) => new Date(record.recordedAt).getTime())
  if (point.lastCollectedAt) completedTimes.push(new Date(point.lastCollectedAt).getTime())
  const lastCollectionMs = completedTimes.length ? Math.max(...completedTimes) : null
  const daysSinceLastCollection = lastCollectionMs === null ? null : Math.max(0, (new Date(nowIso).getTime() - lastCollectionMs) / DAY_MS)

  const recentPickups = completedRecords.filter(
    (record) => daysBetween(record.recordedAt, nowIso) <= PRIORITY_MODEL.reportWindowDays,
  ).length
  const hasHistory = completedRecords.length > 0 || point.lastCollectedAt !== null
  const collectionFrequencyIndicator = completedRecords.length > 0 ? recentPickups : null

  const factors: PriorityFactor[] = []

  let elapsedContribution = 0
  if (daysSinceLastCollection === null) {
    factors.push({ label: 'Time since last pickup', detail: 'No completed pickup date on record', contribution: 0 })
  } else if (daysSinceLastCollection >= 4) elapsedContribution = 45
  else if (daysSinceLastCollection >= 3) elapsedContribution = 38
  else if (daysSinceLastCollection >= 2) elapsedContribution = 30
  else if (daysSinceLastCollection >= 1) elapsedContribution = 18
  else elapsedContribution = 6
  if (daysSinceLastCollection !== null) {
    factors.push({
      label: 'Time since last pickup',
      detail: `${daysSinceLastCollection.toFixed(1)} days since the last completed pickup`,
      contribution: elapsedContribution,
    })
  }

  let frequencyContribution = 0
  if (collectionFrequencyIndicator !== null) {
    if (recentPickups === 0) frequencyContribution = 20
    else if (recentPickups === 1) frequencyContribution = 16
    else if (recentPickups === 2) frequencyContribution = 10
    else frequencyContribution = 4
    factors.push({
      label: 'Collection frequency',
      detail: `${recentPickups} completed pickup${recentPickups === 1 ? '' : 's'} in the last 14 days`,
      contribution: frequencyContribution,
    })
  } else {
    factors.push({ label: 'Collection frequency', detail: 'No collection history records available', contribution: 0 })
  }

  let reportContribution = 0
  if (verifiedReports.length >= 3) reportContribution = 25
  else if (verifiedReports.length === 2) reportContribution = 20
  else if (verifiedReports.length === 1) reportContribution = 12
  factors.push({
    label: 'Verified resident reports',
    detail: `${verifiedReports.length} verified report${verifiedReports.length === 1 ? '' : 's'} in the last 14 days (unverified reports excluded)`,
    contribution: reportContribution,
  })

  let contextContribution = 2
  let contextDetail = 'Standard collection point in an active area'
  if (point.pointType === 'open_dumping') {
    contextContribution = 8
    contextDetail = 'Open-dumping hotspot — illegal dumping can reappear quickly'
  } else if (point.pointType === 'green_waste') {
    contextContribution = 4
    contextDetail = 'Green-waste point with seasonal volume variation'
  } else if (point.operationalStatus === 'needs_attention') {
    contextContribution = 5
    contextDetail = 'Point is marked as needing attention'
  } else if (point.operationalStatus === 'under_review') {
    contextContribution = 3
    contextDetail = 'Point details or boundary are under review'
  }
  factors.push({ label: 'Location & context', detail: contextDetail, contribution: contextContribution })

  const dataCompleteness = 35 + (collectionFrequencyIndicator !== null ? 20 : 0) + 25 + 20 // 80–100
  const noUsableEvidence = daysSinceLastCollection === null || (completedRecords.length === 0 && verifiedReports.length === 0)

  let priorityLevel: PriorityLevel
  let priorityScore: number | null
  if (noUsableEvidence) {
    priorityLevel = 'insufficient_data'
    priorityScore = null
    factors.push({
      label: 'Assessment held',
      detail: 'Insufficient history and verified-report evidence. Field check or more collection records are required.',
      contribution: 0,
    })
  } else {
    priorityScore = Math.min(100, elapsedContribution + frequencyContribution + reportContribution + contextContribution)
    priorityLevel = priorityScore >= 60 ? 'high' : priorityScore >= 38 ? 'medium' : 'low'
  }

  const elapsedText =
    daysSinceLastCollection === null
      ? 'no completed pickup on record'
      : `${daysSinceLastCollection.toFixed(1)} days since last pickup`
  const reportText = `${verifiedReports.length} verified report${verifiedReports.length === 1 ? '' : 's'}`
  const frequencyText =
    collectionFrequencyIndicator === null
      ? 'collection history is limited'
      : recentPickups <= 1
        ? 'low pickup frequency'
        : 'regular pickup frequency'

  const explanation =
    priorityLevel === 'insufficient_data'
      ? `Insufficient evidence: ${elapsedText}, and ${verifiedReports.length === 0 ? 'no verified reports' : reportText}. No score is forced.`
      : `${elapsedText.charAt(0).toUpperCase() + elapsedText.slice(1)} + ${reportText} + ${frequencyText}${point.pointType === 'open_dumping' ? ' + open-dumping hotspot context' : ''}.`

  return {
    id: `pa-${point.id}`,
    pointId: point.id,
    priorityScore,
    priorityLevel,
    daysSinceLastCollection,
    collectionFrequencyIndicator,
    verifiedReportCount: verifiedReports.length,
    conditionSummary: contextDetail,
    explanation,
    factors,
    dataCompleteness,
    modelName: PRIORITY_MODEL.name,
    modelVersion: PRIORITY_MODEL.version,
    isDemoEstimate: true,
    assessedAt: nowIso,
  }
}

export function computeAllPriorities(
  points: CollectionPoint[],
  reports: CitizenReport[],
  records: CollectionRecord[],
  nowIso: string,
) {
  return points.map((point) => computePriorityForPoint(point, reports, records, nowIso))
}

export function priorityLabel(level: PriorityLevel) {
  switch (level) {
    case 'high':
      return 'High priority'
    case 'medium':
      return 'Medium priority'
    case 'low':
      return 'Low priority'
    default:
      return 'Insufficient data'
  }
}
