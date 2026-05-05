/* ============================================
   APP.JS - Main JavaScript for UX Enhancements
   ============================================ */
document.addEventListener('DOMContentLoaded', () => {

  // ==========================================
  // 1. PRELOADER
  // ==========================================
  const preloader = document.getElementById('preloader');
  if (preloader) {
    window.addEventListener('load', () => {
      setTimeout(() => { preloader.classList.add('hidden'); }, 800);
    });
    // Fallback
    setTimeout(() => { preloader.classList.add('hidden'); }, 3000);
  }

  // ==========================================
  // 2. REGISTER SERVICE WORKER
  // ==========================================
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('SW registrado:', reg.scope))
      .catch(err => console.log('SW error:', err));
  }

  // ==========================================
  // 3. SCROLL REVEAL
  // ==========================================
  const revealElements = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale, .stagger-children');
  
  // Dynamically set transition delays for stagger-children (unlimited items)
  document.querySelectorAll('.stagger-children').forEach(container => {
    Array.from(container.children).forEach((child, index) => {
      child.style.transitionDelay = `${0.05 + (index * 0.1)}s`;
    });
  });

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  revealElements.forEach(el => revealObserver.observe(el));

  // ==========================================
  // 4. NAVBAR SCROLL BEHAVIOR
  // ==========================================
  const header = document.querySelector('header');
  let lastScroll = 0;
  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const currentScroll = window.pageYOffset;

        // Scrolled class
        if (currentScroll > 80) {
          header.classList.add('scrolled');
        } else {
          header.classList.remove('scrolled');
        }

        // Hide/show on scroll direction
        if (currentScroll > lastScroll && currentScroll > 200) {
          header.classList.add('nav-hidden');
        } else {
          header.classList.remove('nav-hidden');
        }

        lastScroll = currentScroll;
        ticking = false;
      });
      ticking = true;
    }
  });

  // ==========================================
  // 5. SMOOTH SCROLL FOR NAV LINKS
  // ==========================================
  document.querySelectorAll('.nav-menu a[href^="#"]:not(#live-btn)').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('href');
      const target = document.querySelector(targetId);
      if (target) {
        const navToggle = document.getElementById('nav-toggle');
        if (navToggle) navToggle.checked = false;
        const offset = header.offsetHeight + 20;
        const top = target.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  // ==========================================
  // 6. ENHANCED CAROUSEL WITH TOUCH + DOTS
  // ==========================================
  const track = document.getElementById('carrusel-track');
  const slides = track ? Array.from(track.children) : [];
  const nextBtn = document.getElementById('carrusel-next');
  const prevBtn = document.getElementById('carrusel-prev');
  const dotsContainer = document.querySelector('.carrusel-dots');
  let currentIndex = 0;
  let autoPlayInterval;

  function updateCarousel(index) {
    if (!track) return;
    track.style.transform = 'translateX(-' + (index * 100) + '%)';
    // Update dots
    if (dotsContainer) {
      dotsContainer.querySelectorAll('.carrusel-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
      });
    }
  }

  // Create dots
  if (dotsContainer && slides.length > 0) {
    slides.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.className = 'carrusel-dot' + (i === 0 ? ' active' : '');
      dot.setAttribute('aria-label', 'Imagen ' + (i + 1));
      dot.addEventListener('click', () => {
        currentIndex = i;
        updateCarousel(currentIndex);
        resetAutoPlay();
      });
      dotsContainer.appendChild(dot);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentIndex = (currentIndex + 1) % slides.length;
      updateCarousel(currentIndex);
      resetAutoPlay();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      currentIndex = (currentIndex - 1 + slides.length) % slides.length;
      updateCarousel(currentIndex);
      resetAutoPlay();
    });
  }

  // Touch/Swipe support
  if (track) {
    let touchStartX = 0;
    let touchEndX = 0;

    track.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    track.addEventListener('touchend', (e) => {
      touchEndX = e.changedTouches[0].screenX;
      const diff = touchStartX - touchEndX;
      if (Math.abs(diff) > 50) {
        if (diff > 0) {
          currentIndex = (currentIndex + 1) % slides.length;
        } else {
          currentIndex = (currentIndex - 1 + slides.length) % slides.length;
        }
        updateCarousel(currentIndex);
        resetAutoPlay();
      }
    }, { passive: true });

    // Pause on hover
    const carruselContainer = document.querySelector('.carrusel-contenedor');
    if (carruselContainer) {
      carruselContainer.addEventListener('mouseenter', () => clearInterval(autoPlayInterval));
      carruselContainer.addEventListener('mouseleave', () => startAutoPlay());
    }
  }

  function startAutoPlay() {
    autoPlayInterval = setInterval(() => {
      currentIndex = (currentIndex + 1) % slides.length;
      updateCarousel(currentIndex);
    }, 5000);
  }

  function resetAutoPlay() {
    clearInterval(autoPlayInterval);
    startAutoPlay();
  }

  if (slides.length > 0) startAutoPlay();

  // ==========================================
  // 7. SCROLL PROGRESS BAR
  // ==========================================
  const progressBar = document.querySelector('.scroll-progress');
  if (progressBar) {
    window.addEventListener('scroll', () => {
      const scrolled = window.pageYOffset;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = (scrolled / maxScroll) * 100;
      progressBar.style.width = progress + '%';
    });
  }

  // ==========================================
  // 8. BACK TO TOP BUTTON
  // ==========================================
  const backToTop = document.querySelector('.back-to-top');
  if (backToTop) {
    window.addEventListener('scroll', () => {
      if (window.pageYOffset > 500) {
        backToTop.classList.add('visible');
      } else {
        backToTop.classList.remove('visible');
      }
    });
    backToTop.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ==========================================
  // 9. ANIMATED COUNTERS
  // ==========================================
  const counters = document.querySelectorAll('.counter-number');
  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const target = parseInt(entry.target.getAttribute('data-target'));
        const suffix = entry.target.getAttribute('data-suffix') || '';
        animateCounter(entry.target, target, suffix);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => counterObserver.observe(c));

  function animateCounter(el, target, suffix) {
    let current = 0;
    const increment = target / 60;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        current = target;
        clearInterval(timer);
      }
      el.textContent = Math.floor(current) + suffix;
    }, 25);
  }

  // ==========================================
  // 10. PARTICLES
  // ==========================================
  const particlesContainer = document.querySelector('.particles-container');
  if (particlesContainer) {
    for (let i = 0; i < 15; i++) {
      const particle = document.createElement('div');
      particle.className = 'particle';
      particle.style.left = Math.random() * 100 + '%';
      particle.style.animationDuration = (15 + Math.random() * 20) + 's';
      particle.style.animationDelay = (Math.random() * 15) + 's';
      particle.style.width = (2 + Math.random() * 4) + 'px';
      particle.style.height = particle.style.width;
      particlesContainer.appendChild(particle);
    }
  }

  // ==========================================
  // 11. LOAD SAVED CONTENT (from Firebase)
  // ==========================================
  if (typeof firebase !== 'undefined') {
    firebase.database().ref('recinto_content').on('value', (snapshot) => {
      const data = snapshot.val();
      if (data) {
        updateContentFromFirebase(data);
      }
    });
  }
});

function updateContentFromFirebase(data) {
  try {
    // Restore text edits
    if (data.texts) {
      data.texts.forEach(item => {
        const el = document.querySelector('[data-editable="' + item.id + '"]');
        if (el) el.innerHTML = item.content;
      });
    }
    // Restore image edits
    if (data.images) {
      data.images.forEach(item => {
        const el = document.querySelector('[data-editable-img="' + item.id + '"]');
        if (el) el.src = item.src;
      });
    }
    // Restore Live URL
    const liveBtn = document.getElementById('live-btn');
    if (liveBtn) {
      if (data.liveUrl) {
        liveBtn.href = data.liveUrl;
        liveBtn.style.display = 'inline-flex';
      } else {
        liveBtn.style.display = 'none'; // Hide if no URL is set
      }
    }
  } catch (e) {
    console.warn('Error actualizando contenido desde Firebase:', e);
  }
}
