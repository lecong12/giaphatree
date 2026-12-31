import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { bypassNoteFor, type DataRuleIssue } from '../../utils/dataRules.mjs';

export function dataIssueKey(issue: DataRuleIssue): string {
  return `${issue.rule}|${issue.memberId}|${issue.message}`;
}

/** Mọi lỗi Chặn đều đã có lý do bỏ qua chưa. */
export function allBypassed(
  issues: DataRuleIssue[],
  reasons: Record<string, string>,
): boolean {
  // Chỉ lỗi Chặn khóa lưu; cảnh báo hiện để rà soát, không khóa.
  return issues
    .filter((i) => i.level === 'block')
    .every((i) => (reasons[dataIssueKey(i)] ?? '').trim().length > 0);
}

/** Chuỗi tiền tố ghi vào ngữ cảnh nhật ký (last_change_note). */
export function bypassNoteFromReasons(
  issues: DataRuleIssue[],
  reasons: Record<string, string>,
): string {
  const notes = issues
    .filter((i) => i.level === 'block')
    .map((i) => bypassNoteFor(i, reasons[dataIssueKey(i)] ?? ''));
  // Nhập hàng loạt: lỗi đã hạ thành cảnh báo vẫn cần dấu bỏ qua chung
  // theo quy tắc để cổng lưu/máy chủ không chặn lại sau khi app cho lưu.
  // Máy chủ nhận diện tiền tố "[Bỏ qua R2 " nên dấu chung này đủ qua.
  const downgradedRules = [
    ...new Set(issues.filter((i) => i.downgradedFromBlock).map((i) => i.rule)),
  ];
  for (const rule of downgradedRules) {
    notes.push(
      `[Bỏ qua ${rule} nhập hàng loạt: lỗi thiếu thông tin/suy luận khi nhập file, đã hiện cảnh báo để rà soát sau]`,
    );
  }
  return notes.join(' ');
}

/**
 * Cổng lỗi mức Chặn (mục 3): liệt kê lỗi mới phát sinh, khóa lưu cho tới
 * khi Admin sửa hết hoặc điền lý do "Bỏ qua".
 * Lỗi R5a (đời 1–3 ghi còn sống) sửa ngay tại chỗ bằng nút
 * "Đổi thành đã mất", hoặc sửa tất cả một lần. Lý do bỏ qua chung
 * áp cho mọi lỗi còn lại, khỏi gõ từng ô.
 * Khối này phải nằm trong vùng cuộn được của hộp thoại, không nằm
 * trong footer cố định (nhiều lỗi sẽ đẩy nút Lưu ra ngoài màn hình).
 */
export const DataRuleGate: React.FC<{
  issues: DataRuleIssue[];
  reasons: Record<string, string>;
  onReasonsChange: (reasons: Record<string, string>) => void;
  /** Sửa tại chỗ một lỗi R5a: đổi người đó thành đã mất. */
  onFixDeceased?: (memberId: string) => void;
  /** Sửa tất cả lỗi R5a một lần. */
  onFixAllDeceased?: () => void;
}> = ({ issues, reasons, onReasonsChange, onFixDeceased, onFixAllDeceased }) => {
  const [commonReason, setCommonReason] = useState('');
  if (issues.length === 0) return null;
  const blockIssues = issues.filter((i) => i.level === 'block');
  const warnIssues = issues.filter((i) => i.level !== 'block');
  const r5aIssues = issues.filter((i) => i.rule === 'R5a');
  const remaining = blockIssues.filter((i) => !(reasons[dataIssueKey(i)] ?? '').trim());
  const applyCommonReason = () => {
    const r = commonReason.trim();
    if (!r) return;
    const next = { ...reasons };
    for (const i of blockIssues) {
      const k = dataIssueKey(i);
      if (!(next[k] ?? '').trim()) next[k] = r;
    }
    onReasonsChange(next);
  };
  return (
    <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs space-y-2">
      <p className="font-bold text-red-900 inline-flex items-center gap-1.5">
        <ShieldAlert className="w-4 h-4" />{' '}
        {blockIssues.length > 0
          ? `${blockIssues.length} lỗi mức Chặn — chưa lưu được`
          : 'Không còn lỗi chặn — lưu được'}
        {warnIssues.length > 0 && (
          <span className="font-semibold text-amber-800">· {warnIssues.length} cảnh báo cần rà soát (không khóa lưu)</span>
        )}
        {remaining.length < blockIssues.length && (
          <span className="font-semibold text-red-700">
            (còn {remaining.length} lỗi chưa xử lý)
          </span>
        )}
      </p>
      {blockIssues.length > 0 && (
        <p className="text-red-800">
          Bấm nút sửa ngay tại chỗ, hoặc điền lý do bỏ qua (lý do ghi vào nhật ký sửa).
        </p>
      )}
      <p className="text-stone-700">
        Tổng hợp:{' '}
        {Object.entries(
          issues.reduce<Record<string, number>>((acc, i) => {
            acc[i.rule] = (acc[i.rule] ?? 0) + 1;
            return acc;
          }, {}),
        )
          .map(([rule, n]) => `${rule}: ${n}`)
          .join(' · ')}
      </p>
      {r5aIssues.length > 0 && onFixAllDeceased && (
        <button
          type="button"
          onClick={onFixAllDeceased}
          className="px-3 py-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold cursor-pointer"
        >
          Đổi tất cả {r5aIssues.length} người đời 1–3 thành đã mất
        </button>
      )}
      {blockIssues.length > 0 && (
      <div className="flex gap-2">
        <input
          type="text"
          value={commonReason}
          onChange={(e) => setCommonReason(e.target.value)}
          placeholder="Lý do bỏ qua chung cho mọi lỗi còn lại..."
          className="flex-1 min-w-0 px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white"
        />
        <button
          type="button"
          onClick={applyCommonReason}
          disabled={!commonReason.trim()}
          className="px-3 py-1.5 rounded-lg border border-red-400 font-bold text-red-800 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
        >
          Áp cho tất cả
        </button>
      </div>
      )}
      {blockIssues.map((issue) => {
        const key = dataIssueKey(issue);
        return (
          <div key={key} className="bg-white rounded-lg border border-red-200 p-2.5 space-y-1.5">
            <p className="font-semibold text-stone-900">
              [{issue.rule}] {issue.memberName} ({issue.memberId})
            </p>
            <p className="text-stone-700">{issue.message}</p>
            {issue.rule === 'R5a' && onFixDeceased && (
              <button
                type="button"
                onClick={() => onFixDeceased(issue.memberId)}
                className="px-3 py-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold cursor-pointer"
              >
                Đổi thành đã mất
              </button>
            )}
            <input
              type="text"
              value={reasons[key] ?? ''}
              onChange={(e) => onReasonsChange({ ...reasons, [key]: e.target.value })}
              placeholder="Lý do bỏ qua (bắt buộc nếu vẫn lưu)..."
              className="w-full px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white"
            />
          </div>
        );
      })}
      {warnIssues.slice(0, 100).map((issue) => (
        <div key={dataIssueKey(issue)} className="bg-amber-50 rounded-lg border border-amber-300 p-2.5 space-y-1">
          <p className="font-semibold text-amber-900">
            [{issue.rule}] Cảnh báo: {issue.memberName} ({issue.memberId})
          </p>
          <p className="text-amber-900">{issue.message}</p>
          {issue.suggestion && <p className="text-amber-800">{issue.suggestion}</p>}
          {issue.rule === 'R5a' && onFixDeceased && (
            <button
              type="button"
              onClick={() => onFixDeceased(issue.memberId)}
              className="px-3 py-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold cursor-pointer"
            >
              Đổi thành đã mất
            </button>
          )}
        </div>
      ))}
      {warnIssues.length > 100 && (
        <p className="text-amber-900 font-semibold">
          … và {warnIssues.length - 100} cảnh báo nữa (xem đầy đủ ở mục Sức khỏe dữ liệu sau khi nhập).
        </p>
      )}
    </div>
  );
};
