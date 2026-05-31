/* ============================================================
   Site Pulse — landing page interactions
   ============================================================ */
(function () {
  'use strict';

  /* --- Current year in footer --- */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* --- Sticky header shadow on scroll --- */
  var header = document.querySelector('.site-header');
  var onScroll = function () {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* --- Mobile nav toggle --- */
  var toggle = document.querySelector('.nav-toggle');
  if (toggle && header) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    header.querySelectorAll('.main-nav a').forEach(function (a) {
      a.addEventListener('click', function () {
        header.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* --- Reveal on scroll --- */
  var revealTargets = document.querySelectorAll(
    '.feature, .step, .plan, .stat, .section-head, .faq-list details'
  );
  revealTargets.forEach(function (el) { el.classList.add('reveal'); });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12 });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('in'); });
  }

  /* --- Animated EKG / heartbeat line in the hero status card --- */
  var line = document.getElementById('ekg-line');
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (line && !prefersReduced) {
    var W = 600, H = 120, mid = H / 2;
    var pts = [];
    var STEP = 6;                 // px between samples
    var count = Math.ceil(W / STEP) + 2;
    var phase = 0;

    // Build a heartbeat-ish y value for a given index
    function beat(i) {
      var m = i % 22;             // beat period
      if (m === 7)  return mid - 34;
      if (m === 8)  return mid + 40;
      if (m === 9)  return mid - 8;
      // gentle noise the rest of the time
      return mid + Math.sin(i * 0.7) * 3;
    }

    for (var i = 0; i < count; i++) pts.push(beat(i + phase));

    function render() {
      var s = '';
      for (var j = 0; j < pts.length; j++) {
        s += (j * STEP) + ',' + pts[j].toFixed(1) + ' ';
      }
      line.setAttribute('points', s.trim());
    }

    var tick = 0;
    setInterval(function () {
      phase++;
      pts.shift();
      pts.push(beat(count + phase));
      render();
      tick++;
    }, 90);

    render();
  } else if (line) {
    // Static flat-ish line for reduced motion
    line.setAttribute('points', '0,60 600,60');
  }

  /* --- Subtle live uptime flicker for realism --- */
  var badge = document.getElementById('uptime-badge');
  if (badge && !prefersReduced) {
    var values = ['99.98%', '99.99%', '99.97%', '100.0%'];
    var vi = 0;
    setInterval(function () {
      vi = (vi + 1) % values.length;
      badge.textContent = values[vi];
    }, 4200);
  }
})();
