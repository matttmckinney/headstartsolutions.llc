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

  document.querySelector('.tabs').addEventListener('click', e => { if (e.target.closest('a') && h.classList.contains('open')) m.click(); });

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

  // contact form -> FormSubmit (formsubmit.co), which emails each request to Matt. No account or key:
  // the very first request sends Matt a one-time "activate this form" email; after he clicks it,
  // every request arrives in his inbox as a notification.
  // FormSubmit alias for matt.mckinney@headstartsolutions.llc (keeps the address out of the page source).
  const FORM_TO = '79609ecf6a40ebf6517cffdc3b585292';
  const form = document.getElementById('book');
  if (form && form.tagName === 'FORM') {
    const status = form.querySelector('.form-status'), btn = form.querySelector('button[type=submit]');
    const say = (msg, cls) => { status.textContent = msg; status.className = 'form-status ' + (cls || ''); };
    const params = new URLSearchParams(location.search);
    const tool = {trace: 'TRACE Framework', pm: 'PM & Budget Manager', custom: 'Custom tool or web app'}[params.get('tool')];
    if (tool) form.querySelector('[name=interest]').value = tool;
    const THANKS = "Thanks for reaching out! Matt will follow up with you shortly.";
    form.addEventListener('submit', async e => {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach(f => { const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value)); f.classList.toggle('invalid', bad); if (bad) ok = false; });
      if (!ok) return say('Please fill in your name, a valid email, and a short message.', 'err');
      const data = Object.fromEntries(new FormData(form));
      data._replyto = data.email; data._template = 'table'; data._captcha = 'false';
      btn.disabled = true; say('Sending…');
      try {
        const r = await fetch('https://formsubmit.co/ajax/' + FORM_TO, {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify(data)});
        const j = await r.json().catch(() => ({}));
        const activation = /activat/i.test(j.message || '');
        if (!r.ok || !(String(j.success) === 'true' || activation)) throw new Error(j.message || 'Request failed');
        form.reset(); say(THANKS, 'ok');
      } catch (err) {
        say('Sorry, your request could not be sent. Please try again in a moment.', 'err');
      } finally { btn.disabled = false; }
    });
  }

  document.querySelectorAll('.yr').forEach(el => el.textContent = new Date().getFullYear());
})();
