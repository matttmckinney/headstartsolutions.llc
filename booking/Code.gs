/**
 * Booking service for headstartsolutions.llc/book
 *
 * Runs in Matt's Google account as an Apps Script web app. It reads the calendar to work out open
 * times and sends a calendar invitation with Matt's Zoom link. Setup steps: booking/README.md
 *
 * Add the Zoom link only to the copy in Google. The website repository is public.
 */
const SETTINGS = {
  zoomLink: '',                        // paste your Zoom link between the quotes
  host: 'Matt McKinney',
  durations: [30, 60],                 // minutes
  // Bookable hours for each weekday, 24-hour clock, in the calendar's own time zone.
  hours: {
    Mon: ['09:00', '17:00'],
    Tue: ['09:00', '17:00'],
    Wed: ['09:00', '17:00'],
    Thu: ['09:00', '17:00'],
    Fri: ['09:00', '17:00'],
  },
  startEvery: 30,                      // a call can start every 30 minutes
  bufferMinutes: 15,                   // free time kept before and after other events
  noticeHours: 4,                      // nobody can book sooner than this
  daysAhead: 30,                       // how far out people can book
  alsoCheck: [],                       // other calendars that block times, as ['a@example.com', 'b@example.com']
  maxPerDay: 10,                       // most bookings accepted in one day, from everyone
  maxPerPerson: 2,                     // most upcoming bookings for one email address
};
const MIN = 60 * 1000, DAY = 24 * 60 * MIN;

/** The page asks for open times. Only open times leave this script, never what is on the calendar. */
function doGet() {
  try {
    zoomLink_(); // don't offer times until the link is set
    return reply_({slots: openSlots_(new Date())});
  } catch (err) {
    console.error(err);
    return reply_({error: 'unavailable'});
  }
}

/** The page sends a booking. */
function doPost(e) {
  let req;
  try { req = parse_(e.postData.contents); } catch (err) { return reply_({error: 'invalid'}); }
  if (!req) return reply_({error: 'invalid'});

  // One booking at a time, so two people can't take the same slot.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return reply_({error: 'unavailable'});
  try {
    const now = new Date();
    const open = openSlots_(now)[req.duration];
    if (!open.includes(req.start.toISOString())) return reply_({error: 'taken'});
    if (overLimit_(req.email, now)) return reply_({error: 'limit'});
    return reply_(book_(req, now));
  } catch (err) {
    console.error(err);
    return reply_({error: 'unavailable'});
  } finally {
    lock.releaseLock();
  }
}

/** Run this once from the editor: it asks for permissions and checks the calendar and the Zoom link. */
function checkSetup() {
  const slots = openSlots_(new Date());
  const cal = CalendarApp.getDefaultCalendar();
  console.log('Calendar OK: ' + cal.getId() + ' (' + cal.getTimeZone() + '), ' + slots[SETTINGS.durations[0]].length + ' open times');
  console.log('Zoom link OK: ' + zoomLink_());
  console.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
}

function parse_(text) {
  const b = JSON.parse(text);
  if (b.website) return null; // hidden field that only bots fill in
  const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
  const name = str(b.name, 80).replace(/\s+/g, ' ');
  const email = str(b.email, 200).toLowerCase();
  const start = new Date(b.start);
  const duration = Number(b.duration);
  // The name goes into an email to an address the visitor typed, so it can't carry a link.
  if (!name || /[<>\/\\@]|www\.|\w\.\w{2,}/i.test(name)) return null;
  if (!/^[^\s@,;:<>"()]+@[^\s@,;:<>"()]+\.[^\s@,;:<>"()]{2,}$/.test(email)) return null;
  if (isNaN(start) || !SETTINGS.durations.includes(duration)) return null;
  return {name, email, start, duration, notes: str(b.notes, 1000)};
}

/** Open start times for each call length: {30: [ISO...], 60: [ISO...]} */
function openSlots_(now) {
  const tz = CalendarApp.getDefaultCalendar().getTimeZone();
  const earliest = now.getTime() + SETTINGS.noticeHours * 60 * MIN;
  const busy = busy_(now, new Date(now.getTime() + (SETTINGS.daysAhead + 2) * DAY));
  const pad = SETTINGS.bufferMinutes * MIN;
  const out = {};
  SETTINGS.durations.forEach(d => { out[d] = []; });

  // Step through calendar dates at noon UTC, so clock changes can't skip or repeat a day.
  const first = new Date(Utilities.formatDate(now, tz, 'yyyy-MM-dd') + 'T12:00:00Z').getTime();
  for (let i = 0; i <= SETTINGS.daysAhead; i++) {
    const date = new Date(first + i * DAY);
    const hours = SETTINGS.hours[Utilities.formatDate(date, 'UTC', 'EEE')];
    if (!hours) continue;
    const day = Utilities.formatDate(date, 'UTC', 'yyyy-MM-dd');
    const at = time => Utilities.parseDate(day + ' ' + time, tz, 'yyyy-MM-dd HH:mm').getTime();
    const opens = at(hours[0]), closes = at(hours[1]);
    for (let t = opens; t < closes; t += SETTINGS.startEvery * MIN) {
      if (t < earliest) continue;
      SETTINGS.durations.forEach(d => {
        const end = t + d * MIN;
        if (end <= closes && !busy.some(b => t < b.end + pad && end > b.start - pad)) out[d].push(new Date(t).toISOString());
      });
    }
  }
  return out;
}

function busy_(from, to) {
  const calendars = [CalendarApp.getDefaultCalendar()].concat(SETTINGS.alsoCheck.map(id => {
    const c = CalendarApp.getCalendarById(id);
    if (!c) throw new Error('Calendar not found: ' + id);
    return c;
  }));
  const busy = [];
  calendars.forEach(c => c.getEvents(from, to).forEach(ev => {
    if (ev.getTransparency() === CalendarApp.EventTransparency.TRANSPARENT) return; // marked "Free"
    // Declined. On another calendar, what counts is that calendar's own reply, not this account's.
    const guest = ev.getGuestByEmail(c.getId());
    if ((guest ? guest.getGuestStatus() : ev.getMyStatus()) === CalendarApp.GuestStatus.NO) return;
    busy.push({start: ev.getStartTime().getTime(), end: ev.getEndTime().getTime()});
  }));
  return busy;
}

/** Bookings carry two tags, so the calendar itself is the record of who booked and when. */
function overLimit_(email, now) {
  const booked = CalendarApp.getDefaultCalendar()
    .getEvents(now, new Date(now.getTime() + (SETTINGS.daysAhead + 2) * DAY))
    .filter(ev => ev.getTag('bookedBy'));
  const today = now.toISOString().slice(0, 10);
  return booked.filter(ev => ev.getTag('bookedBy') === email).length >= SETTINGS.maxPerPerson ||
    booked.filter(ev => ev.getTag('bookedOn') === today).length >= SETTINGS.maxPerDay;
}

function book_(req, now) {
  const cal = CalendarApp.getDefaultCalendar(), tz = cal.getTimeZone();
  const end = new Date(req.start.getTime() + req.duration * MIN);
  const title = req.name + ' and ' + SETTINGS.host;
  const link = zoomLink_();

  const event = cal.createEvent(title, req.start, end, {
    location: link,
    description: 'Join the Zoom meeting: ' + link +
      '\n\nNeed another time? Reply to this invitation and ' + SETTINGS.host.split(' ')[0] + ' will move it.',
    guests: req.email,
    sendInvites: true,
  });

  // The invitation is out, so nothing below may turn this into a failure.
  try {
    event.setTag('bookedBy', req.email);
    event.setTag('bookedOn', now.toISOString().slice(0, 10));
    MailApp.sendEmail({
      to: cal.getId(),
      replyTo: req.email,
      subject: 'New booking: ' + req.name + ', ' + Utilities.formatDate(req.start, tz, 'EEE MMM d, h:mm a'),
      body: req.name + ' (' + req.email + ') booked ' + req.duration + ' minutes on ' +
        Utilities.formatDate(req.start, tz, 'EEEE, MMMM d') + ' at ' + Utilities.formatDate(req.start, tz, 'h:mm a z') + '.\n\n' +
        'What they want to talk about:\n' + (req.notes || '(left blank)') + '\n\nZoom: ' + link,
    });
  } catch (err) { console.error(err); }

  return {ok: true, start: req.start.toISOString(), duration: req.duration};
}

function zoomLink_() {
  const link = SETTINGS.zoomLink.trim();
  if (!/^https:\/\/([\w-]+\.)*zoom\.(us|com)\/\S+$/.test(link)) throw new Error('Paste your Zoom link into zoomLink at the top of this script. It starts with https:// and contains zoom.us');
  return link;
}

function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
