// Con rể (con_re): chồng của con gái trong họ, id_chong = mã vợ.
// Phủ: nhãn/màu, validate, cảnh báo, R2/R3, cây (ô vợ, không Chưa nối),
// Excel mẫu đơn giản + STT, GEDCOM chuẩn + vòng tròn, CSV, thống kê,
// gợi ý từ ghi chú của 3 cặp thật họ Lê Công.
import type { Member } from '../src/types/genealogy';
import { VAI_TRO_LABELS, thuTuHienThi, vaiTroHienThi } from '../src/types/genealogy';
import {
  canAddMember, detectDataWarnings, getFamilyRelations, getSpouses,
  goiYVoConRe, validateNewMember,
} from '../src/utils/genealogyRules';
import { buildOrgTreeLayout, expandAncestorsOf } from '../src/utils/treeLayout';
import { parseGiaPhaRows } from '../src/utils/excelImport';
import { branchRowValues, collectAllMembers } from '../src/utils/excelBranchExport';
import { generateGedcom, parseGedcom } from '../src/utils/gedcom';
import { parseCSVToMembers, serializeMembersCsv } from '../src/utils/csv';
import { computeStatistics } from '../src/utils/statistics';
import { buildPosterTree } from '../src/utils/posterLayout';
// @ts-ignore dataRules.mjs
import { checkDataRules } from '../src/utils/dataRules.mjs';

let failed = 0, passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name} ${extra}`); }
}
const mk = (p: Partial<Member>): Member => ({
  id: '', ho_ten: '', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 1, id_bo: '', id_me: '',
  id_chong: '', thu_tu: 1, trang_thai: 'da_mat', nam_sinh: '', ngay_mat: '', ngay_gio_am: '',
  thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '', hoc_vi: '', hoc_ham: '',
  giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '', chua_xac_minh: false,
  biet_danh: '', noi_an_tang: '', link_ban_do: '', hien_thi_in: true, xac_nhan: 'chua',
  xac_nhan_boi: '', xac_nhan_luc: null, version: 1, ...p,
} as Member);

const members = [
  mk({ id: 'D1_001', ho_ten: 'LÊ CÔNG TỔ', doi: 1 }),
  mk({ id: 'D1_001_V1', ho_ten: 'VỢ TỔ', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'D1_001' }),
  mk({ id: 'D2_001', ho_ten: 'LÊ CÔNG CHA', doi: 2, id_bo: 'D1_001', id_me: 'D1_001_V1' }),
  mk({ id: 'D2_001_V1', ho_ten: 'MẸ', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 2, id_chong: 'D2_001' }),
  mk({ id: 'D3_001', ho_ten: 'LÊ THỊ THÔNG', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 3, id_bo: 'D2_001', id_me: 'D2_001_V1', thu_tu: 2 }),
  mk({ id: 'D3_002', ho_ten: 'NGUYỄN THỌ SAN', vai_tro: 'con_re', doi: 3, id_chong: 'D3_001' }),
  mk({ id: 'D3_003', ho_ten: 'LÊ CÔNG EM', doi: 3, id_bo: 'D2_001', id_me: 'D2_001_V1', thu_tu: 3 }),
];
const conRe = members[5];
const vo = members[4];

// Nhãn
check('nhãn Con rể', VAI_TRO_LABELS.con_re === 'Con rể' && vaiTroHienThi(conRe) === 'Con rể');
check('thuTuHienThi Con rể (không Con thứ)', thuTuHienThi(conRe) === 'Con rể');

// Validate
const base = { ho_ten: 'X', vai_tro: 'con_re', gioi_tinh: 'Nam', doi: 3, id_bo: '', id_chong: 'D3_001', thu_tu: 1 };
check('validate con_re đúng vợ', validateNewMember(members, base).ok);
check('validate thiếu vợ bị chặn', !validateNewMember(members, { ...base, id_chong: '' }).ok);
check('validate vợ không phải con_gai bị chặn', !validateNewMember(members, { ...base, id_chong: 'D2_001_V1' }).ok);
check('validate lệch đời vợ bị chặn', !validateNewMember(members, { ...base, doi: 4 }).ok);
check('validate con_re Nữ bị chặn', !validateNewMember(members, { ...base, gioi_tinh: 'Nu' }).ok);
check('canAdd con_re từ con_gai', canAddMember(members, vo, 'con_re') && !canAddMember(members, members[2], 'con_re'));

// Cảnh báo + R2/R3: con rể đúng không sinh lỗi Cha/mẹ
check('detectDataWarnings sạch', detectDataWarnings(members).length === 0, JSON.stringify(detectDataWarnings(members)));
const r = checkDataRules(members, { nowYear: 2026 });
check('dataRules R2=0 R3=0 R4 không tính con rể', r.counts.R2 === 0 && r.counts.R3 === 0 && !r.issues.some((i: { memberId: string }) => i.memberId === 'D3_002'), JSON.stringify(r.issues));
const thieuVo = members.map((m) => (m.id === 'D3_002' ? { ...m, id_chong: '' } : m));
check('con rể thiếu vợ: R2 + cảnh báo', checkDataRules(thieuVo).counts.R2 >= 1 && detectDataWarnings(thieuVo).some((w) => w.memberId === 'D3_002'));
const lechDoi = members.map((m) => (m.id === 'D3_002' ? { ...m, doi: 4 } : m));
check('con rể lệch đời vợ: R3', checkDataRules(lechDoi).counts.R3 >= 1);

// Phối ngẫu hai chiều + quan hệ gia đình
check('getSpouses con_re -> vợ', getSpouses(members, conRe)[0]?.id === 'D3_001');
check('getSpouses con_gai -> chồng con rể', getSpouses(members, vo)[0]?.id === 'D3_002');
check('drawer con_re thấy vợ', getFamilyRelations(members, 'D3_002').spouse?.id === 'D3_001');
check('drawer con_gai thấy chồng', getFamilyRelations(members, 'D3_001').spouse?.id === 'D3_002');

// Cây: con rể trong ô vợ, không Chưa nối, không ô riêng, tổng người giữ nguyên
const layout = buildOrgTreeLayout(members, new Set());
check('cây: không ai Chưa nối', layout.unlinkedMembers.length === 0, JSON.stringify(layout.unlinkedMembers.map((m) => m.id)));
const cardVo = layout.cardById.get('D3_001');
check('cây: con rể trong ô vợ', Boolean(cardVo && cardVo.wives.some((w) => w.id === 'D3_002')));
check('cây: cardById con rể = ô vợ', layout.cardById.get('D3_002') === cardVo);
check('cây: không ô chính riêng cho con rể', !layout.cards.some((c) => c.member.id === 'D3_002'));
const tongTrenCay = layout.cards.reduce((s, c) => s + 1 + c.wives.length + (c.mergedDaughters?.length ?? 0), 0);
check('cây: tổng người khớp', tongTrenCay === members.length, `${tongTrenCay}/${members.length}`);
const layoutRieng = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, 3, true);
check('mỗi người một ô: con rể ô riêng cạnh vợ', layoutRieng.cards.some((c) => c.member.id === 'D3_002' && !c.isPrimary));
const layoutFocus = buildOrgTreeLayout(members, new Set(), 'D3_002');
check('focused root con rể -> ô vợ', layoutFocus.cards.some((c) => c.member.id === 'D3_001' && c.wives.some((w) => w.id === 'D3_002')));
check('expandAncestors con rể mở tổ tiên vợ', expandAncestorsOf('D3_002', members, new Set(['D1_001', 'D2_001'])).size === 0);

// In: poster tree con rể trong ô vợ, không nhân đôi
const poster = buildPosterTree(members);
check('in: con rể không phải ô chính', !poster.main.some((m) => m.id === 'D3_002'));
check('in: con rể trong ô vợ', (poster.wivesOf.get('D3_001') ?? []).some((m) => m.id === 'D3_002'));

// Thống kê
const stats = computeStatistics(members);
check('thống kê con_re=1, tổng khớp', stats.totals.con_re === 1 && stats.totals.xuat_dinh + stats.totals.vo_dau + stats.totals.con_gai + stats.totals.con_re === stats.total);

// Gợi ý từ ghi chú 3 cặp thật
const capThat: [string, string, string, number][] = [
  ['D8_143', 'NGUYỄN THỌ SAN', 'D8_142', 8],
  ['D8_146', 'NGUYỄN CỬU THỂ', 'D8_145', 8],
  ['D9_192', 'NGUYỄN VĂN SƠN', 'D9_191', 9],
];
const tenVo: Record<string, string> = { D8_142: 'LÊ THỊ THÔNG', D8_145: 'LÊ THỊ LUẬT', D9_191: 'LÊ THỊ TÌNH(BA)' };
for (const [id, ten, idVo, doi] of capThat) {
  const ds = [
    mk({ id: idVo, ho_ten: tenVo[idVo], vai_tro: 'con_gai', gioi_tinh: 'Nu', doi, id_bo: 'D7_068' }),
    mk({
      id, ho_ten: ten, doi,
      ghi_chu: `Con rể của họ Lê Công, chồng của ${tenVo[idVo].toLocaleLowerCase('vi-VN')} (${idVo}). Mẫu Excel không có vai trò “Con rể” nên tạm ghi “Con trai”.`,
    }),
  ];
  check(`gợi ý vợ cho ${ten}`, goiYVoConRe(ds, ds[1])?.id === idVo);
}
check('không gợi ý khi ghi chú thường', goiYVoConRe(members, members[2]) === null);

// Excel mẫu đơn giản: Vai trò Con rể + Mã chồng = mã vợ
const excelRows: unknown[][] = [
  ['Đời bắt đầu nhánh', 1],
  [],
  ['Mã người (tự sinh)', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Tên Cha', 'Mã mẹ', 'Tên mẹ', 'Mã chồng', 'Tên chồng', 'Năm sinh', 'Năm mất', 'Ngày giỗ âm', 'Ghi chú', 'Kiểm tra'],
  ['D1_001', 'LÊ CÔNG TỔ', 'NGÀI ĐẦU HỌ', 'Nam', 1, 1, '', '', '', '', '', '', '', '1900', '', '', ''],
  ['D1_001_V1', 'VỢ TỔ', 'Vợ', 'Nữ', 1, 1, '', '', '', '', 'D1_001', '', '', '1901', '', '', ''],
  ['D2_001', 'LÊ THỊ THÔNG', 'Con gái', 'Nữ', 2, 1, 'D1_001', '', 'D1_001_V1', '', '', '', '1925', '2000', '', '', ''],
  ['D2_002', 'NGUYỄN THỌ SAN', 'Con rể', 'Nam', 2, 1, '', '', '', '', 'D2_001', '', '1924', '1999', '', '', ''],
];
const impXl = parseGiaPhaRows(excelRows, []);
check('Excel đơn giản: 0 lỗi, đủ 4 người', impXl.errors.length === 0 && impXl.added.length === 4, JSON.stringify(impXl.errors));
const reXl = impXl.added.find((m) => m.id === 'D2_002');
check('Excel đơn giản: con rể nối vợ, đời theo vợ, không Cha', reXl?.vai_tro === 'con_re' && reXl?.id_chong === 'D2_001' && reXl?.doi === 2 && reXl?.id_bo === '' && reXl?.gioi_tinh === 'Nam');
check('Excel đơn giản: con rể không tính Chưa nối', impXl.unlinkedCount === 0);

// Xuất Excel tổng -> dòng con rể giữ nhãn + mã vợ; nhập lại vòng tròn
const sel = collectAllMembers(members);
check('xuất Excel tổng đủ người, con rể sau vợ', sel.members.length === members.length && sel.members.findIndex((m) => m.id === 'D3_002') === sel.members.findIndex((m) => m.id === 'D3_001') + 1);
const inBranch = new Map(sel.members.map((m) => [m.id, m]));
const rowRe = branchRowValues(conRe, inBranch);
check('dòng Excel con rể: nhãn/Nam/mã vợ', rowRe[2] === 'Con rể' && rowRe[3] === 'Nam' && rowRe[10] === 'D3_001' && rowRe[6] === '' && rowRe[8] === '');

// Excel STT: Nam ghi cột Chồng = STT vợ con gái
const sttRows: unknown[][] = [
  ['STT', 'Họ và tên', 'Giới tính', 'Đời', 'Cha (STT)', 'Mẹ (STT)', 'Chồng (STT)'],
  [1, 'LÊ CÔNG TỔ', 'Nam', 1, '', '', ''],
  [2, 'VỢ TỔ', 'Nữ', 1, '', '', 1],
  [3, 'LÊ THỊ THÔNG', 'Nữ', '', 1, 2, ''],
  [4, 'NGUYỄN THỌ SAN', 'Nam', '', '', '', 3],
];
const impStt = parseGiaPhaRows(sttRows, []);
const reStt = impStt.added.find((m) => m.ho_ten === 'NGUYỄN THỌ SAN');
const voStt = impStt.added.find((m) => m.ho_ten === 'LÊ THỊ THÔNG');
check('Excel STT: Nam + cột Chồng -> con rể nối vợ', impStt.errors.length === 0 && reStt?.vai_tro === 'con_re' && reStt?.id_chong === voStt?.id && reStt?.doi === 2, JSON.stringify(impStt.errors));

// GEDCOM vòng tròn
const ged = generateGedcom(members);
check('GEDCOM xuất _VAI_TRO con_re + FAM HUSB con rể', ged.includes('1 _VAI_TRO con_re') && /1 HUSB @I\d+@/.test(ged));
const back = parseGedcom(ged, []);
const reBack = back.added.find((m) => m.id === 'D3_002');
check('GEDCOM nhập lại giữ con rể/vợ/đời', back.errors.length === 0 && reBack?.vai_tro === 'con_re' && reBack?.id_chong === 'D3_001' && reBack?.doi === 3 && reBack?.id_bo === '', JSON.stringify(back.errors));

// GEDCOM chuẩn không thẻ riêng: vợ có Cha mẹ trong file, chồng không -> con rể
const std = [
  '0 HEAD', '1 CHAR UTF-8',
  '0 @I1@ INDI', '1 NAME Lê Công Cha', '1 SEX M',
  '0 @I2@ INDI', '1 NAME Mẹ', '1 SEX F',
  '0 @I3@ INDI', '1 NAME Lê Thị Thông', '1 SEX F',
  '0 @I4@ INDI', '1 NAME Nguyễn Thọ San', '1 SEX M',
  '0 @I5@ INDI', '1 NAME Nguyễn Văn Con', '1 SEX M',
  '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I3@',
  '0 @F2@ FAM', '1 HUSB @I4@', '1 WIFE @I3@', '1 CHIL @I5@',
  '0 TRLR',
].join('\n');
const impGed = parseGedcom(std, []);
const reGed = impGed.added.find((m) => m.id === 'GEDCOM_I4');
const voGed = impGed.added.find((m) => m.id === 'GEDCOM_I3');
const conGed = impGed.added.find((m) => m.id === 'GEDCOM_I5');
check('GEDCOM chuẩn suy con rể + vợ con gái', reGed?.vai_tro === 'con_re' && reGed?.id_chong === 'GEDCOM_I3' && voGed?.vai_tro === 'con_gai' && voGed?.id_chong === '');
check('GEDCOM chuẩn đời con rể = đời vợ', reGed?.doi === 2 && voGed?.doi === 2);
check('GEDCOM chuẩn con của cặp nối theo mẹ', conGed?.id_bo === 'GEDCOM_I3' && conGed?.id_me === 'GEDCOM_I3' && conGed?.doi === 3);

// CSV vòng tròn
const csvBack = parseCSVToMembers(serializeMembersCsv(members).replace(/^\uFEFF/, ''));
const reCsv = csvBack.members.find((m) => m.id === 'D3_002');
check('CSV giữ con_re/mã vợ/Nam', csvBack.errors.length === 0 && reCsv?.vai_tro === 'con_re' && reCsv?.id_chong === 'D3_001' && reCsv?.gioi_tinh === 'Nam');

// Nhập lại file chuẩn: Con trai tạm + ghi chú con rể -> tự nối vợ, hết Chưa nối
const chuanRows: unknown[][] = [
  [], [],
  ['Mã người (tự sinh)', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Tên Cha', 'Mã mẹ', 'Tên mẹ', 'Mã chồng', 'Tên chồng', 'Năm sinh', 'Năm mất', 'Ngày giỗ âm', 'Ghi chú', 'Kiểm tra'],
  ['D1_001', 'LÊ CÔNG TỔ', 'NGÀI ĐẦU HỌ', 'Nam', 1, 1, '', '', '', '', '', '', '', '1900', '', '', ''],
  ['D1_001_V1', 'VỢ TỔ', 'Vợ', 'Nữ', 1, 1, '', '', '', '', 'D1_001', '', '', '1901', '', '', ''],
  ['D2_001', 'LÊ THỊ TÌNH(BA)', 'Con gái', 'Nữ', 2, 1, 'D1_001', '', 'D1_001_V1', '', '', '', '1925', '', '', '', ''],
  ['D2_002', 'NGUYỄN VĂN SƠN', 'Con trai', 'Nam', 2, 1, '', '', '', '', '', '', '', '', '', 'Con rể của họ Lê Công, chồng của Lê Thị Tình(Ba) (D2_001). Mẫu Excel không có vai trò “Con rể” nên tạm ghi “Con trai”.', 'Thiếu Mã Cha.'],
];
const impChuan = parseGiaPhaRows(chuanRows, []);
const reChuan = impChuan.added.find((m) => m.id === 'D2_002');
check('nhập file chuẩn tự nối con rể với vợ', impChuan.errors.length === 0 && reChuan?.vai_tro === 'con_re' && reChuan?.id_chong === 'D2_001' && reChuan?.doi === 2 && reChuan?.id_bo === '', JSON.stringify(impChuan.errors));
check('nhập file chuẩn con rể hết Chưa nối', impChuan.unlinkedCount === 0);
check('nhập file chuẩn báo đã tự nối', impChuan.warnings.some((w) => w.message.includes('Đã tự nối con rể NGUYỄN VĂN SƠN')));

console.log(`\n${passed} đạt, ${failed} không đạt.`);
if (failed > 0) process.exit(1);
