import { Link } from 'react-router-dom'
export default function NotFoundPage() {
  return <section className="simple-page"><h1>Không tìm thấy trang</h1><p>Đường dẫn không tồn tại hoặc đang được xây dựng.</p><Link className="button" to="/">Về trang chủ</Link></section>
}
