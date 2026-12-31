// Lệnh 062 (30/12/2026, anh Hán): gom mọi nút chức năng ở đầu trang chính vào
// một menu trượt từ trái sang. File này chỉ dựng danh sách mục (thuần, không
// React) để test được và để App.tsx chỉ còn một chỗ nối.
// Quy tắc: không thêm, không bớt chức năng; mục chỉ Admin vẫn chỉ hiện với Admin,
// mục chỉ Thành viên vẫn chỉ hiện với Thành viên (giống thanh đầu cũ).

export type VaiTro = 'guest' | 'member' | 'admin';

export type MaMuc =
  | 'cong-di-san'
  | 'tien-ich'
  | 'quan-tri'
  | 'ho-so'
  | 'dot-bon'
  | 'dot-nam'
  | 'so-do'
  | 'sua-noi'
  | 'loc'
  | 'lich-gio'
  | 'thong-ke'
  | 'thong-ke-dong-toc'
  | 'xung-ho'
  | 'xac-nhan'
  | 'de-xuat'
  | 'them-nguoi'
  | 'in-an'
  | 'du-lieu'
  | 'duyet'
  | 'doi-mat-khau'
  | 'lich-su'
  | 'huong-dan'
  | 'cai-app'
  | 'tai-khoan';

export type MauSo = 'do' | 'xanh' | 'vang';

export interface MucMenu {
  ma: MaMuc;
  nhan: string;
  moTa: string;
  /** Con số nhỏ bên phải (vd số chờ duyệt). */
  so?: string;
  mauSo?: MauSo;
  /** Mục đang được chọn (tab đang mở, bộ lọc đang bật). */
  dangChon?: boolean;
}

export interface NhomMenu {
  ten: string;
  muc: MucMenu[];
}

export interface DauVaoMenu {
  vaiTro: VaiTro;
  tab: 'ORG_CHART' | 'ADMIN_EDITOR';
  daXacNhan: number;
  tongNguoi: number;
  /** Số đề xuất + ảnh chờ xóa đang chờ Admin duyệt. */
  choDuyet: number;
  /** Số cảnh báo dữ liệu (hiện ở tab Sửa thông tin & Nối nhánh). */
  canhBao: number;
  locDangBat: boolean;
  soKetQuaLoc: number;
}

export const TEN_VAI_TRO: Record<VaiTro, string> = {
  admin: 'Admin',
  member: 'Thành viên',
  guest: 'Khách',
};

export function taoMenu(v: DauVaoMenu): NhomMenu[] {
  const admin = v.vaiTro === 'admin';
  const thanhVien = v.vaiTro === 'member';
  const nhom: NhomMenu[] = [];

  if (admin) {
    nhom.push({
      ten: 'Màn hình',
      muc: [
        { ma: 'so-do', nhan: 'Sơ đồ gia phả chính', moTa: 'Xem cây gia phả', dangChon: v.tab === 'ORG_CHART' },
        {
          ma: 'sua-noi',
          nhan: 'Sửa thông tin & Nối nhánh',
          moTa: 'Sửa từng người, nối các nhánh',
          dangChon: v.tab === 'ADMIN_EDITOR',
          ...(v.canhBao > 0 ? { so: String(v.canhBao), mauSo: 'do' as const } : {}),
        },
      ],
    });
  }

  nhom.push({
    ten: 'Xem',
    muc: [
      { ma: 'cong-di-san', nhan: 'Trang chủ cổng di sản', moTa: 'Tin nóng, giới thiệu, tộc ước, sự kiện' },
      { ma: 'tien-ich', nhan: 'Tiện ích', moTa: 'Lịch âm dương, can chi, văn khấn, thuốc Nam' },
      { ma: 'ho-so', nhan: 'Hồ sơ & xác nhận', moTa: 'Xác nhận cả họ, kho ảnh, ký ức, lịch sử, ấn bản' },
      { ma: 'dot-bon', nhan: 'Việc họ', moTa: 'Xưng hô, mộ phần, quỹ họ, nhắc giỗ, mừng thọ' },
      { ma: 'dot-nam', nhan: 'Quản lý nâng cao', moTa: 'Khôi phục lịch sử, bật/tắt tiện ích, chi phái, học vấn' },
      {
        ma: 'loc',
        nhan: 'Lọc người trên cây',
        moTa: 'Theo đời, còn sống / đã mất, liệt sỹ, cần kiểm tra',
        dangChon: v.locDangBat,
        ...(v.locDangBat ? { so: String(v.soKetQuaLoc), mauSo: 'vang' as const } : {}),
      },
      { ma: 'lich-gio', nhan: 'Lịch giỗ âm lịch', moTa: 'Ngày giỗ 12 tháng trong năm' },
      { ma: 'thong-ke', nhan: 'Thống kê dòng họ', moTa: 'Số người theo đời, sống / mất' },
      { ma: 'thong-ke-dong-toc', nhan: 'Thống kê dòng tộc', moTa: 'Cơ cấu phái, đời, học vấn, giới tính' },
      { ma: 'xung-ho', nhan: 'Tra xưng hô', moTa: 'Gọi nhau thế nào giữa 2 người' },
    ],
  });

  const xacNhan: MucMenu[] = [
    {
      ma: 'xac-nhan',
      nhan: 'Xác nhận thông tin',
      moTa: 'Danh sách đã / chưa xác nhận',
      so: `${v.daXacNhan} / ${v.tongNguoi}`,
      mauSo: 'xanh',
    },
  ];
  if (thanhVien) {
    xacNhan.push(
      { ma: 'de-xuat', nhan: 'Đề xuất sửa thông tin', moTa: 'Gửi Admin duyệt' },
      { ma: 'them-nguoi', nhan: 'Thêm người', moTa: 'Thêm con, vợ / con dâu (gửi Admin duyệt)' },
    );
  }
  nhom.push({ ten: 'Xác nhận & đóng góp', muc: xacNhan });

  const inXuat: MucMenu[] = [
    { ma: 'in-an', nhan: 'In ấn gia phả', moTa: 'Xuất ảnh, PDF bản in, phả đồ' },
  ];
  if (admin) {
    inXuat.push({ ma: 'du-lieu', nhan: 'Xuất nhập file dữ liệu', moTa: 'Excel, sao lưu, khôi phục' });
  }
  nhom.push({ ten: 'In & xuất', muc: inXuat });

  if (admin) {
    nhom.push({
      ten: 'Quản trị',
      muc: [
        { ma: 'quan-tri', nhan: 'Trang quản trị', moTa: 'Thành viên, bài viết, sự kiện, album, sao lưu' },
        {
          ma: 'duyet',
          nhan: 'Duyệt đề xuất',
          moTa: 'Đề xuất và ảnh chờ xóa',
          so: String(v.choDuyet),
          mauSo: v.choDuyet > 0 ? 'do' : 'vang',
        },
        { ma: 'doi-mat-khau', nhan: 'Đổi mật khẩu', moTa: 'Mật khẩu Admin hoặc Thành viên' },
        { ma: 'lich-su', nhan: 'Lịch sử thay đổi', moTa: 'Nhật ký sửa, kể cả Admin' },
      ],
    });
  }

  if (thanhVien) {
    nhom.push({
      ten: 'Đóng góp nội dung',
      muc: [
        { ma: 'quan-tri', nhan: 'Bài viết & album ảnh', moTa: 'Gửi bài chờ duyệt, xem sự kiện, album' },
      ],
    });
  }

  nhom.push({
    ten: 'Khác',
    muc: [
      { ma: 'huong-dan', nhan: 'Hướng dẫn dùng app', moTa: 'Cách xem, sửa, xác nhận' },
      { ma: 'cai-app', nhan: 'Cài app ra màn hình chính', moTa: 'Điện thoại hoặc máy tính' },
      {
        ma: 'tai-khoan',
        nhan: `Tài khoản: ${TEN_VAI_TRO[v.vaiTro]}`,
        moTa: 'Đăng nhập, đổi vai trò, đăng xuất',
      },
    ],
  });

  return nhom;
}

/** Số hiện trên nút Menu (Admin có việc chờ duyệt thì vẫn thấy khi menu đóng). */
export function soTrenNutMenu(v: Pick<DauVaoMenu, 'vaiTro' | 'choDuyet'>): number {
  return v.vaiTro === 'admin' ? v.choDuyet : 0;
}

/** Vuốt sang trái đủ xa (px) thì đóng menu. */
export const VUOT_DONG_PX = 60;
export function vuotDeDong(dx: number, dy: number): boolean {
  return dx <= -VUOT_DONG_PX && Math.abs(dx) > Math.abs(dy);
}
