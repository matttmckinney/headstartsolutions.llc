// Runs booking/Code.gs against stand-ins for Google.  node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {at, world} from './fake-google.mjs';

const guest = (start, more) => ({name: 'Dana Lee', email: 'dana@example.org', start: at(start).toISOString(), duration: 30, notes: 'Hello', ...more});
const has = (w, d, s) => w.slots()[d].includes(at(s).toISOString());

test('offers weekday hours, with notice, and ends calls by closing time', () => {
  const w = world();
  assert.equal(has(w, 30, '2027-01-04 11:30'), false); // under 4 hours away
  assert.equal(has(w, 30, '2027-01-04 12:00'), true);
  assert.equal(has(w, 30, '2027-01-05 09:00'), true);
  assert.equal(has(w, 30, '2027-01-05 16:30'), true);
  assert.equal(has(w, 60, '2027-01-05 16:30'), false);
  assert.equal(has(w, 60, '2027-01-05 16:00'), true);
  assert.equal(has(w, 30, '2027-01-09 10:00'), false); // Saturday
});

test('busy events block times with a buffer; free and declined ones do not', () => {
  const w = world({events: [['2027-01-05 11:00', '2027-01-05 12:00'], ['2027-01-06 11:00', '2027-01-06 12:00', {free: true}], ['2027-01-07 11:00', '2027-01-07 12:00', {declined: true}]]});
  assert.equal(has(w, 30, '2027-01-05 10:00'), true);
  assert.equal(has(w, 30, '2027-01-05 10:30'), false);
  assert.equal(has(w, 60, '2027-01-05 10:00'), false);
  assert.equal(has(w, 30, '2027-01-05 12:00'), false);
  assert.equal(has(w, 30, '2027-01-05 12:30'), true);
  assert.equal(has(w, 30, '2027-01-06 11:00'), true);
  assert.equal(has(w, 30, '2027-01-07 11:00'), true);
});

test('other calendars block times too, using their own replies to invitations', () => {
  const id = 'work@example.net', other = [
    ['2027-01-05 11:00', '2027-01-05 12:00'],
    ['2027-01-06 11:00', '2027-01-06 12:00', {guests: {[id]: 'NO'}}],
    ['2027-01-07 11:00', '2027-01-07 12:00', {declined: true, guests: {[id]: 'YES', 'owner@example.com': 'NO'}}],
    ['2027-01-08 11:00', '2027-01-08 12:00', {free: true}],
  ];
  const w = world({alsoCheck: [id], others: {[id]: other}});
  assert.equal(has(w, 30, '2027-01-05 11:00'), false);
  assert.equal(has(w, 30, '2027-01-06 11:00'), true); // that calendar declined
  assert.equal(has(w, 30, '2027-01-07 11:00'), false); // that calendar accepted
  assert.equal(has(w, 30, '2027-01-08 11:00'), true);
  assert.equal(w.post(guest('2027-01-05 11:00')).error, 'taken');
  assert.equal(world({alsoCheck: ['typo@example.net']}).slots(), undefined); // a wrong address stops booking
});

test('hours stay at 9 to 5 across the spring clock change', () => {
  const w = world({now: '2027-03-10 08:00'});
  assert.equal(has(w, 30, '2027-03-12 09:00'), true);
  assert.equal(has(w, 30, '2027-03-15 09:00'), true);
  assert.equal(at('2027-03-15 09:00').toISOString(), '2027-03-15T13:00:00.000Z');
  assert.equal(new Set(w.slots()[30]).size, w.slots()[30].length);
});

test('a booking sends the invitation with the Zoom link and the notice to the host', () => {
  const w = world(), r = w.post(guest('2027-01-05 10:00', {duration: 60}));
  assert.equal(r.ok, true);
  assert.doesNotMatch(JSON.stringify(r), /zoom/); // the link is only sent by email
  const [ev] = w.log.created;
  assert.equal(ev.e - ev.s, 3600000);
  assert.equal(ev.guests, 'dana@example.org'); assert.equal(ev.sendInvites, true);
  assert.equal(ev.location, 'https://us02web.zoom.us/j/1234567890?pwd=x'); assert.ok(ev.description.includes(ev.location));
  assert.doesNotMatch(ev.description, /Hello/); // visitor text never goes into the outgoing invitation
  assert.match(w.log.mail[0].body, /Hello/); assert.equal(w.log.mail[0].to, 'owner@example.com');
});

test('the same time cannot be booked twice, nor a time that was never offered', () => {
  const w = world();
  assert.equal(w.post(guest('2027-01-05 10:00')).ok, true);
  assert.equal(w.post(guest('2027-01-05 10:00', {email: 'b@example.org'})).error, 'taken');
  assert.equal(w.post(guest('2027-01-05 20:00')).error, 'taken');
  assert.equal(w.post(guest('2027-01-05 13:10')).error, 'taken');
  assert.equal(w.log.created.length, 1);
});

test('limits bookings per person and per day', () => {
  const w = world();
  assert.equal(w.post(guest('2027-01-05 09:00')).ok, true);
  assert.equal(w.post(guest('2027-01-06 09:00')).ok, true);
  assert.equal(w.post(guest('2027-01-07 09:00')).error, 'limit');
  for (let i = 8; i < 16; i++) assert.ok(w.post(guest(`2027-01-${[8, 11, 12, 13, 14, 15, 18, 19][i - 8].toString().padStart(2, 0)} 09:00`, {email: `p${i}@example.org`})).ok);
  assert.equal(w.post(guest('2027-01-20 09:00', {email: 'last@example.org'})).error, 'limit');
});

test('refuses bad input', () => {
  const w = world(), t = '2027-01-05 10:00';
  for (const b of ['nope', 'null', guest(t, {website: 'x'}), guest(t, {name: ''}), guest(t, {name: 'Win at evil.com'}), guest(t, {name: 'http://x'}), guest(t, {email: 'a@b.co,c@d.co'}), guest(t, {email: 'nope'}), guest(t, {duration: 45}), guest(t, {start: 'x'})])
    assert.equal(w.post(b).error, 'invalid', JSON.stringify(b));
  assert.equal(w.post(guest(t, {name: "J. R. O'Neil-Smith Jr."})).ok, true);
  assert.equal(w.log.created.length, 1);
});

test('a calendar failure is reported; if the notice email fails the booking stands', () => {
  const a = world({calendarFails: true});
  assert.equal(a.post(guest('2027-01-05 10:00')).error, 'unavailable');
  assert.equal(a.log.mail.length, 0);
  assert.equal(world({mailFails: true}).post(guest('2027-01-05 10:00')).ok, true);
  assert.equal(world({locked: true}).post(guest('2027-01-05 10:00')).error, 'unavailable');
});

test('no times are offered or booked until a real Zoom link is set', () => {
  for (const zoomLink of ['', 'zoom.us/j/1', 'https://zoom.us.evil.com/j/1']) {
    const w = world({zoomLink});
    assert.equal(w.slots(), undefined);
    assert.equal(w.post(guest('2027-01-05 10:00')).error, 'unavailable');
    assert.equal(w.log.created.length, 0);
    assert.throws(() => w.raw.checkSetup(), /zoomLink/);
  }
  world().raw.checkSetup();
});
