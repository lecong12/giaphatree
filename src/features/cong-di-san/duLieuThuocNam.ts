// Đợt 2 (31/12/2026): Bài thuốc Nam trong Tiện ích — tra theo triệu chứng
// thường gặp. Nội dung dân gian tham khảo, KHÔNG thay thế khám/chữa bệnh.
export interface BaiThuocNam {
  ma: string;
  ten: string;
  trieuChung: string;
  cayThuoc: string;
  cachDung: string;
  luuY: string;
}

export const BAI_THUOC_NAM: BaiThuocNam[] = [
  { ma:'cam-cum', ten:'Cảm cúm, sổ mũi, hắt hơi', trieuChung:'cảm cúm sổ mũi hắt hơi nghẹt mũi sốt nhẹ', cayThuoc:'Lá tía tô, kinh giới, bạc hà, gừng tươi, hành lá.', cachDung:'Nấu nước xông hoặc sắc uống nóng như trà gừng tía tô; giữ ấm, uống nhiều nước, nghỉ ngơi.', luuY:'Sốt cao, khó thở, sốt kéo dài trên 3 ngày phải đi khám.' },
  { ma:'ho', ten:'Ho, đau rát họng', trieuChung:'ho khan ho có đờm đau họng rát họng khàn tiếng', cayThuoc:'Lá húng chanh (tần dày lá), quất xanh, mật ong, gừng.', cachDung:'Húng chanh giã dập chưng cách thủy với quất và mật ong, ngậm từng thìa nhỏ trong ngày.', luuY:'Trẻ dưới 1 tuổi không dùng mật ong. Ho ra máu, ho kéo dài phải đi khám.' },
  { ma:'dau-bung', ten:'Đau bụng, đầy hơi, khó tiêu', trieuChung:'đau bụng đầy hơi khó tiêu chướng bụng buồn nôn', cayThuoc:'Gừng tươi, lá mơ lông, củ sả, vỏ quýt khô (trần bì).', cachDung:'Uống trà gừng ấm hoặc nước sả; ăn nhẹ, tránh đồ lạnh và nhiều dầu mỡ.', luuY:'Đau bụng dữ dội, nôn nhiều, sốt, đi ngoài ra máu phải đi cấp cứu.' },
  { ma:'tieu-chay', ten:'Tiêu chảy nhẹ', trieuChung:'tiêu chảy đi ngoài lỏng rối loạn tiêu hóa', cayThuoc:'Lá ổi non, búp ổi, gừng nướng.', cachDung:'Sắc lá ổi non uống thay nước trong ngày; bù nước và điện giải (oresol), ăn cháo loãng.', luuY:'Mất nước, sốt cao, phân có máu, trẻ nhỏ/người già tiêu chảy phải đi khám ngay.' },
  { ma:'tao-bon', ten:'Táo bón', trieuChung:'táo bón khó đi ngoài nóng trong', cayThuoc:'Rau lang, rau mồng tơi, khoai lang, hạt vừng đen.', cachDung:'Ăn canh rau lang/mồng tơi, khoai lang luộc; uống đủ nước, vận động đi bộ hằng ngày.', luuY:'Táo bón kéo dài, đau bụng, sụt cân cần đi khám để loại trừ bệnh lý.' },
  { ma:'mat-ngu', ten:'Khó ngủ, ngủ không sâu', trieuChung:'mất ngủ khó ngủ trằn trọc hồi hộp', cayThuoc:'Tâm sen, lá vông nem, hoa cúc, táo nhân.', cachDung:'Hãm trà tâm sen hoặc lá vông uống buổi tối; tránh cà phê/trà đặc sau 15 giờ.', luuY:'Tâm sen vị đắng, không dùng quá nhiều/lâu ngày. Mất ngủ kéo dài nên đi khám.' },
  { ma:'dau-lung', ten:'Đau lưng, mỏi gối (người lớn tuổi)', trieuChung:'đau lưng mỏi gối đau khớp xương khớp tê mỏi', cayThuoc:'Lá lốt, ngải cứu, dây đau xương, cỏ xước.', cachDung:'Ngải cứu sao nóng với muối chườm chỗ đau; lá lốt nấu canh ăn thường xuyên.', luuY:'Không chườm nóng lên vết thương hở. Đau kèm tê yếu chân, sốt phải đi khám.' },
  { ma:'bong', ten:'Bỏng nhẹ ngoài da', trieuChung:'bỏng rát da phồng rộp cháy nắng', cayThuoc:'Lá nha đam (lô hội), lá bỏng (sống đời).', cachDung:'Rửa mát vùng bỏng bằng nước sạch 15–20 phút, đắp gel nha đam sạch, che gạc vô trùng.', luuY:'Bỏng rộng, bỏng mặt/tay/chân, trẻ nhỏ phải đi cấp cứu. Không bôi kem đánh răng, nước mắm.' },
  { ma:'mun-nhot', ten:'Mụn nhọt, rôm sảy', trieuChung:'mụn nhọt rôm sảy ngứa da nóng trong', cayThuoc:'Lá khế, rau má, kim ngân hoa, bồ công anh.', cachDung:'Nấu nước lá khế/rau má tắm hoặc rửa vùng da; uống nước rau má, ăn mát.', luuY:'Nhọt sưng to, sốt, đau nhiều không tự nặn, đi khám da liễu.' },
  { ma:'huyet-ap', ten:'Hỗ trợ ổn định huyết áp', trieuChung:'huyết áp cao tăng huyết áp đau đầu chóng mặt', cayThuoc:'Hoa hòe, lá sen, cần tây, tỏi.', cachDung:'Hãm trà hoa hòe/lá sen uống hằng ngày kết hợp ăn nhạt, giảm muối, đi bộ đều.', luuY:'Không bỏ thuốc huyết áp bác sĩ kê. Huyết áp quá cao kèm đau ngực, khó thở gọi cấp cứu.' },
  { ma:'gan', ten:'Mát gan, giải nhiệt', trieuChung:'nóng gan mụn ngứa vàng da mệt mỏi chán ăn', cayThuoc:'Cà gai leo, diệp hạ châu (chó đẻ răng cưa), atiso, rau má.', cachDung:'Sắc cà gai leo hoặc hãm atiso uống thay trà trong ngày, hạn chế rượu bia.', luuY:'Vàng da, đau hạ sườn phải, mệt nhiều phải đi khám gan, không tự uống kéo dài.' },
  { ma:'say-xe', ten:'Say xe, buồn nôn khi đi đường', trieuChung:'say xe buồn nôn chóng mặt đi tàu xe', cayThuoc:'Gừng tươi, vỏ quýt, lá bạc hà.', cachDung:'Ngậm lát gừng tươi hoặc uống trà gừng trước khi đi 30 phút; ngồi ghế trước, nhìn xa.', luuY:'Nôn nhiều, chóng mặt dữ dội, đau đầu bất thường cần đi khám.' },
];

function boDau(s: string): string {
  return s.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

export function timThuocNam(tuKhoa: string): BaiThuocNam[] {
  const q = boDau(tuKhoa.trim());
  if (!q) return BAI_THUOC_NAM;
  const tu = q.split(/\s+/).filter(Boolean);
  return BAI_THUOC_NAM.filter((b) => {
    const hay = boDau(`${b.ten} ${b.trieuChung} ${b.cayThuoc}`);
    return tu.every((t) => hay.includes(t));
  });
}
