import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Newspaper, Share2 } from 'lucide-react';
import { EmptyState, PageLoader, Reveal, useToast } from '../../components/ui';
import { http } from '../../services/http';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const CATEGORIES = { TOURNAMENT: 'Giải đấu', TIPS: 'Mẹo luyện tập', COMMUNITY: 'Cộng đồng', PROMOTION: 'Khuyến mãi', NEWS: 'Tin tức' };
const FALLBACK = 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1400&q=70';
const dateOf = (n) => new Date(n.publishedDate || n.date || n.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: 'long', year: 'numeric' });

/** One news article with related stories. */
export default function NewsDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [item, setItem] = useState(undefined);
  const [related, setRelated] = useState([]);

  useEffect(() => {
    setItem(undefined);
    http.get(`/news/${id}`, { auth: false }).then((d) => setItem(d?.data ?? d ?? null)).catch(() => setItem(null));
    http.get('/news', { auth: false }).then((d) => setRelated(asList(d).filter((n) => String(n.id) !== String(id)).slice(0, 3))).catch(() => {});
    window.scrollTo({ top: 0 });
  }, [id]);

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: item.title, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); toast.success('Đã sao chép liên kết'); }
    } catch { /* user dismissed the share sheet */ }
  };

  if (item === undefined) return <PageLoader />;
  if (!item) return <section className="container page"><div className="card card-pad"><EmptyState icon={Newspaper} title="Không tìm thấy bài viết" action={<Link to="/news" className="btn btn-primary">Về trang tin tức</Link>}>Bài viết có thể đã bị gỡ.</EmptyState></div></section>;

  return (
    <article className="container page" style={{ maxWidth: 880 }}>
      <Link to="/news" className="btn btn-ghost btn-sm" style={{ marginBottom: 12 }}><ArrowLeft size={15} /> Tin tức</Link>
      <Reveal className="stack" style={{ '--stack-gap': '12px' }}>
        <span className="badge badge-ok" style={{ width: 'fit-content' }}>{CATEGORIES[item.category] || item.category || 'Tin tức'}</span>
        <h1 className="h1">{item.title}</h1>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <small className="muted" style={{ fontSize: 13.5 }}>{item.author || 'SportEvent'} · {dateOf(item)}</small>
          <button type="button" className="btn btn-ghost btn-sm" onClick={share}><Share2 size={15} /> Chia sẻ</button>
        </div>
        <div className="vd-hero" style={{ marginTop: 8 }}><img src={item.imageUrl || item.image || FALLBACK} alt="" /></div>
        {item.summary && <p className="lead" style={{ fontWeight: 600, color: 'var(--ink)' }}>{item.summary}</p>}
        <div style={{ fontSize: 16.5, lineHeight: 1.85, color: 'var(--ink-2)', whiteSpace: 'pre-line' }}>{item.content}</div>
      </Reveal>
      {related.length > 0 && (
        <section style={{ marginTop: 48 }}>
          <h2 className="h3" style={{ marginBottom: 12 }}>Bài viết khác</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 14 }}>
            {related.map((n) => (
              <Link key={n.id} to={`/news/${n.id}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden' }}>
                <div className="media" style={{ height: 130 }}><img src={n.imageUrl || n.image || FALLBACK} alt="" loading="lazy" /></div>
                <div className="card-pad"><strong style={{ fontSize: 14.5, lineHeight: 1.4 }}>{n.title}</strong></div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
