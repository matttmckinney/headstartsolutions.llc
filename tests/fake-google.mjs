// Stand-ins for Google Calendar, Mail and Zoom, running the real booking/Code.gs.
import fs from 'node:fs';
import vm from 'node:vm';

export const TZ = 'America/New_York';
const parts = (d, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(d).map(p => [p.type, p.value]));
const wall = (d, tz) => { const p = parts(d, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
export const at = (s, tz = TZ) => { const guess = Date.parse(s.replace(' ', 'T') + ':00Z'); let t = guess; for (let i = 0; i < 2; i++) t += guess - wall(new Date(t), tz); return new Date(t); };

export function world({now = '2027-01-04 08:00', events = [], zoomFails = false, mailFails = false, locked = false, props} = {}) {
  const log = {created: [], mail: [], zoom: []};
  const RealDate = Date, fixed = at(now).getTime();
  class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } }
  const event = (s, e, o = {}) => { const tags = {...o.tags}; return {getStartTime: () => s, getEndTime: () => e, getTransparency: () => o.free ? 'T' : 'O', getMyStatus: () => o.declined ? 'NO' : 'OWNER', getTag: k => tags[k] ?? null, setTag: (k, v) => { tags[k] = v; }}; };
  const store = events.map(([s, e, o]) => event(at(s), at(e), o));
  const cal = {
    getId: () => 'owner@example.com', getTimeZone: () => TZ,
    getEvents: (a, b) => store.filter(ev => ev.getStartTime() < b && ev.getEndTime() > a),
    createEvent: (title, s, e, o) => { const ev = event(s, e); store.push(ev); log.created.push({title, s, e, ...o}); return ev; },
  };
  const ctx = {
    Date: FakeDate, console: {log() {}, error() {}},
    CalendarApp: {getDefaultCalendar: () => cal, getCalendarById: () => null, EventTransparency: {TRANSPARENT: 'T'}, GuestStatus: {NO: 'NO'}},
    Utilities: {
      formatDate: (d, tz, f) => { const p = parts(d, tz); return f === 'yyyy-MM-dd' ? `${p.year}-${p.month}-${p.day}` : f === 'EEE' ? p.weekday : `${f}`; },
      parseDate: (s, tz) => at(s, tz), base64Encode: s => Buffer.from(s).toString('base64'),
    },
    LockService: {getScriptLock: () => ({tryLock: () => !locked, releaseLock() {}})},
    PropertiesService: {getScriptProperties: () => ({getProperty: k => (props || {ZOOM_ACCOUNT_ID: 'acc', ZOOM_CLIENT_ID: 'id', ZOOM_CLIENT_SECRET: 'sec'})[k]})},
    MailApp: {sendEmail: m => { if (mailFails) throw new Error('quota'); log.mail.push(m); }, getRemainingDailyQuota: () => 100},
    ContentService: {MimeType: {JSON: 'json'}, createTextOutput: t => ({text: t, setMimeType() { return this; }})},
    UrlFetchApp: {fetch: (url, o) => {
      log.zoom.push({url, ...o});
      const [code, body] = url.endsWith('/token') ? [200, {access_token: 'tok'}] : zoomFails ? [400, {code: 124}] : [201, {join_url: 'https://zoom.us/j/1?pwd=x', password: 'abc'}];
      return {getResponseCode: () => code, getContentText: () => JSON.stringify(body)};
    }},
  };
  vm.runInNewContext(fs.readFileSync(new URL('../booking/Code.gs', import.meta.url), 'utf8'), ctx);
  return {log, slots: () => JSON.parse(ctx.doGet().text).slots, post: b => JSON.parse(ctx.doPost({postData: {contents: typeof b === 'string' ? b : JSON.stringify(b)}}).text), raw: ctx};
}
