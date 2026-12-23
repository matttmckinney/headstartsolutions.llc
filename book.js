(() => {
  // Web app URL of booking/Code.gs (see booking/README.md). While it's empty, the page points to the contact form.
  const API = window.BOOKING_API || '';

  const root = document.getElementById('booker'), $ = s => root.querySelector(s);
  const note = $('.book-note'), lengths = $('.lengths'), when = $('.when'), form = $('form'), done = $('.done');
  const status = form.querySelector('.form-status'), submit = form.querySelector('[type=submit]');
  const fmt = (d, o) => new Intl.DateTimeFormat('en-US', o).format(d);
  const key = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const time = d => fmt(d, {hour: 'numeric', minute: '2-digit'});
  let slots = {}, days = new Map(), month, picked, start;

  const length = () => +root.querySelector('[name=length]:checked').value;
  const lengthText = m => m === 60 ? '1 hour' : m + ' minutes';
  const full = (d, mins) => `${fmt(d, {weekday: 'long', month: 'long', day: 'numeric'})}, ${time(d)} to ${time(new Date(+d + mins * 60000))}`;
  const show = el => { root.scrollIntoView({block: 'start'}); el.focus({preventScroll: true}); };
  const say = (msg, cls) => { status.textContent = msg; status.className = 'form-status ' + (cls || ''); };
  const fallback = msg => {
    when.hidden = true;
    note.textContent = msg + ' ';
    const a = document.createElement('a'); a.href = 'contact.html'; a.textContent = 'Send Matt a message instead.';
    note.append(a);
  };

  async function load(message) {
    when.hidden = true; note.textContent = 'Loading open times…';
    try {
      const data = await (await fetch(API)).json();
      if (!data.slots) throw new Error(data.error);
      slots = data.slots;
    } catch (err) { return fallback("Open times couldn't be loaded."); }
    note.textContent = message || '';
    group();
  }

  // Sort the open times into days on the visitor's own calendar.
  function group() {
    days = new Map();
    (slots[length()] || []).forEach(iso => {
      const d = new Date(iso), k = key(d);
      if (!days.has(k)) days.set(k, []);
      days.get(k).push(d);
    });
    if (!days.size) return fallback(`There are no open times for ${lengthText(length())} in the next few weeks.`);
    if (!days.has(picked)) picked = days.keys().next().value;
    const d = days.get(picked)[0];
    month = new Date(d.getFullYear(), d.getMonth(), 1);
    when.hidden = false;
    draw();
  }

  function draw() {
    const all = [...days.values()], first = all[0][0], last = all[all.length - 1][0];
    const index = d => d.getFullYear() * 12 + d.getMonth();
    $('.cal-top strong').textContent = fmt(month, {month: 'long', year: 'numeric'});
    $('[data-move="-1"]').disabled = index(month) <= index(first);
    $('[data-move="1"]').disabled = index(month) >= index(last);

    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    $('.cal-days').replaceChildren(...Array.from({length: count}, (_, i) => {
      const d = new Date(month.getFullYear(), month.getMonth(), i + 1), k = key(d), b = document.createElement('button');
      b.type = 'button'; b.textContent = i + 1; b.disabled = !days.has(k);
      b.setAttribute('aria-label', fmt(d, {weekday: 'long', month: 'long', day: 'numeric'}));
      b.setAttribute('aria-pressed', k === picked);
      if (!i) b.style.gridColumnStart = d.getDay() + 1;
      b.onclick = () => { picked = k; draw(); $('.cal-days [aria-pressed=true]').focus(); };
      return b;
    }));

    const list = days.get(picked);
    $('.times h2').textContent = fmt(list[0], {weekday: 'long', month: 'long', day: 'numeric'});
    $('.time-list').replaceChildren(...list.map(d => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = time(d); b.onclick = () => choose(d);
      return b;
    }));
  }

  function choose(d) {
    start = d; note.textContent = ''; say('');
    lengths.hidden = when.hidden = true; form.hidden = false;
    const label = $('.chosen strong');
    label.textContent = `${full(d, length())} (${lengthText(length())})`;
    show(label);
  }

  function back(message) {
    form.hidden = true; lengths.hidden = false;
    if (message) load(message); else when.hidden = false;
  }

  root.querySelectorAll('[name=length]').forEach(i => i.addEventListener('change', () => { if (Object.keys(slots).length) { note.textContent = ''; group(); } }));
  root.querySelectorAll('.cal-nav').forEach(b => b.addEventListener('click', () => {
    month = new Date(month.getFullYear(), month.getMonth() + +b.dataset.move, 1); draw();
  }));
  $('.change').addEventListener('click', () => back());

  form.addEventListener('input', e => { e.target.classList.remove('invalid'); e.target.removeAttribute('aria-invalid'); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const bad = {name: !data.name.trim(), email: !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email.trim())};
    Object.keys(bad).forEach(n => { form.elements[n].classList.toggle('invalid', bad[n]); form.elements[n].setAttribute('aria-invalid', bad[n]); });
    if (bad.name || bad.email) { form.elements[bad.name ? 'name' : 'email'].focus(); return say('Please add your name and a valid email.', 'err'); }

    submit.disabled = $('.change').disabled = true; say('Booking your call…');
    let res;
    try {
      // text/plain keeps this a simple cross-site request, which is all an Apps Script web app accepts.
      const r = await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'},
        body: JSON.stringify({...data, start: start.toISOString(), duration: length()})});
      res = await r.json();
    } catch (err) { res = {error: 'unknown'}; }
    submit.disabled = $('.change').disabled = false;

    if (res.ok) {
      form.hidden = true; done.hidden = false;
      $('.done-when').textContent = full(start, length());
      $('.done-mail').textContent = `An invitation with the Zoom link is on its way to ${data.email.trim()}. If you don't see it, check your spam folder.`;
      const a = $('.done a');
      if (/^https:\/\//.test(res.join)) a.href = res.join; else a.hidden = true;
      return show($('.done h2'));
    }
    if (res.error === 'taken') return back('That time was just taken. Please pick another.');
    say({
      invalid: 'Please check your name and email. Names can\'t include links or symbols.',
      limit: 'No more calls can be booked online right now. Please email matt.mckinney@headstartsolutions.llc.',
      unavailable: 'The call could not be booked. Please try again in a minute.',
    }[res.error] || 'The connection dropped before the booking was confirmed. Check your email for an invitation before trying again.', 'err');
  });

  $('.zone').textContent = 'Times are in your time zone: ' + (Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time').replace(/_/g, ' ');
  if (API) load(); else fallback("Online booking isn't open yet.");
})();
