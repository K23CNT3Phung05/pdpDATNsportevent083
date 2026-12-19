/**
 * Dates as the app stores them (yyyy-MM-dd), always in the user's local time.
 * Never use toISOString() for this: it is UTC, so in Vietnam (UTC+7) it gives yesterday before 7:00.
 */
const pad = (n) => String(n).padStart(2, '0');

/** yyyy-MM-dd of a Date, timestamp or date string, in local time. */
export const ymd = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
/** Today as yyyy-MM-dd. */
export const today = () => ymd(new Date());
/** The day n days after `from` (default today) as yyyy-MM-dd; safe across daylight-saving changes. */
export const plusDays = (n, from = new Date()) => { const x = new Date(from); x.setDate(x.getDate() + n); return ymd(x); };
/** Current month as yyyy-MM. */
export const thisMonth = () => today().slice(0, 7);
/** Local "now" as yyyy-MM-ddTHH:mm, to compare with a booking's date + start time. */
export const nowStamp = () => { const x = new Date(); return `${ymd(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };
