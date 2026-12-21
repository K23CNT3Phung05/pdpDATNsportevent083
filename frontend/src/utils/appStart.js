// CN: Nhan biet lan mo du an dau tien sau khi bat trinh duyet / bat may: luc do luon vao trang chu.
// A session cookie (deleted when the browser closes) shared by every tab: missing = the app was just started.
const COOKIE = 'se_started';

export const FRESH_START = (() => {
  if (typeof document === 'undefined') return false;
  const started = document.cookie.split('; ').includes(`${COOKIE}=1`);
  if (!started) document.cookie = `${COOKIE}=1; path=/; SameSite=Lax`;
  return !started;
})();

// The address the app was opened at. Only that one is sent home: a click to the sign-in page afterwards goes there.
const START_PATH = typeof window === 'undefined' ? '' : window.location.pathname;
let firstScreen = true;
/** True only while showing the address the freshly started app was opened at. */
export const onFirstScreen = (pathname) => FRESH_START && firstScreen && pathname === START_PATH;
export const leaveFirstScreen = () => { firstScreen = false; };
