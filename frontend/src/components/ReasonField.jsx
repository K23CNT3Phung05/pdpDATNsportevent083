import { Field } from './ui';

/**
 * A reason / reply the user writes in their own words. The chips are only quick suggestions: picking one fills the
 * box, and the text can then be edited or replaced freely (nothing forces a fixed template).
 */
export default function ReasonField({
  label = 'Lý do', hint, value, onChange, suggestions = [], placeholder = 'Nhập nội dung...', maxLength = 300, rows = 3, required = false, autoFocus = false,
}) {
  const text = value || '';
  return (
    <Field label={`${label}${required ? ' *' : ''}`} hint={hint}>
      <div className="stack" style={{ '--stack-gap': '8px' }}>
        {suggestions.length > 0 && (
          <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }} aria-label="Gợi ý nhanh">
            {suggestions.map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={text.trim() === s} onClick={() => onChange(s)}>{s}</button>
            ))}
          </div>
        )}
        <textarea className="control" rows={rows} maxLength={maxLength} value={text} autoFocus={autoFocus}
          placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <small className="muted" style={{ textAlign: 'right', marginTop: -4 }}>{text.length}/{maxLength}</small>
      </div>
    </Field>
  );
}
