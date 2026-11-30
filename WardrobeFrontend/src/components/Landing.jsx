
import React from 'react'

// display the welcome page before the user logs in
function Landing({ goLogin }) {
  return (
    <main className="landing photo-landing">
      <div className="photo-overlay" />
      <nav className="landing-nav photo-nav">
        <a className="brand">Wardrobe</a>
        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>
        <button className="pill-light" onClick={goLogin}>
          Get Started
        </button>
      </nav>

      <section className="hero photo-hero">
        <h1>
          <span>Get More</span> <em>Outfits</em>
        </h1>
        <div className="hero-actions">
          <button className="primary-btn" onClick={goLogin}>
            Get Started
          </button>
          <button className="learn-btn">Learn More</button>
        </div>
      </section>
    </main>
  )
}

export default Landing
