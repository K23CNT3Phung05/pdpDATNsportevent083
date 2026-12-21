// CN: Chan nhap sai cho moi o nhap: o so chi nhan so, o dien thoai chi nhan so, o ho ten chi nhan chu
/**
 * One guard for every form in the app, so a number box never takes letters and a name box never takes digits.
 *  - <input type="number">              digits only ("-" when min is negative, "." when step is a fraction)
 *  - <input type="tel"> or inputMode="tel"  digits, spaces, "+" and ".", at most 15 digits
 *  - inputMode="numeric"                 digits only
 *  - autoComplete="name"                 letters (Vietnamese included), spaces, "." "'" "-"
 * Typing, pasting and dropping text are all checked; Vietnamese IME composition is left alone.
 */
const NAME_OK = /^[\p{L}\p{M} .'-]*$/u;

function kindOf(el) {
  if (!(el instanceof HTMLInputElement) || el.readOnly || el.disabled || el.dataset.guard === 'off') return null;
  if (el.type === 'number') return 'number';
  if (el.type === 'tel' || el.inputMode === 'tel') return 'tel';
  if (el.inputMode === 'numeric') return 'digits';
  if ((el.getAttribute('autocomplete') || '').trim() === 'name') return 'name';
  return null;
}

function allowedChars(el, kind) {
  if (kind === 'digits') return /^\d*$/;
  if (kind === 'tel') return /^[\d +.]*$/;
  if (kind === 'name') return NAME_OK;
  const min = el.getAttribute('min');
  const step = el.getAttribute('step');
  const neg = min !== null && Number(min) < 0;
  const frac = step !== null && step !== 'any' && !Number.isInteger(Number(step));
  return new RegExp(`^[\\d${neg ? '\\-' : ''}${frac ? '.' : ''}]*$`);
}

/** Text that would be accepted from what was typed or pasted, or null when nothing is allowed. */
function clean(el, kind, text) {
  const ok = allowedChars(el, kind);
  let out = [...text].filter((c) => ok.test(c)).join('');
  if (kind === 'tel') {
    const room = 15 - (el.value.match(/\d/g) || []).length;
    let digits = 0;
    out = [...out].filter((c) => !/\d/.test(c) || ++digits <= room).join('');
  }
  return out;
}

function onBeforeInput(e) {
  const kind = kindOf(e.target);
  if (!kind || e.isComposing || e.data == null || !e.inputType.startsWith('insert')) return;
  if (e.inputType === 'insertCompositionText') return;
  if (clean(e.target, kind, e.data) !== e.data) e.preventDefault();
}

function onPasteOrDrop(e) {
  const kind = kindOf(e.target);
  if (!kind) return;
  const data = e.clipboardData || e.dataTransfer;
  const text = data?.getData('text') ?? '';
  let fixed = clean(e.target, kind, text);
  if (kind === 'tel' || kind === 'digits' || kind === 'number') fixed = fixed.trim();
  if (fixed === text) return;
  e.preventDefault();
  // Put in only the allowed part ("0912-345-678" becomes "0912345678"), and let React see it as typing.
  if (fixed && e.type === 'paste') {
    e.target.focus();
    document.execCommand('insertText', false, fixed);
  }
}

let installed = false;
export function installInputGuard() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('beforeinput', onBeforeInput, true);
  document.addEventListener('paste', onPasteOrDrop, true);
  document.addEventListener('drop', onPasteOrDrop, true);
}

/** Vietnamese phone number: 10–11 digits starting with 0, or +84 then 9–10 digits. Spaces and dots are ignored. */
export const isPhone = (v) => /^(0\d{9,10}|\+84\d{9,10})$/.test(String(v || '').replace(/[\s.]/g, ''));
/** Full name: at least 2 letters, letters and spaces only. */
export const isName = (v) => { const s = String(v || '').trim(); return s.replace(/[^\p{L}]/gu, '').length >= 2 && NAME_OK.test(s); };
