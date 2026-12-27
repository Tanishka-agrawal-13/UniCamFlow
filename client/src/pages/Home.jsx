import { Link } from 'react-router-dom'
import '../App.css'

function Home() {
  return (
    <div className="app">

      {/* ---------- Navbar ---------- */}

      <nav className="navbar">

        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <div className="nav-links">

          <a href="#features">
            Features
          </a>

          <a href="#about">
            About
          </a>

          <Link to="/login" className="login-btn">
            Login
          </Link>

        </div>

      </nav>


      {/* ---------- Hero Section ---------- */}

      <main className="hero-section">

        <div className="hero-content">

          <p className="eyebrow">
            SMART CAMPUS OPERATIONS
          </p>

          <h1>
            Smarter Campus.
            <br />
            <span>Simpler Operations.</span>
          </h1>

          <p className="hero-text">
            UniCamFlow brings campus services, resource bookings,
            maintenance requests and student support into one
            simple platform.
          </p>

          <div className="hero-buttons">

            <Link
              to="/login"
              className="primary-btn"
            >
              Get Started
            </Link>

            <a
              href="#features"
              className="secondary-btn"
            >
              Explore Services
            </a>

          </div>

        </div>

      </main>


      {/* ---------- Features Section ---------- */}

      <section id="features" className="features-section">

        <p className="section-eyebrow">
          WHAT UNICAMFLOW OFFERS
        </p>

        <h2>
          Everything your campus needs
        </h2>

        <p className="section-intro">
          One connected platform for managing everyday campus
          services, resources and operations.
        </p>

        <div className="feature-grid">

          <div className="feature-card">

            <div className="feature-icon">
              🎫
            </div>

            <h3>
              Service Requests
            </h3>

            <p>
              Submit requests and track their progress with a
              unique ticket ID.
            </p>

          </div>


          <div className="feature-card">

            <div className="feature-icon">
              📅
            </div>

            <h3>
              Resource Booking
            </h3>

            <p>
              Check availability and book campus resources without
              scheduling conflicts.
            </p>

          </div>


          <div className="feature-card">

            <div className="feature-icon">
              🛠️
            </div>

            <h3>
              Maintenance
            </h3>

            <p>
              Report campus issues and follow their resolution from
              start to finish.
            </p>

          </div>


          <div className="feature-card">

            <div className="feature-icon">
              📊
            </div>

            <h3>
              Smart Analytics
            </h3>

            <p>
              Help administrators understand requests, resources
              and campus operations.
            </p>

          </div>

        </div>

      </section>


      {/* ---------- About Section ---------- */}

      <section id="about" className="about-section">

        <div className="about-container">

          {/* Left Content */}

          <div className="about-content">

            <p className="section-eyebrow">
              ABOUT UNICAMFLOW
            </p>

            <h2>
              A smarter way to manage everyday campus operations.
            </h2>

            <p className="about-description">
              UniCamFlow brings students, staff and administrators
              together through one connected platform. Instead of
              handling campus services through scattered processes,
              users can request services, book resources, report
              issues and stay updated from one place.
            </p>

            <p className="about-description">
              The platform is designed to make everyday campus
              operations more organized, transparent and easier
              to manage.
            </p>

            <Link
              to="/login"
              className="about-btn"
            >
              Get Started →
            </Link>

          </div>


          {/* Right Visual */}

          <div className="about-visual">

            <div className="about-main-card">

              <div className="about-card-header">

                <div className="about-card-icon">
                  ✦
                </div>

                <div>
                  <span>
                    UNICAMFLOW
                  </span>

                  <h3>
                    Campus at a glance
                  </h3>
                </div>

              </div>


              <div className="about-stat-grid">

                <div className="about-stat-card">

                  <span className="about-stat-icon">
                    🎫
                  </span>

                  <div>
                    <strong>
                      Requests
                    </strong>

                    <small>
                      Easy tracking
                    </small>
                  </div>

                </div>


                <div className="about-stat-card">

                  <span className="about-stat-icon">
                    📅
                  </span>

                  <div>
                    <strong>
                      Resources
                    </strong>

                    <small>
                      Simple booking
                    </small>
                  </div>

                </div>


                <div className="about-stat-card">

                  <span className="about-stat-icon">
                    🛠️
                  </span>

                  <div>
                    <strong>
                      Facilities
                    </strong>

                    <small>
                      Faster reporting
                    </small>
                  </div>

                </div>


                <div className="about-stat-card">

                  <span className="about-stat-icon">
                    📈
                  </span>

                  <div>
                    <strong>
                      Insights
                    </strong>

                    <small>
                      Better decisions
                    </small>
                  </div>

                </div>

              </div>


              <div className="about-card-footer">

                <span>
                  Smarter Campus
                </span>

                <span>
                  •
                </span>

                <span>
                  Simpler Operations
                </span>

              </div>

            </div>

          </div>

        </div>

      </section>


      {/* ---------- Footer ---------- */}

      <footer className="home-footer">

        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <p>
          Smarter Campus. Simpler Operations.
        </p>

      </footer>

    </div>
  )
}

export default Home