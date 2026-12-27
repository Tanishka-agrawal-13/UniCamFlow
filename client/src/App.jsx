import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import ServiceRequests from './pages/ServiceRequests'
import ResourceBooking from './ResourceBooking'
import ProfileSettings from './ProfileSettings'
import ResourceAdmin from './pages/ResourceAdmin'
import Maintenance from './pages/Maintenance'
import MaintenanceDetails from './pages/MaintenanceDetails'
import { useEffect } from 'react'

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
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/service-requests" element={<ServiceRequests />} />
        <Route path="/resource-booking" element={<ResourceBooking />} />
        <Route path="/profile-settings" element={<ProfileSettings />} />

        <Route path="/admin/resources" element={<ResourceAdmin />} />
        <Route path="/maintenance" element={<Maintenance />} />
        <Route path="/maintenance/:ticketId" element={<MaintenanceDetails />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App