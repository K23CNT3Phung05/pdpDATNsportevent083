// Ready-made photo library for every add/edit form (venues, counter items, news, tournaments).
// Each photo was checked by eye to match its label; owners can still upload their own.
import { sportImage } from './sportImages';

const u = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=70`;
const SPORTS = ['Bóng đá', 'Pickleball', 'Cầu lông', 'Tennis', 'Bóng chuyền', 'Bóng rổ', 'Bóng bàn', 'Bơi lội', 'Bi-a', 'Golf', 'Chạy bộ'];

export const IMAGE_LIBRARY = {
  venue: {
    label: 'Sân thể thao',
    items: [
      ...SPORTS.map((s) => ({ label: s, url: sportImage(s, 900) })),
      { label: 'Sân bóng đèn đêm', url: u('photo-1431324155629-1a6deb1dec8d') },
      { label: 'Sân cỏ', url: u('photo-1574629810360-7efbbe195018') },
      { label: 'Sân cỏ nhân tạo', url: u('photo-1575361204480-aadea25e6e68') },
      { label: 'Sân bóng rổ ngoài trời', url: u('photo-1519861531473-9200262188bf') },
    ],
  },
  drink: {
    label: 'Đồ uống',
    items: [
      { label: 'Nước suối', url: u('photo-1523362628745-0c100150b504') },
      { label: 'Nước lọc', url: u('photo-1548839140-29a749e1cf4d') },
      { label: 'Nước ngọt lon', url: u('photo-1622483767028-3f66f32aef97') },
      { label: 'Nước cam', url: u('photo-1600271886742-f049cd451bba') },
      { label: 'Trà chanh', url: u('photo-1556679343-c7306c1976bc') },
      { label: 'Nước trái cây', url: u('photo-1497534446932-c925b458314e') },
      { label: 'Sinh tố', url: u('photo-1553530666-ba11a7da3888') },
      { label: 'Sinh tố xay', url: u('photo-1505252585461-04db1eb84625') },
      { label: 'Cà phê', url: u('photo-1509042239860-f550ce710b93') },
    ],
  },
  food: {
    label: 'Đồ ăn',
    items: [
      { label: 'Bánh mì kẹp', url: u('photo-1528735602780-2552fd46c7af') },
      { label: 'Chuối', url: u('photo-1571771894821-ce9b6c11b08e') },
      { label: 'Burger', url: u('photo-1568901346375-23c9450c58cd') },
      { label: 'Pizza', url: u('photo-1565299624946-b28f40a0ae38') },
      { label: 'Pizza miếng', url: u('photo-1594007654729-407eedc4be65') },
      { label: 'Salad', url: u('photo-1512621776951-a57141f2eefd') },
      { label: 'Bữa sáng nhẹ', url: u('photo-1541519227354-08fa5d50c44d') },
      { label: 'Snack, bánh kẹo', url: u('photo-1621939514649-280e2ee25f60') },
    ],
  },
  gear: {
    label: 'Dụng cụ & đồ dùng',
    items: [
      { label: 'Bóng đá', url: u('photo-1614632537190-23e4146777db') },
      { label: 'Bóng & giày đá bóng', url: u('photo-1511886929837-354d827aae26') },
      { label: 'Bóng rổ', url: u('photo-1519861531473-9200262188bf') },
      { label: 'Vợt & bóng tennis', url: u('photo-1592709823125-a191f07a2a5e') },
      { label: 'Cầu lông', url: sportImage('Cầu lông', 900) },
      { label: 'Vợt pickleball', url: sportImage('Pickleball', 900) },
      { label: 'Giày chạy bộ', url: u('photo-1542291026-7eec264c27ff') },
      { label: 'Giày thể thao', url: u('photo-1600185365483-26d7a4cc7519') },
      { label: 'Balo', url: u('photo-1553062407-98eeb64c6a62') },
    ],
  },
  event: {
    label: 'Giải đấu & tin tức',
    items: [
      { label: 'Cúp vô địch', url: u('photo-1518091043644-c1d4457512c6') },
      { label: 'Trận đấu', url: u('photo-1517466787929-bc90951d0974') },
      { label: 'Sân đêm', url: u('photo-1431324155629-1a6deb1dec8d') },
      { label: 'Tập luyện', url: u('photo-1571019613454-1cb2f99b2d8b') },
      ...SPORTS.slice(0, 7).map((s) => ({ label: s, url: sportImage(s, 900) })),
    ],
  },
};

/** Which library tab to open first for a counter-item category. */
export function productGroup(category) {
  const c = String(category || '').toLowerCase();
  if (c.includes('uống')) return 'drink';
  if (c.includes('ăn')) return 'food';
  return 'gear';
}
