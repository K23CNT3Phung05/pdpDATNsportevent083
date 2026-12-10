import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ImageOff, ImagePlus, Images, Trash2, Upload, X } from 'lucide-react';
import { API_BASE_URL, http, unwrap } from '../services/http';
import { IMAGE_LIBRARY } from '../utils/imageLibrary';
import { Alert, Button } from './ui';

const MAX_MB = 5;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const MINE = 'mine';

/** Uploaded files come back as /api/files/...; make them absolute when the API lives on another origin. */
export function mediaUrl(url) {
  if (!url || !/^https?:\/\//i.test(API_BASE_URL) || /^https?:\/\//i.test(url)) return url;
  return new URL(API_BASE_URL).origin + url;
}

/** The signed-in user's own image library, shared by every picker on the page. */
function useMyImages(enabled) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setError('');
    try { setItems((unwrap(await http.get('/uploads/images')) || []).map((m) => ({ ...m, url: mediaUrl(m.url) }))); }
    catch (e) { setItems([]); setError(e.message); }
  }, []);
  useEffect(() => { if (enabled && items === null) reload(); }, [enabled, items, reload]);
  return { items, setItems, error, reload };
}

/**
 * Photo field for add/edit forms.
 * "Kho ảnh của tôi": the user's own uploads — add photos from the device, delete them, pick one.
 * The other tabs (keys of IMAGE_LIBRARY in `groups`) are ready-made sample photos.
 */
export default function ImagePicker({ value, onChange, groups = ['venue'], initialGroup, label = 'ảnh' }) {
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(MINE);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState('');
  const [broken, setBroken] = useState(false);
  const mine = useMyImages(open);
  const tabs = [MINE, ...groups];

  const pick = (url) => { setError(''); setBroken(false); onChange(url); };

  const upload = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setError(''); setOpen(true); setTab(MINE);
    const bad = files.find((f) => !ACCEPT.split(',').includes(f.type) || f.size > MAX_MB * 1024 * 1024);
    if (bad) { setError(`“${bad.name}”: chỉ nhận ảnh JPG, PNG, WEBP, GIF tối đa ${MAX_MB} MB.`); return; }
    setUploading(files.length);
    let last = null;
    for (const file of files) {
      const form = new FormData();
      form.append('file', file);
      try {
        const saved = unwrap(await http.post('/uploads/images', form));
        last = { ...saved, url: mediaUrl(saved.url) };
        mine.setItems((cur) => [last, ...(cur || [])]);
      } catch (err) { setError(`“${file.name}”: ${err.message || 'không tải được'}`); }
      setUploading((n) => n - 1);
    }
    if (last) pick(last.url);
  };

  const remove = async (img) => {
    const using = value === img.url;
    if (!window.confirm(`Xóa “${img.name || 'ảnh'}” khỏi kho?${using ? ' Ảnh này đang được chọn cho mục này.' : ''} Nơi nào còn dùng ảnh này sẽ hiển thị ảnh mặc định của môn thể thao.`)) return;
    try {
      await http.delete(`/uploads/images/${img.id}`);
      mine.setItems((cur) => (cur || []).filter((x) => x.id !== img.id));
      if (using) pick('');
    } catch (err) { setError(err.message); }
  };

  const openLibrary = (start) => { setTab(start); setOpen(true); };
  const samples = IMAGE_LIBRARY[tab]?.items || [];
  return (
    <div className="image-picker">
      <div className="image-picker-main">
        <div className="image-picker-preview">
          {value && !broken
            ? <img src={value} alt={`Xem trước ${label}`} onError={() => setBroken(true)} />
            : <span>{value ? <ImageOff size={26} /> : <ImagePlus size={26} />}<small>{value ? 'Ảnh lỗi, chọn ảnh khác' : 'Chưa có ảnh'}</small></span>}
        </div>
        <div className="image-picker-actions">
          <Button size="sm" variant="soft" icon={Images} onClick={() => (open ? setOpen(false) : openLibrary(MINE))} aria-expanded={open}>{open ? 'Đóng kho ảnh' : 'Kho ảnh'}</Button>
          <Button size="sm" variant="soft" icon={Upload} loading={uploading > 0} onClick={() => inputRef.current?.click()}>Tải ảnh từ máy</Button>
          {value && <Button size="sm" variant="ghost" icon={X} onClick={() => pick('')}>Bỏ ảnh</Button>}
          <small className="muted">Ảnh tải lên được lưu vào kho để dùng lại · JPG, PNG, WEBP · tối đa {MAX_MB} MB</small>
          <input ref={inputRef} type="file" accept={ACCEPT} multiple hidden onChange={upload} aria-label={`Tải ${label} lên`} />
        </div>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {open && (
        <div className="image-picker-library">
          <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
            {tabs.map((g) => (
              <button key={g} type="button" className="chip" aria-pressed={tab === g} onClick={() => setTab(g)}>
                {g === MINE ? `Kho ảnh của tôi${mine.items ? ` (${mine.items.length})` : ''}` : `Mẫu: ${IMAGE_LIBRARY[g].label}`}
              </button>
            ))}
          </div>

          {tab === MINE ? (
            <div className="image-picker-grid">
              <button type="button" className="image-picker-item image-picker-add" onClick={() => inputRef.current?.click()} disabled={uploading > 0}>
                <span className="image-picker-add-icon">{uploading > 0 ? <span className="spinner" aria-hidden="true" /> : <ImagePlus size={24} />}</span>
                <span>{uploading > 0 ? `Đang tải ${uploading} ảnh...` : 'Thêm ảnh vào kho'}</span>
              </button>
              {mine.items === null && <small className="muted" style={{ alignSelf: 'center' }}>Đang mở kho...</small>}
              {mine.items?.map((img) => (
                <div key={img.id} className={`image-picker-item${value === img.url ? ' is-picked' : ''}`}>
                  <button type="button" className="image-picker-select" onClick={() => pick(img.url)} title={`Chọn ${img.name || 'ảnh'}`}>
                    <img src={img.url} alt="" loading="lazy" />
                    <span>{img.name || 'Ảnh đã tải'}</span>
                  </button>
                  {value === img.url && <Check size={16} className="image-picker-check" />}
                  <button type="button" className="image-picker-delete" onClick={() => remove(img)} aria-label={`Xóa ${img.name || 'ảnh'} khỏi kho`} title="Xóa khỏi kho"><Trash2 size={14} /></button>
                </div>
              ))}
              {mine.error && <Alert tone="danger">{mine.error}</Alert>}
            </div>
          ) : (
            <div className="image-picker-grid">
              {samples.map((it) => (
                <div key={it.url + it.label} className={`image-picker-item${value === it.url ? ' is-picked' : ''}`}>
                  <button type="button" className="image-picker-select" onClick={() => pick(it.url)} title={it.label}>
                    <img src={it.url.replace('w=900', 'w=240')} alt="" loading="lazy" />
                    <span>{it.label}</span>
                  </button>
                  {value === it.url && <Check size={16} className="image-picker-check" />}
                </div>
              ))}
            </div>
          )}
          {tab === MINE && mine.items?.length === 0 && (
            <small className="muted">Kho đang trống. Bấm “Thêm ảnh vào kho” để tải ảnh từ máy (chọn được nhiều ảnh một lúc), hoặc dùng ảnh mẫu ở các tab bên cạnh.</small>
          )}
          {initialGroup && tab === MINE && groups.includes(initialGroup) && (
            <button type="button" className="btn btn-sm btn-ghost" style={{ justifySelf: 'start' }} onClick={() => setTab(initialGroup)}>Xem ảnh mẫu {IMAGE_LIBRARY[initialGroup].label.toLowerCase()}</button>
          )}
        </div>
      )}
    </div>
  );
}
