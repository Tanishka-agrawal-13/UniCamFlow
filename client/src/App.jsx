
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useEffect } from 'react'

import Home from './pages/Home'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import ServiceRequests from './pages/ServiceRequests'
import ResourceBooking from './ResourceBooking'
import ProfileSettings from './ProfileSettings'
import ResourceAdmin from './pages/ResourceAdmin'
import Maintenance from './pages/Maintenance'
import MaintenanceDetails from './pages/MaintenanceDetails'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Notifications from './pages/Notifications'

import StudentManagement from './pages/StudentManagement'
import AdminServiceRequests from './pages/AdminServiceRequests'
import AdminMaintenance from './pages/AdminMaintenance'
import FacultyManagement from './pages/FacultyManagement'
import AcademicManagement from './pages/AcademicManagement'

function App() {
  useEffect(() => {
    const savedTheme =
      localStorage.getItem('unicamflow-theme') || 'light'

    document.documentElement.setAttribute(
      'data-theme',
      savedTheme
    )
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        <Route path="/dashboard" element={<Dashboard />} />

        {/* Student modules */}
        <Route path="/service-requests" element={<ServiceRequests />} />
        <Route path="/resource-booking" element={<ResourceBooking />} />
        <Route path="/profile-settings" element={<ProfileSettings />} />
        <Route path="/maintenance" element={<Maintenance />} />
        <Route path="/maintenance/:ticketId" element={<MaintenanceDetails />} />

        {/* Admin modules */}
        <Route path="/admin/resources" element={<ResourceAdmin />} />
        <Route path="/admin/students" element={<StudentManagement />} />
        <Route path="/admin/service-requests" element={<AdminServiceRequests />} />
        <Route path="/admin/maintenance" element={<AdminMaintenance />} />
        <Route path="/admin/faculty" element={<FacultyManagement />} />
        <Route path="/admin/academic-management" element={<AcademicManagement/>} />
        <Route path="/faculty/students" element={<StudentManagement />} />

        {/* Shared */}
        <Route path="/notifications" element={<Notifications />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
