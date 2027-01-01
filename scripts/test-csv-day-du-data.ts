import { parseCSVToMembers, serializeMembersCsv } from '../src/utils/csv';
import { parseGiaPhaRows } from '../src/utils/excelImport';
import { DATA_CSV_COLUMNS, type Member } from '../src/types/genealogy';
let fail=0; const check=(n:string,c:boolean)=>{console.log(c?'ok':'FAIL',n); if(!c)fail++;};
const base=(p:Partial<Member>):Member=>({id:'D1_001',ho_ten:'Lê Công Mao',vai_tro:'xuat_dinh',gioi_tinh:'Nam',doi:1,id_bo:'',id_chong:'',thu_tu:1,trang_thai:'da_mat',nam_sinh:'',ngay_mat:'',ngay_gio_am:'15/11',thong_tin_chong:'',nghe_nghiep:'',noi_cong_tac:'',hoc_vi:'',hoc_ham:'',giai_thuong:'',so_dien_thoai:'',dia_chi:'',ghi_chu:'',chua_xac_minh:false,id_me:'',biet_danh:'',noi_an_tang:'',link_ban_do:'',hien_thi_in:true,xac_nhan:'chua',xac_nhan_boi:'',xac_nhan_luc:null,version:1,...p});
const members=[base({branch:'0',image:'https://x/y.jpg',biography:'Tiểu sử',gps_hamlet:'Linh An',latitude:'16.8'}),
 base({id:'D1_001_V1',ho_ten:'Tịnh Bà',vai_tro:'vo_dau',gioi_tinh:'Nu',id_chong:'D1_001'}),
 base({id:'D9_191',ho_ten:'Lê Thị Tình(Ba)',vai_tro:'con_gai',gioi_tinh:'Nu',doi:9,id_bo:'D8_001',trang_thai:'con_song',ngay_gio_am:''}),
 base({id:'D9_200',ho_ten:'Nguyễn Văn Sơn',vai_tro:'con_re',doi:9,id_chong:'D9_191',trang_thai:'con_song',ngay_gio_am:''})];
const csv=serializeMembersCsv(members);
const head=csv.replace(/^\uFEFF/,'').split('\n')[0].split(',');
check('41 cột Data đầu', DATA_CSV_COLUMNS.every((c,i)=>head[i]===c));
check('có pid/nguon_sheet', head.includes('pid')&&head.includes('nguon_sheet'));
const back=parseCSVToMembers(csv.replace(/^\uFEFF/,''));
check('nhập lại đủ 4, 0 lỗi', back.members.length===4&&back.errors.length===0);
check('giữ image/biography/gps', back.members[0].image==='https://x/y.jpg'&&back.members[0].biography==='Tiểu sử'&&back.members[0].gps_hamlet==='Linh An');
check('is_live 0 đã mất + giỗ', back.members[0].trang_thai==='da_mat'&&back.members[0].ngay_gio_am==='15/11');
check('vợ pid', back.members[1].vai_tro==='vo_dau'&&back.members[1].id_chong==='D1_001');
check('con rể giữ vai trò+vợ', back.members[3].vai_tro==='con_re'&&back.members[3].id_chong==='D9_191');
// File Data gốc 41 cột (không cột app)
const dataOnly=[DATA_CSV_COLUMNS.join(','),'1,Lê Công Mao,Nam,,, , ,0,0,1,1,,,,,https://img,,,,,,,,,,,,,,,,,,,,,,,'].join('\n');
const d=parseCSVToMembers(dataOnly);
check('Data gốc nhận, is_live 0', d.members.length===1&&d.members[0].trang_thai==='da_mat'&&d.members[0].image==='https://img');
// dData gốc pid
const dHead=[...DATA_CSV_COLUMNS]; const dRow=new Array(41).fill(''); dRow[0]='5001';dRow[1]='Tịnh Bà';dRow[2]='Nữ';dRow[7]='0';dRow[9]='1';dRow[10]='1';
const dd=parseGiaPhaRows([[...dHead,'pid','nguon_sheet'],[...dRow,'1','dData']],[],{replaceAll:true});
check('dData qua Excel rows', dd.added.length===1&&dd.added[0].vai_tro==='vo_dau'&&dd.added[0].id_chong==='1');
// CSV cũ 22 cột vẫn nhập
const old=['id,ho_ten,vai_tro,gioi_tinh,doi,id_bo,id_chong,thu_tu,trang_thai,nam_sinh,ngay_mat,ngay_gio_am,thong_tin_chong,nghe_nghiep,noi_cong_tac,hoc_vi,hoc_ham,giai_thuong,so_dien_thoai,dia_chi,ghi_chu,chua_xac_minh','D1_001,Lê Công Mao,xuat_dinh,Nam,1,,,1,da_mat,,,,,,,,,,,,0'].join('\n');
check('CSV cũ 22 cột', parseCSVToMembers(old).members.length===1);
if(fail)process.exit(1); console.log('CSV đầy đủ đạt');
