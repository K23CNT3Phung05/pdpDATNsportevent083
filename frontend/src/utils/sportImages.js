// Cover photos per sport, used whenever a venue or tournament has no image of its own.
const img = (id, w = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

const BY_SLUG = {
  football: 'photo-1522778119026-d647f0596c20',
  pickleball: 'photo-1554068865-24cecd4e34b8',
  badminton: 'photo-1626224583764-f87db24ac4ea',
  tennis: 'photo-1595435934249-5df7ed86e1c0',
  volleyball: 'photo-1612872087720-bb876e2e67d1',
  basketball: 'photo-1546519638-68e109498ffc',
  'table-tennis': 'photo-1609710228159-0fa9bd7c0827',
  swimming: 'photo-1530549387789-4c1017266635',
  billiards: 'photo-1575553939928-d03b21323afe',
  golf: 'photo-1535131749006-b7f58c99034b',
  running: 'photo-1552674605-db6ffd4facb5',
};
const NAME_TO_SLUG = {
  'bóng đá': 'football', pickleball: 'pickleball', 'cầu lông': 'badminton', tennis: 'tennis', 'bóng chuyền': 'volleyball',
  'bóng rổ': 'basketball', 'bóng bàn': 'table-tennis', 'bơi lội': 'swimming', 'bi-a': 'billiards', golf: 'golf', 'chạy bộ': 'running',
};
const DEFAULT = 'photo-1517466787929-bc90951d0974';

/** Photo for a sport given its slug or Vietnamese name. */
export function sportImage(slugOrName, width) {
  const key = String(slugOrName || '').trim().toLowerCase();
  return img(BY_SLUG[key] || BY_SLUG[NAME_TO_SLUG[key]] || DEFAULT, width);
}

/** A venue's own photo, or its sport's photo when it has none. */
export function venueImage(v, width) {
  return v?.imageUrl || v?.image || sportImage(v?.sportKey || v?.sportName || v?.sport, width);
}

/** onError handler for <img>: swap a broken venue photo for the sport photo (once). */
export function venueImageFallback(v, width) {
  return (e) => {
    const next = sportImage(v?.sportKey || v?.sportName || v?.sport, width);
    if (e.currentTarget.src !== next) e.currentTarget.src = next;
  };
}
