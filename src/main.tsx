import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './style.css'
import { AppProvider, useApp } from './store/AppStore'
import { landingFor, ProtectedShell } from './components/layout'
import AuthPage from './features/auth/AuthPage'
import CollectionPointsPage from './features/points/CollectionPointsPage'
import AreasPage from './features/points/AreasPage'
import TrucksPage from './features/fleet/TrucksPage'
import DriversPage from './features/fleet/DriversPage'
import CitizenReportingPage from './features/citizen/CitizenReportingPage'
import LeaderboardPage from './features/citizen/LeaderboardPage'
import ReportVerificationPage from './features/citizen/ReportVerificationPage'
import CollectionMonitoringPage from './features/operations/CollectionMonitoringPage'
import TaskAssignmentPage from './features/operations/TaskAssignmentPage'
import RouteOptimizationPage from './features/operations/RouteOptimizationPage'
import AiPrioritizationPage from './features/operations/AiPrioritizationPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

function HomeRedirect() {
  const { currentUser } = useApp()
  return <Navigate to={currentUser ? landingFor(currentUser) : '/auth'} replace />
}

function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route element={<ProtectedShell />}>
          <Route path="/collection-points" element={<CollectionPointsPage />} />
          <Route path="/areas" element={<AreasPage />} />
          <Route path="/trucks" element={<TrucksPage />} />
          <Route path="/drivers" element={<DriversPage />} />
          <Route path="/citizen-reporting" element={<CitizenReportingPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/report-verification" element={<ReportVerificationPage />} />
          <Route path="/collection-monitoring" element={<CollectionMonitoringPage />} />
          <Route path="/task-assignment" element={<TaskAssignmentPage />} />
          <Route path="/route-optimization" element={<RouteOptimizationPage />} />
          <Route path="/ai-prioritization" element={<AiPrioritizationPage />} />
        </Route>
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
