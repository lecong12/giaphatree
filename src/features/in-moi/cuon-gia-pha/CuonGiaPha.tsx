// Cuốn gia phả PDF: mở màn tùy chỉnh trước khi xuất — chọn 1 trong 5 mẫu,
// sửa bìa, bật/tắt chương, xem trước trực tiếp (rút gọn cho nhẹ), rồi bấm
// Xuất PDF mới in toàn bộ dữ liệu qua hộp in của trình duyệt (chọn "Lưu dưới
// dạng PDF"). Font Google có dấu tiếng Việt nạp một lần khi mở màn này.
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Printer, X } from 'lucide-react';
import type { Member } from '../../../types/genealogy';
import { dongNam, nhanVo, type PhaKyMuc } from '../phaKy';
import {
  BIA_MAC_DINH, CAC_CHUONG, CAC_MAU_CUON, CHUONG_MAC_DINH, MAU_MAC_DINH,
  demPhaiTheoDoi, dungDuLieuCuon, mauTheoId, nhanTruyenThong,
  type BiaCuon, type ChonChuong, type ChuongId, type DuLieuCuon, type MauCuon, type MauCuonId,
} from './duLieuCuon';
import './CuonGiaPha.css';

const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Noto+Serif:ital,wght@0,400;0,600;0,700;1,400&family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Lora:ital,wght@0,500;0,600;0,700;1,500&family=Merriweather:wght@400;700;900&family=Inter:wght@400;500;600;700&display=swap';

function napFontCuon() {
  if (document.querySelector('link[data-font-cuon-gia-pha]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONT_URL;
  link.dataset.fontCuonGiaPha = '1';
  document.head.appendChild(link);
}

// Giới hạn xem trước để 1.000 người không làm đơ màn hình; khi xuất in đủ.
const GIOI_HAN_XEM_TRUOC = { danhMuc: 36, mucMoiDoi: 6, lichGio: 36, thieu: 24 };

interface Props { members: Member[]; onClose: () => void }

export function CuonGiaPha({ members, onClose }: Props) {
  const [mauId, setMauId] = useState<MauCuonId>(MAU_MAC_DINH);
  const [bia, setBia] = useState<BiaCuon>(BIA_MAC_DINH);
  const [chuong, setChuong] = useState<ChonChuong>(CHUONG_MAC_DINH);
  const [xuatDayDu, setXuatDayDu] = useState(false);
  const mau = mauTheoId(mauId);
  const duLieu = useMemo(() => dungDuLieuCuon(members), [members]);
  const phaiTheoDoi = useMemo(() => demPhaiTheoDoi(members), [members]);
  const ngayIn = new Date().toLocaleDateString('vi-VN');

  useEffect(() => {
    napFontCuon();
    document.body.classList.add('cuon-gia-pha-mo');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('cuon-gia-pha-mo');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Bấm Xuất: dựng bản đầy đủ trước, chờ trình duyệt vẽ xong mới mở hộp in;
  // in xong (afterprint) quay lại bản xem trước rút gọn.
  useEffect(() => {
    if (!xuatDayDu) return;
    const tieuDeCu = document.title;
    document.title = bia.tieuDe.trim() || 'Cuốn gia phả';
    const xong = () => { document.title = tieuDeCu; setXuatDayDu(false); };
    window.addEventListener('afterprint', xong);
    const hen = window.setTimeout(() => window.print(), 350);
    return () => { window.clearTimeout(hen); window.removeEventListener('afterprint', xong); };
  }, [xuatDayDu, bia.tieuDe]);

  const batTatChuong = (id: ChuongId) => setChuong((c) => ({ ...c, [id]: !c[id] }));
  const khongChuongNao = !Object.values(chuong).some(Boolean);

  return createPortal(
    <div className="cgp" role="dialog" aria-label="Xuất cuốn gia phả PDF">
      <div className="cgp-thanh">
        <span className="cgp-thanh-ten"><BookOpen className="w-5 h-5" /> Xuất cuốn gia phả PDF</span>
        <span className="cgp-goi-y">
          Chọn mẫu, sửa bìa, bật/tắt chương rồi xem trước. Bấm Xuất PDF và chọn máy in “Lưu dưới dạng PDF”
          (khổ A4 {mau.huong === 'landscape' ? 'ngang' : 'dọc'}).
        </span>
        <button type="button" className="cgp-nut cgp-nut-chinh" disabled={khongChuongNao || xuatDayDu} onClick={() => setXuatDayDu(true)}>
          <Printer className="w-4 h-4" /> {xuatDayDu ? 'Đang dựng bản đầy đủ…' : 'Xuất PDF (đủ dữ liệu)'}
        </button>
        <button type="button" className="cgp-nut" onClick={onClose} aria-label="Đóng màn cuốn gia phả">
          <X className="w-4 h-4" /> Đóng
        </button>
      </div>

      <div className="cgp-than">
        <aside className="cgp-dieu-khien">
          <h3>1. Chọn mẫu sách</h3>
          <div className="cgp-cac-mau">
            {CAC_MAU_CUON.map((m) => (
              <button
                key={m.id} type="button" onClick={() => setMauId(m.id)}
                className={`cgp-the-mau${m.id === mauId ? ' dang-chon' : ''}`}
                aria-pressed={m.id === mauId}
              >
                <span className="cgp-mau-sac" style={{ background: `linear-gradient(135deg, ${m.mauChinh} 55%, ${m.mauPhu} 55%)` }} />
                <span>
                  <b>{m.ten}</b>
                  <small>{m.moTa}</small>
                </span>
              </button>
            ))}
          </div>

          <h3>2. Tùy chỉnh bìa</h3>
          <label className="cgp-truong">
            Tiêu đề chính
            <input value={bia.tieuDe} onChange={(e) => setBia({ ...bia, tieuDe: e.target.value })} />
          </label>
          <label className="cgp-truong">
            Dòng phụ / địa danh
            <input value={bia.phuDe} onChange={(e) => setBia({ ...bia, phuDe: e.target.value })} />
          </label>
          <button type="button" className="cgp-nut-nho" onClick={() => setBia(BIA_MAC_DINH)}>Khôi phục bìa mặc định</button>

          <h3>3. Chương trong sách</h3>
          {CAC_CHUONG.map((c) => (
            <label key={c.id} className="cgp-chuong">
              <input type="checkbox" checked={chuong[c.id]} onChange={() => batTatChuong(c.id)} />
              <span><b>{c.ten}</b><small>{c.moTa}</small></span>
            </label>
          ))}
          {khongChuongNao && <p className="cgp-canh-bao">Chưa bật chương nào — hãy tích ít nhất một chương để xuất.</p>}
          <p className="cgp-ghi-chu">
            Xem trước rút gọn (mỗi đời {GIOI_HAN_XEM_TRUOC.mucMoiDoi} mục đầu, danh mục {GIOI_HAN_XEM_TRUOC.danhMuc} dòng đầu)
            cho nhẹ máy; bản PDF xuất ra gồm đủ {duLieu.tk.tong} người.
          </p>
        </aside>

        <main className="cgp-xem-truoc">
          <SachCuon
            mau={mau} bia={bia} chuong={chuong} duLieu={duLieu} phaiTheoDoi={phaiTheoDoi}
            ngayIn={ngayIn} dayDu={xuatDayDu}
          />
        </main>
      </div>
    </div>,
    document.body,
  );
}

interface SachProps {
  mau: MauCuon; bia: BiaCuon; chuong: ChonChuong; duLieu: DuLieuCuon;
  phaiTheoDoi: ReturnType<typeof demPhaiTheoDoi>; ngayIn: string; dayDu: boolean;
}

function SachCuon({ mau, bia, chuong, duLieu, phaiTheoDoi, ngayIn, dayDu }: SachProps) {
  const { sach, tk } = duLieu;
  const style = {
    '--cgp-chinh': mau.mauChinh, '--cgp-phu': mau.mauPhu, '--cgp-nen': mau.nen, '--cgp-chu': mau.chu,
    '--cgp-font-tieu-de': mau.fontTieuDe, '--cgp-font-than': mau.fontThan,
    '--cgp-le-trai': `${mau.leTraiMm}mm`,
  } as CSSProperties;
  const danhMuc = dayDu ? duLieu.danhMuc : duLieu.danhMuc.slice(0, GIOI_HAN_XEM_TRUOC.danhMuc);
  const lichGio = dayDu ? duLieu.lichGio : duLieu.lichGio.slice(0, GIOI_HAN_XEM_TRUOC.lichGio);
  const thieu = dayDu ? duLieu.thieuThongTin : duLieu.thieuThongTin.slice(0, GIOI_HAN_XEM_TRUOC.thieu);
  const rutGon = (tong: number, hien: number) =>
    !dayDu && tong > hien ? <p className="cgp-rut-gon">… xem trước rút gọn, còn {tong - hien} dòng nữa trong bản PDF đầy đủ.</p> : null;

  return (
    <div className={`cgp-sach cgp-mau-${mau.id} cgp-${mau.huong}`} style={style}>
      {chuong.bia && (
        <section className="cgp-trang cgp-bia">
          <div className="cgp-bia-vien">
            <div className="cgp-bia-hoa-van" aria-hidden="true">❦ ◆ ❦</div>
            <h1>{bia.tieuDe || 'CUỐN GIA PHẢ'}</h1>
            {bia.phuDe && <div className="cgp-bia-phu">{bia.phuDe}</div>}
            <div className="cgp-bia-so">
              {tk.tong} người · {tk.soDoi} đời · {tk.conSong} còn sống · {tk.daMat} đã mất
            </div>
            <div className="cgp-bia-ngay">Ấn bản ngày {ngayIn}</div>
          </div>
        </section>
      )}

      {chuong['loi-tua'] && (
        <section className="cgp-trang">
          <h2>{mau.id === 'tap-chi' ? 'Câu chuyện dòng họ' : 'Lời tựa'}</h2>
          {mau.id === 'tap-chi' ? (
            <>
              <p className="cgp-doan">
                Cuốn tạp chí di sản này kể lại dòng họ bằng chính những gì gia phả đã ghi: số đời, các phái,
                những người trường thọ và ngày giỗ của tiền nhân. Nơi hồ sơ chưa ghi, sách để trống để con cháu bổ sung,
                không suy đoán thành sự kiện.
              </p>
              {duLieu.cacMoc.map((moc) => <p key={moc} className="cgp-doan">{moc}</p>)}
            </>
          ) : (
            <>
              <p className="cgp-doan">
                Cuốn gia phả này ghi lại {tk.tong} người qua {tk.soDoi} đời của dòng tộc, từ NGÀI ĐẦU HỌ
                {sach.cacDoi[0]?.muc[0] ? ` ${sach.cacDoi[0].muc[0].hoTen}` : ''} đến con cháu hôm nay.
                Mỗi người ghi năm sinh, năm mất, ngày giỗ âm lịch cùng quan hệ Cha mẹ, vợ chồng và con cái theo dữ liệu gia phả hiện có.
              </p>
              <p className="cgp-doan">
                Thông tin còn thiếu được đánh dấu trong sách để con cháu các chi, các phái bổ sung cho các ấn bản sau.
                Kính mong con cháu giữ gìn cuốn sách, cập nhật sinh – hôn – tử về ban quản trị họ để gia phả ngày càng đầy đủ.
              </p>
            </>
          )}
          <h3 className="cgp-muc-luc-ten">Mục lục</h3>
          <ol className="cgp-muc-luc">
            {CAC_CHUONG.filter((c) => chuong[c.id] && c.id !== 'bia').map((c) => <li key={c.id}>{c.ten}</li>)}
          </ol>
        </section>
      )}

      {chuong['thong-ke'] && (
        <section className="cgp-trang">
          <h2>Thống kê dòng tộc</h2>
          <div className="cgp-o-thong-ke">
            <div><b>{tk.tong}</b><span>Tổng số người</span></div>
            <div><b>{tk.soDoi}</b><span>Số đời</span></div>
            <div><b>{tk.conSong}</b><span>Còn sống</span></div>
            <div><b>{tk.daMat}</b><span>Đã mất</span></div>
            <div><b>{tk.nam}</b><span>Nam</span></div>
            <div><b>{tk.nu}</b><span>Nữ</span></div>
          </div>
          <table className="cgp-bang">
            <thead><tr><th>Phái</th><th>Tổng</th><th>Còn sống</th><th>Đã mất</th></tr></thead>
            <tbody>
              {tk.theoPhai.filter((p) => p.tong > 0).map((p) => (
                <tr key={p.ma}><td>{p.ten}</td><td>{p.tong}</td><td>{p.conSong}</td><td>{p.daMat}</td></tr>
              ))}
            </tbody>
          </table>
          <h3>Số người theo đời</h3>
          <table className="cgp-bang">
            <thead><tr><th>Đời</th><th>Số người</th></tr></thead>
            <tbody>
              {sach.cacDoi.map((d) => (
                <tr key={d.doi}><td>{d.doi > 0 ? `Đời thứ ${d.doi}` : 'Chưa rõ đời'}</td><td>{d.soNguoi}</td></tr>
              ))}
            </tbody>
          </table>
          {duLieu.truongTho.length > 0 && (
            <>
              <h3>Người trường thọ (từ 80 tuổi, theo năm ghi trong phả)</h3>
              <ul className="cgp-danh-sach-don">
                {duLieu.truongTho.map((n) => (
                  <li key={n.id}>{n.ten} (đời {n.doi}) — sinh {n.namSinh}{n.namMat ? `, mất ${n.namMat}` : ', còn sống'}, {n.tuoi} tuổi</li>
                ))}
              </ul>
            </>
          )}
          {mau.id === 'ky-niem' && <SoDoPhai phaiTheoDoi={phaiTheoDoi} gocTen={sach.cacDoi[0]?.muc[0]?.hoTen} />}
        </section>
      )}

      {chuong['danh-sach'] && (
        <section className="cgp-trang">
          <h2>Danh sách theo đời / phái</h2>
          <table className="cgp-bang cgp-bang-danh-muc">
            <thead>
              <tr><th>STT</th><th>Họ và tên</th><th>Đời</th><th>Phái</th><th>Năm sinh</th><th>Năm mất</th><th>Giỗ ÂL</th>{mau.id === 'tra-cuu' && <th>Thiếu</th>}</tr>
            </thead>
            <tbody>
              {danhMuc.map((d) => (
                <tr key={d.id} className={d.thieu.length > 0 ? 'cgp-dong-thieu' : undefined}>
                  <td>{d.stt}</td><td>{d.ten}</td><td>{d.doi || '—'}</td><td>{d.phai}</td>
                  <td>{d.namSinh || '—'}</td><td>{d.daMat ? d.namMat || '—' : ''}</td><td>{d.gio || '—'}</td>
                  {mau.id === 'tra-cuu' && <td>{d.thieu.length > 0 ? `⚠ thiếu ${d.thieu.join(', ')}` : ''}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {rutGon(duLieu.danhMuc.length, danhMuc.length)}
        </section>
      )}

      {chuong['chi-tiet'] && (
        <section className="cgp-trang">
          <h2>Chi tiết thành viên theo đời</h2>
          {sach.cacDoi.map((d) => {
            const muc = dayDu ? d.muc : d.muc.slice(0, GIOI_HAN_XEM_TRUOC.mucMoiDoi);
            return (
              <div key={d.doi} className="cgp-doi">
                <h3>{d.doi > 0 ? `Đời thứ ${d.doi}` : 'Chưa rõ đời'} <span>· {d.soNguoi} người</span></h3>
                <div className={mau.id === 'hien-dai' || mau.id === 'ky-niem' ? 'cgp-luoi-the' : undefined}>
                  {muc.map((m) => <MucNguoi key={m.id} m={m} mau={mau} duLieu={duLieu} />)}
                </div>
                {rutGon(d.muc.length, muc.length)}
              </div>
            );
          })}
        </section>
      )}

      {chuong['lich-gio'] && (
        <section className="cgp-trang">
          <h2>Phụ lục: Lịch giỗ âm lịch</h2>
          {duLieu.lichGio.length === 0 ? (
            <p className="cgp-doan">Gia phả chưa ghi ngày giỗ âm lịch của ai.</p>
          ) : (
            <table className="cgp-bang">
              <thead><tr><th>Ngày giỗ ÂL</th><th>Họ và tên</th><th>Đời</th><th>Năm mất</th></tr></thead>
              <tbody>
                {lichGio.map((g) => (
                  <tr key={g.id}><td>{g.gio}</td><td>{g.ten}</td><td>{g.doi || '—'}</td><td>{g.namMat || '—'}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {rutGon(duLieu.lichGio.length, lichGio.length)}
          <h3>Thông tin còn thiếu cần bổ sung ({duLieu.thieuThongTin.length} người)</h3>
          {duLieu.thieuThongTin.length === 0 ? (
            <p className="cgp-doan">Mọi người trong sách đã có đủ tên, năm sinh và năm mất (với người đã mất).</p>
          ) : (
            <ul className="cgp-danh-sach-don">
              {thieu.map((d) => (
                <li key={d.id}>{d.ten} (đời {d.doi || '?'}) — ⚠ thiếu {d.thieu.join(', ')}</li>
              ))}
            </ul>
          )}
          {rutGon(duLieu.thieuThongTin.length, thieu.length)}
        </section>
      )}
    </div>
  );
}

function MucNguoi({ m, mau, duLieu }: { m: PhaKyMuc; mau: MauCuon; duLieu: DuLieuCuon }) {
  const goc = duLieu.theoId.get(m.id);
  const truyenThong = mau.id === 'co-dien' && goc ? nhanTruyenThong(goc) : '';
  const anTang = goc && mau.id === 'co-dien' && String(goc.noi_an_tang || '').trim()
    ? `An táng tại ${goc.noi_an_tang.trim()}` : '';
  const nam = dongNam(m);
  return (
    <article className="cgp-muc">
      <div className="cgp-muc-ten">
        <span className="cgp-stt">{m.doi}.{m.stt}</span> {m.hoTen}
        {m.bietDanh && <span className="cgp-biet-danh"> ({m.bietDanh})</span>}
        {truyenThong && <span className="cgp-nhan-truyen-thong"> · {truyenThong}</span>}
        {m.lietSy && <span className="cgp-liet-sy"> · Liệt sỹ</span>}
      </div>
      {(nam || m.gio) && <div className="cgp-dong">{nam}{m.gio && ` · Giỗ ${m.gio} âm lịch`}</div>}
      {(m.bo || m.me) && (
        <div className="cgp-dong">{m.vaiTroNhan} {m.bo && `ông ${m.bo.hoTen}`}{m.bo && m.me && ' và '}{m.me && `bà ${m.me.hoTen}`}</div>
      )}
      {m.vo.map((v, i) => {
        const voGoc = duLieu.theoId.get(v.id);
        const nhan = mau.id === 'co-dien' && voGoc ? nhanTruyenThong(voGoc) : nhanVo(i + 1, m.vo.length);
        const voAnTang = voGoc && mau.id === 'co-dien' && String(voGoc.noi_an_tang || '').trim()
          ? ` · An táng tại ${voGoc.noi_an_tang.trim()}` : '';
        return (
          <div key={v.id} className="cgp-dong cgp-vo">
            <b>{nhan}:</b> {v.hoTen}{v.bietDanh && ` (${v.bietDanh})`}
            {(dongNam(v) || v.gio) && ` · ${dongNam(v)}${v.gio ? ` · Giỗ ${v.gio} âm lịch` : ''}`}
            {voAnTang}
            {v.conThieu.length > 0 && <span className="cgp-thieu"> · Còn thiếu: {v.conThieu.join(', ')}</span>}
          </div>
        );
      })}
      {m.conTrai.length > 0 && <div className="cgp-dong"><b>Con trai:</b> {m.conTrai.map((c) => c.hoTen).join(', ')}</div>}
      {m.conGai.length > 0 && <div className="cgp-dong"><b>Con gái:</b> {m.conGai.map((c) => c.hoTen).join(', ')}</div>}
      {anTang && <div className="cgp-dong">{anTang}</div>}
      {m.conThieu.length > 0 && <div className="cgp-thieu">Còn thiếu: {m.conThieu.join(', ')}</div>}
    </article>
  );
}

/** Sơ đồ cây ngang rút gọn mẫu 5: NGÀI ĐẦU HỌ -> 4 phái (đời 5) -> số người từng đời. */
function SoDoPhai({ phaiTheoDoi, gocTen }: { phaiTheoDoi: ReturnType<typeof demPhaiTheoDoi>; gocTen?: string }) {
  const coPhai = phaiTheoDoi.filter((p) => p.tong > 0);
  if (coPhai.length === 0) return null;
  return (
    <div className="cgp-so-do">
      <h3>Sơ đồ song hành: từ NGÀI ĐẦU HỌ đến các phái</h3>
      <div className="cgp-so-do-goc">{gocTen || 'NGÀI ĐẦU HỌ'}<small>Đời 1–4 chưa phân phái</small></div>
      <div className="cgp-so-do-nhanh">
        {coPhai.map((p) => (
          <div key={p.ten} className="cgp-so-do-phai">
            <b>{p.ten}</b>
            <small>Cụ {p.cu} (đời 5) · {p.tong} người</small>
            <span>
              {[...p.theoDoi.entries()].sort((a, b) => a[0] - b[0]).map(([doi, so]) => `Đ${doi}: ${so}`).join(' · ')}
            </span>
          </div>
        ))}
      </div>
      <div className="cgp-tieu-su-phai">
        {coPhai.map((p) => (
          <p key={p.ten} className="cgp-doan">
            <b>{p.ten}</b> do cụ {p.cu} đứng đầu từ đời 5, hiện ghi {p.tong} người
            {p.theoDoi.size > 0 && ` qua các đời ${Math.min(...p.theoDoi.keys())}–${Math.max(...p.theoDoi.keys())}`}.
            Tiểu sử từng người của phái nằm ở chương Chi tiết thành viên.
          </p>
        ))}
      </div>
    </div>
  );
}
