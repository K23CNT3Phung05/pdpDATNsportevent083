// Trang 404 khi đường dẫn không tồn tại
import { Link } from 'react-router-dom';
import { Home, MapPin } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <section className="container page" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
      <div className="stack" style={{ justifyItems: 'center', '--stack-gap': '14px' }}>
        <div className="display text-brand" style={{ fontSize: 'clamp(72px, 14vw, 140px)' }}>4<span className="page-loader-ball" style={{ display: 'inline-block', width: '0.7em', height: '0.7em', verticalAlign: 'middle', margin: '0 4px' }} />4</div>
        <h1 className="h2">Bóng đã ra ngoài sân!</h1>
        <p className="lead muted" style={{ maxWidth: 440 }}>Trang bạn tìm không tồn tại hoặc đã được chuyển đi.</p>
        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
          <Link to="/" className="btn btn-primary btn-lg"><Home size={18} /> Về trang chủ</Link>
          <Link to="/venues" className="btn btn-lg"><MapPin size={18} /> Tìm sân</Link>
        </div>
      </div>
    </section>
  );
}
