(() => {
  const h = document.querySelector('header'), m = document.querySelector('.menu'), bar = document.querySelector('.progress');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // header + progress bar
  const onScroll = () => {
    h.classList.toggle('scrolled', scrollY > 10);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  };
  addEventListener('scroll', onScroll, {passive: true}); onScroll();

  // mobile menu
  m.addEventListener('click', () => {
    const o = h.classList.toggle('open');
    m.setAttribute('aria-expanded', o); m.textContent = o ? 'Close' : 'Menu';
  });

  // split headings into words for a rising reveal
  document.querySelectorAll('.split').forEach(el => {
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          const w = document.createElement('span'); w.className = 'w';
          const i = document.createElement('span'); i.textContent = part; w.append(i); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
    walk(el);
    el.querySelectorAll('.w > span').forEach((s, i) => s.style.transitionDelay = (i * 0.06) + 's');
  });

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), {threshold: .12});
  document.querySelectorAll('.r, .split').forEach(el => io.observe(el));

  // count-up numbers
  const co = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; co.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = reduce ? 0 : 1600;
    const tick = t => {
      const p = dur ? Math.min((t - t0) / dur, 1) : 1;
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + '+';
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), {threshold: .5});
  document.querySelectorAll('[data-count]').forEach(el => co.observe(el));

  // cursor glow + gentle tilt on cards
  if (!reduce && matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.card, .cell').forEach(c => {
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
        c.style.transform = `perspective(900px) rotateX(${(y / r.height - .5) * -5}deg) rotateY(${(x / r.width - .5) * 5}deg) translateY(-4px)`;
      });
      c.addEventListener('pointerleave', () => c.style.transform = '');
    });
    // hero leaf follows the cursor a little
    const leaf = document.querySelector('.leaf-wrap');
    if (leaf) addEventListener('pointermove', e => {
      const dx = (e.clientX / innerWidth - .5) * 24, dy = (e.clientY / innerHeight - .5) * 24;
      leaf.style.transform = `translate(${dx}px, ${dy}px)`;
    });
  }

  // soft fade between pages
  document.querySelectorAll('a[href$=".html"], a[href*=".html#"]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || reduce) return;
    const url = a.getAttribute('href');
    if (url.split('#')[0] === location.pathname.split('/').pop()) return;
    e.preventDefault(); document.body.classList.add('leaving');
    setTimeout(() => location.href = url, 220);
  }));
  addEventListener('pageshow', () => document.body.classList.remove('leaving'));

  // contact form -> Web3Forms, which emails each request to the inbox the key was created with.
  // Get a free key at https://web3forms.com (enter matt.mckinney@headstartsolutions.llc) and paste it here.
  const WEB3FORMS_KEY = '';
  const form = document.getElementById('book');
  if (form && form.tagName === 'FORM') {
    const status = form.querySelector('.form-status'), btn = form.querySelector('button[type=submit]');
    const say = (msg, cls) => { status.textContent = msg; status.className = 'form-status ' + (cls || ''); };
    const mailto = fd => 'mailto:matt.mckinney@headstartsolutions.llc?subject=' + encodeURIComponent('Strategy call request from ' + fd.get('name')) +
      '&body=' + encodeURIComponent(`Name: ${fd.get('name')}\nEmail: ${fd.get('email')}\nOrganization: ${fd.get('organization')}\nInterested in: ${fd.get('interest')}\n\n${fd.get('message')}`);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach(f => { const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value)); f.classList.toggle('invalid', bad); if (bad) ok = false; });
      if (!ok) return say('Please fill in your name, a valid email, and a short message.', 'err');
      const fd = new FormData(form);
      if (!WEB3FORMS_KEY) { location.href = mailto(fd); return say('Opening your email app with your message filled in.', 'ok'); }
      fd.append('access_key', WEB3FORMS_KEY);
      btn.disabled = true; say('Sending…');
      try {
        const r = await fetch('https://api.web3forms.com/submit', {method: 'POST', body: fd, headers: {Accept: 'application/json'}});
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.success) throw new Error(j.message || (j.body && j.body.message) || 'Request failed');
        form.reset(); say("Thanks! Your request is on its way. We'll be in touch shortly.", 'ok');
      } catch (err) {
        say('Something went wrong sending your request. Please email matt.mckinney@headstartsolutions.llc instead.', 'err');
      } finally { btn.disabled = false; }
    });
  }

  document.querySelectorAll('.yr').forEach(el => el.textContent = new Date().getFullYear());
})();
