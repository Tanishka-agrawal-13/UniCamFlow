
import { useNavigate } from 'react-router-dom'
import '../App.css'

function FacultyDashboard({
  user,
  onLogout,
  theme,
  onThemeToggle,
  unreadCount
}) {
  const navigate = useNavigate()

  const programs = user.academic_programs || []

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <div className="dashboard-nav-right">
          <button
            className="theme-toggle"
            onClick={onThemeToggle}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>

          <span className="user-name">{user.name}</span>

          <button
            className="logout-btn"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-content">
        <section className="welcome-section">
          <div>
            <p className="dashboard-eyebrow">
              FACULTY DASHBOARD
            </p>

            <h1>Welcome, {user.name} 👋</h1>

            <p>
              Manage your academic programs and students from one place.
            </p>
          </div>
        </section>

        <section className="profile-card">
          <div className="profile-avatar">
            {user.name?.charAt(0).toUpperCase() || 'F'}
          </div>

          <div className="profile-info">
            <h2>{user.name}</h2>

            <p>
              <strong>Email:</strong> {user.email}
            </p>

            <p>
              <strong>Role:</strong> Faculty
            </p>

            <p>
              <strong>Institution:</strong>{' '}
              {user.institution_name || 'Not available'}
            </p>
          </div>

          <button
            className="profile-btn"
            onClick={() => navigate('/profile-settings')}
          >
            View Profile
          </button>
        </section>

        <section className="dashboard-cards">
          <div className="dashboard-card">
            <div className="card-icon">📚</div>

            <h3>Academic Programs</h3>

            <p>
              You are currently assigned to {programs.length} academic program(s).
            </p>

            <button
              onClick={() => {
                document.getElementById('faculty-programs')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              View Programs →
            </button>
          </div>

          <div className="dashboard-card">
            <div className="card-icon">👨‍🎓</div>

            <h3>Student Management</h3>

            <p>
              Student management for your assigned academic programs.
            </p>

            <button onClick={() => navigate('/faculty/students')}>
              Manage Students →
            </button>
          </div>

          <div className="dashboard-card">
            <div className="card-icon">📊</div>

            <h3>Attendance</h3>

            <p>
              Student attendance management will be available in a future update.
            </p>

            <button disabled>
              Upcoming
            </button>
          </div>

          <div className="dashboard-card">
            <div className="card-icon">🔔</div>

            <h3>
              Notifications
              {unreadCount > 0 && (
                <span className="notification-count-badge">
                  {unreadCount}
                </span>
              )}
            </h3>

            <p>
              Check your latest notifications.
            </p>

            <button
              onClick={() => navigate('/notifications')}
            >
              View Notifications →
            </button>
          </div>
        </section>

        <section
          className="dashboard-section"
          id="faculty-programs"
        >
          <h2>My Academic Programs</h2>

          {programs.length === 0 ? (
            <p>
              No academic programs have been assigned to you yet.
            </p>
          ) : (
            <div className="dashboard-cards">
              {programs.map((program) => (
                <div
                  className="dashboard-card"
                  key={program.program_id}
                >
                  <div className="card-icon">🎓</div>

                  <h3>{program.program_name}</h3>

                  <p>
                    <strong>Program Code:</strong>{' '}
                    {program.program_code || 'Not assigned'}
                  </p>

                  <p>
                    <strong>Academic Department:</strong>{' '}
                    {program.department_name}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default FacultyDashboard
