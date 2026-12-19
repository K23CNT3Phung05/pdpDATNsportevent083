import { Fragment, useMemo } from 'react';

const nf = (v, digits = 1) => v.toLocaleString('vi-VN', { maximumFractionDigits: digits });
/** Short money for axes and labels: 1,2 tr · 450k · 1,5 tỷ. */
export const compactVnd = (v) => (v >= 1e9 ? `${nf(v / 1e9)} tỷ` : v >= 1e6 ? `${nf(v / 1e6)} tr` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(Math.round(v)));
const fullVnd = (v) => `${Math.round(v).toLocaleString('vi-VN')}đ`;

/** Round axis: a 1/2/5 step and a top that is a whole number of steps. */
function niceScale(v) {
  if (v <= 0) return { top: 1, ticks: [0] };
  const raw = v / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  const top = step * Math.ceil(v / step);
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
}

/**
 * Column chart, single or stacked.
 * rows: [{ key, label, long, values: [n per series], count?, current?, future? }]
 * series: [{ label, color }] — the first series sits at the base of each column.
 * Every column has its own axis label, today is marked, the dashed line is the average of the days so far,
 * and the highest column carries its value.
 */
export function ColumnChart({ rows, series, height = 240, format = fullVnd, tick = compactVnd, countLabel = 'lịch', average = true, averageLabel = 'TB', note }) {
  const totals = rows.map((r) => r.values.reduce((s, v) => s + v, 0));
  const { top, ticks } = niceScale(Math.max(0, ...totals));
  const elapsed = rows.filter((r) => !r.future);
  const avg = elapsed.length ? elapsed.reduce((s, r) => s + r.values.reduce((a, v) => a + v, 0), 0) / elapsed.length : 0;
  const peak = totals.reduce((best, t, i) => (t > (best < 0 ? 0 : totals[best]) ? i : best), -1);
  const empty = totals.every((t) => t === 0);
  const dense = rows.length > 16;
  const pct = (v) => `${(v / top) * 100}%`;

  return (
    <div className={`cc${dense ? ' is-dense' : ''}`} style={{ '--cc-h': `${height}px` }}>
      {series.length > 1 && (
        <div className="cc-legend">{series.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>)}</div>
      )}
      <div className="cc-body">
        <div className="cc-yaxis" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ bottom: pct(t) }}>{tick(t)}</span>)}</div>
        <div className="cc-plot" role="img" aria-label={note || `Biểu đồ ${rows.length} cột`}>
          {ticks.map((t) => <i key={t} className="cc-grid" style={{ bottom: pct(t) }} />)}
          {empty && <p className="cc-empty">Chưa có số liệu trong kỳ này</p>}
          {average && !empty && avg > 0 && (
            <div className="cc-avg" style={{ bottom: pct(avg) }}><span>{averageLabel} {tick(avg)}</span></div>
          )}
          <div className="cc-cols">
            {rows.map((r, i) => {
              const total = totals[i];
              const h = (total / top) * 100;
              const edge = i < rows.length * 0.15 ? ' tip-left' : i > rows.length * 0.85 ? ' tip-right' : '';
              return (
                <div key={r.key} className={`cc-col${r.current ? ' is-current' : ''}${r.future ? ' is-future' : ''}${edge}`} tabIndex={0}
                  aria-label={`${r.long}: ${format(total)}`}>
                  {i === peak && total > 0 && <span className="cc-peak" style={{ bottom: `calc(${h}% + 4px)` }}>{tick(total)}</span>}
                  <span className="cc-tip" style={{ bottom: `calc(${Math.min(h, 70)}% + 26px)` }}>
                    <strong>{format(total)}</strong>
                    <small>{r.long}</small>
                    {series.length > 1 && series.map((s, k) => <small key={s.label}><i style={{ background: s.color }} />{s.label} {format(r.values[k])}</small>)}
                    {r.count > 0 && <small>{r.count} {countLabel}</small>}
                  </span>
                  <span className="cc-stack" style={{ height: `${h}%` }}>
                    {series.map((s, k) => r.values[k] > 0 && <span key={s.label} className="cc-seg" style={{ flexGrow: r.values[k], background: s.color }} />).reverse()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="cc-axis" aria-hidden="true">
        {rows.map((r) => <span key={r.key} className={r.current ? 'is-current' : r.weekend ? 'is-weekend' : ''}>{r.label}</span>)}
      </div>
    </div>
  );
}

const WEEK = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [0, 'CN']];
const WEEK_LONG = { 0: 'Chủ nhật', 1: 'Thứ 2', 2: 'Thứ 3', 3: 'Thứ 4', 4: 'Thứ 5', 5: 'Thứ 6', 6: 'Thứ 7' };

/**
 * When customers play: weekday rows × start-hour columns, darker = more bookings.
 * items: [{ day: 0-6 (Sunday = 0), hour: 0-23 }]
 */
export function WeekHourHeatmap({ items }) {
  const { grid, hours, max, best } = useMemo(() => {
    const g = new Map();
    items.forEach(({ day, hour }) => { const k = `${day}-${hour}`; g.set(k, (g.get(k) || 0) + 1); });
    const used = items.map((x) => x.hour);
    const from = Math.min(6, ...used); const to = Math.max(21, ...used);
    let top = null;
    g.forEach((n, k) => { if (!top || n > top.n) top = { n, day: Number(k.split('-')[0]), hour: Number(k.split('-')[1]) }; });
    return { grid: g, hours: Array.from({ length: to - from + 1 }, (_, i) => from + i), max: Math.max(1, ...g.values()), best: top };
  }, [items]);
  const level = (n) => (n ? Math.max(1, Math.ceil((n / max) * 4)) : 0);

  if (!items.length) return <p className="muted" style={{ fontSize: 13.5 }}>Chưa có lịch nào trong kỳ.</p>;
  return (
    <div className="hm">
      <div className="hm-grid" style={{ gridTemplateColumns: `36px repeat(${hours.length}, minmax(18px, 1fr))` }}>
        <span />
        {hours.map((h) => <span key={h} className="hm-hour">{h % 2 === 0 ? `${h}h` : ''}</span>)}
        {WEEK.map(([d, label]) => (
          <Fragment key={d}>
            <span className="hm-day">{label}</span>
            {hours.map((h) => {
              const n = grid.get(`${d}-${h}`) || 0;
              return <span key={h} className={`hm-cell lv${level(n)}`} title={`${WEEK_LONG[d]}, ${String(h).padStart(2, '0')}:00 · ${n} lịch`}>{n || ''}</span>;
            })}
          </Fragment>
        ))}
      </div>
      <div className="hm-foot">
        {best && <span>Đông nhất: <b>{WEEK_LONG[best.day]}, {String(best.hour).padStart(2, '0')}:00</b> ({best.n} lịch)</span>}
        <span className="hm-scale" aria-hidden="true">Ít {[1, 2, 3, 4].map((l) => <i key={l} className={`hm-cell lv${l}`} />)} Nhiều</span>
      </div>
    </div>
  );
}
