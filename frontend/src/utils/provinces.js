// The 34 provincial-level units of Vietnam (since 01/07/2025): 6 centrally-run cities first, then provinces A→Z.
// Names match the provinceName stored on venues, so the search filter and the venue forms use the same spelling.
export const CITIES = ['Hà Nội', 'TP. Hồ Chí Minh', 'Hải Phòng', 'Đà Nẵng', 'Huế', 'Cần Thơ'];

export const PROVINCES = [
  ...CITIES,
  ...['An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Điện Biên', 'Đắk Lắk', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Tĩnh',
    'Hưng Yên', 'Khánh Hòa', 'Lai Châu', 'Lạng Sơn', 'Lào Cai', 'Lâm Đồng', 'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi',
    'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh', 'Thái Nguyên', 'Thanh Hóa', 'Tuyên Quang', 'Vĩnh Long']
    .sort((a, b) => a.localeCompare(b, 'vi')),
];

/** <option>s for a province <select>; keeps an old free-text value selectable so editing never loses it. */
export function provinceOptions(current) {
  const list = current && !PROVINCES.includes(current) ? [current, ...PROVINCES] : PROVINCES;
  return list.map((p) => ({ value: p, label: p }));
}
