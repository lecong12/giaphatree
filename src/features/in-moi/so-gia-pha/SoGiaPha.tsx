// In sổ gia phả (theo family-app): màn xem trước + tùy chọn như hộp
// "Tùy chọn xuất PDF gia phả" của family-app (bật/tắt từng phần, font
// serif/sans, số trang, nội dung sổ sửa được), xuất PDF qua hộp in trình
// duyệt (chọn "Lưu dưới dạng PDF", khổ A4 dọc). Độc lập với 5 luồng cũ.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookMarked, ChevronLeft, ChevronRight, Printer, X } from 'lucide-react';
import type { Member } from '../../../types/genealogy';
import { dongNam } from '../phaKy';
import {
  CAC_PHAN_SO, GIOI_HAN_NOI_DUNG, NOI_DUNG_MAC_DINH, PHAN_MAC_DINH,
  cacTrangGioiThieu, chuanHoaNoiDung, dungDuLieuSo, uocTinhMucLuc,
  type ChonPhanSo, type DuLieuSo, type FontSo, type MucSo, type NhomDoiSo,
  type NoiDungSo, type PhanSoId,
} from './duLieuSo';
import './SoGiaPha.css';

const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Serif:ital,wght@0,400;0,600;0,700;1,400&family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Dancing+Script:wght@500;700&display=swap';
const KHOA_LUU_NOI_DUNG = 'so-gia-pha-noi-dung-v1';

function napFontSo() {
  if (document.querySelector('link[data-font-so-gia-pha]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONT_URL;
  link.dataset.fontSoGiaPha = '1';
  document.head.appendChild(link);
}

function docNoiDungDaLuu(): NoiDungSo {
  try {
    const raw = localStorage.getItem(KHOA_LUU_NOI_DUNG);
    return raw ? chuanHoaNoiDung(JSON.parse(raw)) : NOI_DUNG_MAC_DINH;
  } catch {
    return NOI_DUNG_MAC_DINH;
  }
}

// Xem trước rút gọn cho nhẹ máy (1.000 người); bản in gồm đủ.
const GIOI_HAN_XEM_TRUOC = { mucMoiDoi: 6, dong: 24 };

interface Props { members: Member[]; onClose: () => void }

export function SoGiaPha({ members, onClose }: Props) {
  const [chon, setChon] = useState<ChonPhanSo>(PHAN_MAC_DINH);
  const [noiDung, setNoiDung] = useState<NoiDungSo>(docNoiDungDaLuu);
  const [font, setFont] = useState<FontSo>('serif');
  const [soTrang, setSoTrang] = useState(true);
  const [xuatDayDu, setXuatDayDu] = useState(false);
  const dl = useMemo(() => dungDuLieuSo(members), [members]);
  const mucLuc = useMemo(() => uocTinhMucLuc(dl, chon, noiDung), [dl, chon, noiDung]);

  useEffect(() => {
    napFontSo();
    document.body.classList.add('so-gia-pha-mo');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('so-gia-pha-mo');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  useEffect(() => {
    try { localStorage.setItem(KHOA_LUU_NOI_DUNG, JSON.stringify(noiDung)); } catch { /* hết chỗ lưu thì bỏ qua */ }
  }, [noiDung]);

  useEffect(() => {
    if (!xuatDayDu) return;
    const tieuDeCu = document.title;
    document.title = `Sổ gia phả ${noiDung.familyName || 'HỌ LÊ CÔNG'}`;
    const xong = () => { document.title = tieuDeCu; setXuatDayDu(false); };
    window.addEventListener('afterprint', xong);
    const hen = window.setTimeout(() => window.print(), 350);
    return () => { window.clearTimeout(hen); window.removeEventListener('afterprint', xong); };
  }, [xuatDayDu, noiDung.familyName]);

  const batTat = (id: PhanSoId) => setChon((c) => ({ ...c, [id]: !c[id] }));
  const suaNoiDung = (key: keyof NoiDungSo, value: string) =>
    setNoiDung((n) => ({ ...n, [key]: value.slice(0, GIOI_HAN_NOI_DUNG[key]) }));
  const khongPhanNao = !Object.values(chon).some(Boolean);

  const truongNgan: { key: keyof NoiDungSo; nhan: string }[] = [
    { key: 'familyName', nhan: 'Tên dòng họ (trên bìa)' },
    { key: 'location', nhan: 'Nguyên quán / địa danh' },
    { key: 'ancestralHall', nhan: 'Nhà thờ họ' },
    { key: 'ancestorAnniversary', nhan: 'Ngày giỗ tổ' },
    { key: 'chiefName', nhan: 'Trưởng họ' },
    { key: 'compilers', nhan: 'Ban biên soạn' },
    { key: 'compiledYear', nhan: 'Năm biên soạn' },
  ];
  const truongDai: { key: keyof NoiDungSo; nhan: string; rows: number }[] = [
    { key: 'preface', nhan: 'Lời nói đầu', rows: 5 },
    { key: 'history', nhan: 'Phả ký - Lịch sử dòng họ', rows: 7 },
    { key: 'ngoaiPha', nhan: 'Ngoại phả', rows: 5 },
    { key: 'phuKhao', nhan: 'Phụ khảo', rows: 5 },
  ];

  return createPortal(
    <div className="sgp" role="dialog" aria-label="In sổ gia phả theo family-app">
      <div className="sgp-thanh">
        <span className="sgp-thanh-ten"><BookMarked className="w-5 h-5" /> In sổ gia phả (theo family-app)</span>
        <span className="sgp-goi-y">
          Cấu trúc sổ như family-app: bìa, mục lục, lời nói đầu/phả ký/ngoại phả/phụ khảo, thống kê,
          sơ đồ, cây thư mục, phả hệ theo đời, dâu và rể, hồ sơ, phụ lục. Bấm Xuất PDF và chọn
          “Lưu dưới dạng PDF” (A4 dọc, in một mặt, mặt sau để trắng). Thông tin liên hệ cá nhân không đưa vào sổ.
        </span>
        <button type="button" className="sgp-nut sgp-nut-chinh" disabled={khongPhanNao || xuatDayDu} onClick={() => setXuatDayDu(true)}>
          <Printer className="w-4 h-4" /> {xuatDayDu ? 'Đang dựng bản đầy đủ…' : 'Xuất PDF (đủ dữ liệu)'}
        </button>
        <button type="button" className="sgp-nut" onClick={onClose} aria-label="Đóng màn in sổ gia phả">
          <X className="w-4 h-4" /> Đóng
        </button>
      </div>

      <div className="sgp-than">
        <aside className="sgp-dieu-khien">
          <h3>1. Nội dung xuất</h3>
          {CAC_PHAN_SO.map((p) => (
            <label key={p.id} className="sgp-phan">
              <input type="checkbox" checked={chon[p.id]} onChange={() => batTat(p.id)} />
              <span><b>{p.ten}</b><small>{p.moTa}</small></span>
            </label>
          ))}
          {khongPhanNao && <p className="sgp-canh-bao">Chưa bật phần nào — hãy tích ít nhất một phần để xuất.</p>}

          <h3>2. Trình bày</h3>
          <label className="sgp-truong">
            Font chữ
            <select value={font} onChange={(e) => setFont(e.target.value as FontSo)}>
              <option value="serif">Noto Serif</option>
              <option value="sans">Be Vietnam Pro</option>
            </select>
          </label>
          <label className="sgp-phan">
            <input type="checkbox" checked={soTrang} onChange={() => setSoTrang((v) => !v)} />
            <span><b>Số trang</b><small>In số trang ở góc dưới phải (trình duyệt hỗ trợ).</small></span>
          </label>

          <h3>3. Nội dung sổ gia phả</h3>
          {truongNgan.map(({ key, nhan }) => (
            <label key={key} className="sgp-truong">
              {nhan}
              <input value={noiDung[key]} maxLength={GIOI_HAN_NOI_DUNG[key]} onChange={(e) => suaNoiDung(key, e.target.value)} />
            </label>
          ))}
          {truongDai.map(({ key, nhan, rows }) => (
            <label key={key} className="sgp-truong">
              {nhan} <small>({noiDung[key].length}/{GIOI_HAN_NOI_DUNG[key]} ký tự)</small>
              <textarea rows={rows} value={noiDung[key]} maxLength={GIOI_HAN_NOI_DUNG[key]} onChange={(e) => suaNoiDung(key, e.target.value)} />
            </label>
          ))}
          <p className="sgp-ghi-chu">
            Nội dung sổ lưu trên máy này (family-app lưu trên máy chủ; bản này chưa có bảng lưu chung).
            Xem trước rút gọn mỗi đời {GIOI_HAN_XEM_TRUOC.mucMoiDoi} mục đầu cho nhẹ máy;
            bản PDF gồm đủ {dl.tk.tong} người.
          </p>
        </aside>

        <main className="sgp-xem-truoc">
          <SachSo dl={dl} chon={chon} noiDung={noiDung} font={font} soTrang={soTrang} mucLuc={mucLuc} dayDu={xuatDayDu} />
        </main>
      </div>
    </div>,
    document.body,
  );
}

interface SachProps {
  dl: DuLieuSo; chon: ChonPhanSo; noiDung: NoiDungSo; font: FontSo;
  soTrang: boolean; mucLuc: ReturnType<typeof uocTinhMucLuc>; dayDu: boolean;
}

function SachSo({ dl, chon, noiDung, font, soTrang, mucLuc, dayDu }: SachProps) {
  const { tk } = dl;
  const rutGon = (tong: number, hien: number) =>
    !dayDu && tong > hien
      ? <p className="sgp-rut-gon">… xem trước rút gọn, còn {tong - hien} dòng nữa trong bản PDF đầy đủ.</p>
      : null;
  const chiTietBia = [
    noiDung.ancestralHall && `Nhà thờ họ: ${noiDung.ancestralHall}`,
    noiDung.ancestorAnniversary && `Ngày giỗ tổ: ${noiDung.ancestorAnniversary}`,
    noiDung.chiefName && `Trưởng họ: ${noiDung.chiefName}`,
    noiDung.compilers && `Ban biên soạn: ${noiDung.compilers}`,
  ].filter(Boolean) as string[];
  const soPhai = dl.soDoPhai.filter((p) => p.tong > 0).length;

  const [latTrang, setLatTrang] = useState(true);
  const [trang, setTrang] = useState(0);
  const [huongLat, setHuongLat] = useState<'toi' | 'lui'>('toi');
  const cacTrang: React.ReactNode[] = [
      chon.bia && (
        <section className="sgp-trang sgp-bia">
          <div className="sgp-bia-vien">
            <div className="sgp-bia-dong-tren">PHẢ HỆ DÒNG HỌ</div>
            <div className="sgp-bia-gach" aria-hidden="true" />
            <h1>GIA PHẢ<br />{(noiDung.familyName || 'HỌ LÊ CÔNG').toUpperCase()}</h1>
            {noiDung.location && <div className="sgp-bia-dia-danh">{noiDung.location}</div>}
            {chiTietBia.map((d) => <div key={d} className="sgp-bia-chi-tiet">{d}</div>)}
            <div className="sgp-bia-so">
              {tk.tong} thành viên · {tk.soDoi} thế hệ · {soPhai} chi/phái
            </div>
            <div className="sgp-bia-nam">
              Biên soạn năm {noiDung.compiledYear || new Date().getFullYear()}
            </div>
          </div>
        </section>
      ),

      chon['muc-luc'] && (
        <section className="sgp-trang">
          <h2>MỤC LỤC SỔ GIA PHẢ</h2>
          <div className="sgp-gach" aria-hidden="true" />
          <p className="sgp-mo-dau">Gồm {tk.tong} thành viên, được sắp xếp theo đời và thứ tự gia đình.</p>
          {mucLuc.map((m) => (
            <div key={m.id} className="sgp-muc-luc-dong">
              <span>{m.ten}</span>
              <span className="sgp-muc-luc-trang">khoảng {m.soTrang} trang · từ trang {m.trangBatDau}</span>
            </div>
          ))}
          <div className="sgp-hop-ghi-chu">
            Số trang là ước tính theo lượng nội dung; số trang thật do hộp in của trình duyệt quyết định.
            Danh lục chỉ hiển thị thông tin gia phả trong hồ sơ thành viên, không in thông tin liên hệ cá nhân.
          </div>
        </section>
      ),

      ...(chon['gioi-thieu'] ? cacTrangGioiThieu(noiDung).map((trang, i) => (
        <section key={`${trang.tieuDe}-${i}`} className="sgp-trang">
          <h2>{trang.tieuDe}</h2>
          <div className="sgp-gach" aria-hidden="true" />
          {(trang.doan.length ? trang.doan : [
            `Cuốn sổ này ghi lại các thành viên, mối liên hệ gia đình và những tư liệu được lưu trong hồ sơ gia phả. Dữ liệu hiện có gồm ${tk.tong} thành viên thuộc ${tk.soDoi} thế hệ, từ NGÀI ĐẦU HỌ ${dl.tenDauHo} đến con cháu hôm nay; từ đời 5 dòng họ chia ${soPhai} phái (${dl.soDoPhai.filter((p) => p.tong > 0).map((p) => p.ten).join(', ')}).`,
            'Nội dung được tổng hợp từ thông tin đã ghi nhận; những mục chưa có dữ liệu được giữ nguyên là chưa cập nhật, không suy đoán bổ sung. Con cháu có thể sửa bài viết này ở cột “Nội dung sổ gia phả” trước khi xuất.',
          ]).map((doan, j) => <p key={j} className="sgp-doan">{doan}</p>)}
        </section>
      )) : []),

      chon['thong-ke'] && (
        <section className="sgp-trang">
          <h2>THỐNG KÊ GIA PHẢ</h2>
          <div className="sgp-gach" aria-hidden="true" />
          <p className="sgp-mo-dau">Thống kê được tính từ hồ sơ thành viên trong lần xuất này.</p>
          {dl.thongKe.map(([nhan, so]) => (
            <div key={nhan} className="sgp-thong-ke-dong"><span>{nhan}</span><b>{so}</b></div>
          ))}
        </section>
      ),

      chon['so-do'] && (
        <section className="sgp-trang">
          <h2>SƠ ĐỒ PHẢ HỆ</h2>
          <div className="sgp-gach" aria-hidden="true" />
          <p className="sgp-mo-dau">
            Sơ đồ rút gọn theo phái. Cây đầy đủ từng người nằm ở Cây thư mục, Phả hệ theo đời
            và các bản in phả đồ khổ lớn của ứng dụng.
          </p>
          <div className="sgp-so-do-goc">
            NGÀI ĐẦU HỌ {dl.tenDauHo}
            <small>Đời 1–4 chưa phân phái · {dl.soNguoiDoi14} người</small>
          </div>
          <div className="sgp-so-do-nhanh">
            {dl.soDoPhai.filter((p) => p.tong > 0).map((p) => (
              <div key={p.ten} className="sgp-so-do-phai">
                <b>{p.ten}</b>
                <small>Cụ {p.cu} (đời 5) · {p.tong} người</small>
                <span>{p.theoDoi.map(([doi, so]) => `Đ${doi}: ${so}`).join(' · ')}</span>
              </div>
            ))}
          </div>
          <div className="sgp-chu-giai">
            <span><i className="sgp-o-mau sgp-o-nam" /> Nam</span>
            <span><i className="sgp-o-mau sgp-o-nu" /> Nữ</span>
            <span><i className="sgp-o-mau sgp-o-vo" /> Vợ/chồng (viền đứt, ghi trong mục chồng)</span>
          </div>
        </section>
      ),

      chon['cay-thu-muc'] && (
        <section className="sgp-trang">
          <h2>CÂY THƯ MỤC GIA PHẢ</h2>
          <div className="sgp-gach" aria-hidden="true" />
          <p className="sgp-mo-dau">Danh sách thành viên theo đời, phái và gia đình; vợ ghi dưới tên chồng.</p>
          {dl.nhom.map((d) => (
            <NhomDoi key={d.doi} nhom={d} dayDu={dayDu} kieu="thu-muc" rutGon={rutGon} />
          ))}
        </section>
      ),

      chon['pha-he'] && (
        <section className="sgp-trang">
          <h2>PHẢ HỆ</h2>
          <div className="sgp-gach" aria-hidden="true" />
          <p className="sgp-mo-dau sgp-giua">Danh sách thành viên được sắp xếp và phân nhóm theo từng đời.</p>
          {dl.nhom.map((d) => (
            <NhomDoi key={d.doi} nhom={d} dayDu={dayDu} kieu="the" rutGon={rutGon} />
          ))}
        </section>
      ),

      chon['dau-re'] && dl.dauRe.length > 0 && (
        <section className="sgp-trang">
          <h2>DÂU VÀ RỂ</h2>
          <div className="sgp-gach" aria-hidden="true" />
          <p className="sgp-mo-dau">Các mối liên kết vợ/chồng được ghi nhận trong hồ sơ thành viên.</p>
          {(dayDu ? dl.dauRe : dl.dauRe.slice(0, GIOI_HAN_XEM_TRUOC.dong)).map((c) => (
            <div key={c.id} className="sgp-cap-dong">
              <span>{c.trai}</span><span className="sgp-voi">với</span>
              <span>{c.gai} <small>({c.loai === 'dau' ? 'dâu' : 'rể'} · đời {c.doi || '?'})</small></span>
            </div>
          ))}
          {rutGon(dl.dauRe.length, Math.min(dl.dauRe.length, GIOI_HAN_XEM_TRUOC.dong))}
        </section>
      ),

      chon['ho-so'] && dl.hoSo.length > 0 && (
        <section className="sgp-trang">
          <h2>HỒ SƠ THÀNH VIÊN</h2>
          <div className="sgp-gach" aria-hidden="true" />
          {(dayDu ? dl.hoSo : dl.hoSo.slice(0, GIOI_HAN_XEM_TRUOC.dong)).map((h) => (
            <article key={h.id} className="sgp-ho-so">
              <h3>{h.ten}</h3>
              <dl>
                <div><dt>Đời</dt><dd>{h.doi ? `Đời ${h.doi}` : 'Chưa cập nhật'}</dd></div>
                <div><dt>Chi/phái</dt><dd>{h.phai}</dd></div>
                <div><dt>Ngày sinh / mất</dt><dd>{h.sinhMat}</dd></div>
                <div><dt>Cha / mẹ</dt><dd>{h.chaMe}</dd></div>
                <div><dt>Vợ / chồng</dt><dd>{h.voChong}</dd></div>
                <div><dt>Nghề nghiệp</dt><dd>{h.ngheNghiep}</dd></div>
              </dl>
              <h4>HỒ SƠ CUỘC ĐỜI</h4>
              {h.noiDung.map((doan, i) => <p key={i} className="sgp-doan">{doan}</p>)}
            </article>
          ))}
          {rutGon(dl.hoSo.length, Math.min(dl.hoSo.length, GIOI_HAN_XEM_TRUOC.dong))}
        </section>
      ),

      chon['phu-luc'] && dl.phuLuc.length > 0 && (
        <section className="sgp-trang">
          <h2>PHỤ LỤC NGƯỜI ĐÃ KHUẤT</h2>
          <div className="sgp-gach" aria-hidden="true" />
          {(dayDu ? dl.phuLuc : dl.phuLuc.slice(0, GIOI_HAN_XEM_TRUOC.dong)).map((m) => (
            <div key={m.id} className="sgp-phu-luc-dong">
              <span>{m.ten} <small>(đời {m.doi || '?'} · {m.phai})</small></span>
              <span className="sgp-phu-luc-nam">{m.sinhMat}{m.gio ? ` · Giỗ ${m.gio} ÂL` : ''}</span>
            </div>
          ))}
          {rutGon(dl.phuLuc.length, Math.min(dl.phuLuc.length, GIOI_HAN_XEM_TRUOC.dong))}
        </section>
      ),
  ].filter(Boolean);
  const trangHienTai = Math.min(trang, Math.max(cacTrang.length - 1, 0));
  const lat = (delta: number) => {
    setHuongLat(delta > 0 ? 'toi' : 'lui');
    setTrang(Math.min(Math.max(trangHienTai + delta, 0), cacTrang.length - 1));
  };
  return (
    <>
      {!dayDu && (
        <div className="sgp-lat-dieu-khien">
          <button type="button" className="sgp-nut" aria-pressed={latTrang}
            onClick={() => setLatTrang((v) => !v)}>
            {latTrang ? 'Xem cuộn dọc' : 'Xem lật trang'}
          </button>
          {latTrang && (
            <>
              <button type="button" className="sgp-nut" disabled={trangHienTai <= 0}
                onClick={() => lat(-1)} aria-label="Trang trước">
                <ChevronLeft className="w-4 h-4" /> Trước
              </button>
              <span className="sgp-lat-so">Trang {trangHienTai + 1}/{cacTrang.length}</span>
              <button type="button" className="sgp-nut" disabled={trangHienTai >= cacTrang.length - 1}
                onClick={() => lat(1)} aria-label="Trang sau">
                Sau <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )}
      <div className={`sgp-sach sgp-font-${font}${soTrang ? ' sgp-co-so-trang' : ''}`}>
        {dayDu || !latTrang ? cacTrang : (
          <div key={`${trangHienTai}-${huongLat}`} className={`sgp-lat sgp-lat-${huongLat}`}>
            {cacTrang[trangHienTai]}
          </div>
        )}
      </div>
    </>
  );
}

function NhomDoi({ nhom, dayDu, kieu, rutGon }: {
  nhom: NhomDoiSo; dayDu: boolean; kieu: 'thu-muc' | 'the';
  rutGon: (tong: number, hien: number) => React.ReactNode;
}) {
  let conLai = dayDu ? Infinity : GIOI_HAN_XEM_TRUOC.mucMoiDoi;
  const tongMuc = nhom.nhanh.reduce((s, n) => s + n.giaDinh.reduce((x, g) => x + g.muc.length, 0), 0);
  let daHien = 0;
  return (
    <div className="sgp-nhom-doi">
      <div className="sgp-doi-tieu-de"><span>{nhom.tieuDe}</span><span>{nhom.tong} người</span></div>
      {nhom.nhanh.map((nhanh) => (
        <div key={nhanh.ten}>
          <div className="sgp-phai-tieu-de"><span>{nhanh.ten}</span><span>{nhanh.tong} người</span></div>
          {nhanh.giaDinh.map((gd, gi) => {
            if (conLai <= 0) return null;
            const muc = gd.muc.slice(0, conLai);
            conLai -= muc.length;
            daHien += muc.length;
            return (
              <div key={`${gd.nhan}-${gi}`}>
                <div className="sgp-gia-dinh-tieu-de">
                  <span>{gd.nhan}</span><span>{gd.tongCon} người con</span>
                </div>
                {kieu === 'the' ? (
                  <div className="sgp-luoi-the">
                    {muc.map((m) => <TheNguoi key={m.muc.id} m={m} />)}
                  </div>
                ) : (
                  muc.map((m) => <DongThuMuc key={m.muc.id} m={m} doi={nhom.doi} />)
                )}
              </div>
            );
          })}
        </div>
      ))}
      {rutGon(tongMuc, daHien)}
    </div>
  );
}

function DongThuMuc({ m, doi }: { m: MucSo; doi: number }) {
  return (
    <div className="sgp-thu-muc-dong" style={{ marginLeft: Math.min(Math.max(doi - 1, 0) * 8, 40) }}>
      <span className="sgp-huy-hieu">{m.thuTuAnhEm}</span>
      <span className="sgp-thu-muc-than">
        <b>{m.muc.hoTen || 'Chưa rõ tên'}</b>
        {m.muc.vo.map((v) => (
          <small key={v.id}>{v.nhan}: {v.hoTen || 'Chưa rõ tên'}</small>
        ))}
      </span>
    </div>
  );
}

function TheNguoi({ m }: { m: MucSo }) {
  const nam = dongNam(m.muc);
  return (
    <article className="sgp-the">
      <span className="sgp-huy-hieu">{m.thuTuAnhEm}</span>
      <div className="sgp-the-than">
        <div className="sgp-the-ten">
          <b>{m.muc.hoTen || 'Chưa rõ tên'}</b>
          <span>{m.gioiTinh}</span>
        </div>
        <div className="sgp-the-dong">
          <span><b>Chi/phái:</b> {m.phai}</span>
          <span><b>Sinh / mất:</b> {nam || 'Chưa rõ'}{m.muc.gio ? ` · Giỗ ${m.muc.gio} ÂL` : ''}</span>
        </div>
        {m.conNhan && <div className="sgp-the-dong"><b>Con:</b> {m.conNhan}</div>}
        {m.muc.vo.map((v) => (
          <div key={v.id} className="sgp-the-vo">
            <b>{v.nhan}</b>
            <span>
              {v.hoTen || 'Chưa rõ tên'}
              {(dongNam(v) || v.gio) && ` · ${dongNam(v)}${v.gio ? ` · Giỗ ${v.gio} ÂL` : ''}`}
            </span>
          </div>
        ))}
        {m.muc.conThieu.length > 0 && <div className="sgp-thieu">Còn thiếu: {m.muc.conThieu.join(', ')}</div>}
      </div>
    </article>
  );
}
