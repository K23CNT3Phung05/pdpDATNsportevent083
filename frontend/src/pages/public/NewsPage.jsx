import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Newspaper, Search } from 'lucide-react';
import { EmptyState, Reveal, Skeleton } from '../../components/ui';
import { http } from '../../services/http';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const NEWS_CATEGORIES = { TOURNAMENT: 'Giải đấu', TIPS: 'Mẹo luyện tập', COMMUNITY: 'Cộng đồng', PROMOTION: 'Khuyến mãi', NEWS: 'Tin tức' };
const FALLBACK = 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1000&q=70';
const dateOf = (n) => new Date(n.publishedDate || n.date || n.createdAt).toLocaleDateString('vi-VN');

/** Sports news list with a featured story, category filter and search. */
export default function NewsPage() {
  const [items, setItems] = useState(null);
  const [cat, setCat] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => { http.get('/news', { auth: false }).then((d) => setItems(asList(d))).catch(() => setItems([])); }, []);

  const cats = useMemo(() => [...new Set((items || []).map((n) => n.category).filter(Boolean))], [items]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || []).filter((n) => !cat || n.category === cat).filter((n) => !q || `${n.title} ${n.summary}`.toLowerCase().includes(q));
  }, [items, cat, query]);
  const [featured, ...rest] = shown;

  return (
    <section className="container page stack" style={{ '--stack-gap': '22px' }}>
      <Reveal className="row-between" style={{ flexWrap: 'wrap', alignItems: 'end' }}>
        <div><span className="eyebrow-tag">Tin thể thao</span><h1 className="h1" style={{ marginTop: 6 }}>Tin tức & cẩm nang</h1></div>
        <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', width: 'min(100%, 320px)' }}>
          <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Tìm bài viết..." aria-label="Tìm bài viết" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </Reveal>
      {cats.length > 1 && (
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat('')}>Tất cả</button>
          {cats.map((c) => <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{NEWS_CATEGORIES[c] || c}</button>)}
        </div>
      )}

      {items === null ? <Skeleton height={340} radius={24} /> : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Newspaper} title="Chưa có bài viết phù hợp">Thử từ khóa hoặc chuyên mục khác.</EmptyState></div>
      ) : (
        <>
          <Reveal>
            <Link to={`/news/${featured.id}`} className="card card-hover" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', overflow: 'hidden' }}>
              <div className="media" style={{ minHeight: 260 }}><img src={featured.imageUrl || featured.image || FALLBACK} alt="" /></div>
              <div className="card-pad stack" style={{ '--stack-gap': '10px', alignContent: 'center' }}>
                <span className="badge badge-ok" style={{ width: 'fit-content' }}>{NEWS_CATEGORIES[featured.category] || featured.category || 'Tin tức'}</span>
                <h2 className="h2">{featured.title}</h2>
                <p className="lead" style={{ fontSize: 15.5 }}>{featured.summary}</p>
                <small className="muted">{featured.author} · {dateOf(featured)}</small>
              </div>
            </Link>
          </Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
            {rest.map((n, i) => (
              <Reveal key={n.id} delay={Math.min(i, 6) * 50}>
                <Link to={`/news/${n.id}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden', height: '100%' }}>
                  <div className="media" style={{ height: 170 }}><img src={n.imageUrl || n.image || FALLBACK} alt="" loading="lazy" /></div>
                  <div className="card-pad stack" style={{ '--stack-gap': '6px' }}>
                    <small className="muted" style={{ fontWeight: 700 }}>{NEWS_CATEGORIES[n.category] || n.category} · {dateOf(n)}</small>
                    <strong style={{ lineHeight: 1.4 }}>{n.title}</strong>
                    <p className="muted" style={{ fontSize: 13.5, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.summary}</p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
