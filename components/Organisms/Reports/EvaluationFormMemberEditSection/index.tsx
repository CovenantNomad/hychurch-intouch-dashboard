import React, {useState} from "react";
import {IndividualEvaluationDataType} from "../../../../interface/EvaluationFormTypes";

type Props = {
  members: IndividualEvaluationDataType[];
  savedMembers: IndividualEvaluationDataType[];
  excludedIds: string[];
  onToggle: (id: string, field: "isKeep" | "isNew", checked: boolean) => void;
  onSave: () => void;
  onExclude: (ids: string[]) => void;
  onReset: () => void;
  isSaving: boolean;
  warning: string;
};

const buttonClass = "rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

export default function EvaluationFormMemberEditSection({members, savedMembers, excludedIds, onToggle, onSave, onExclude, onReset, isSaving, warning}: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const originals = new Map(savedMembers.map(member => [member.userId, member]));
  const ordered = [...members].sort((a, b) => a.userName.localeCompare(b.userName));
  const changedCount = members.filter(member => {
    const original = originals.get(member.userId);
    return (member.isKeep === true) !== (original?.isKeep === true) || (member.isNew === true) !== (original?.isNew === true);
  }).length;
  const outputMembers = ordered.filter(member => !excludedIds.includes(member.userId));
  const groups = [{key: "isKeep" as const, label: "킵셀원"}, {key: "isNew" as const, label: "새가족"}];

  return (
    <div className="px-4 py-6">
      <section aria-labelledby="classification-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="classification-title" className="text-base font-semibold">킵셀원/새가족 수정</h2>
            <span className="text-xs text-gray-500">킵셀원 {members.filter(member => member.isKeep === true).length}명 · 새가족 {members.filter(member => member.isNew === true).length}명</span>
          </div>
          <div className="flex items-center gap-3">
            {changedCount > 0 && <span className="text-xs text-gray-500">{changedCount}명 변경됨</span>}
            <button type="button" onClick={onSave} disabled={isSaving || !changedCount} className={buttonClass}>{isSaving ? "저장 중…" : "변경사항 저장"}</button>
          </div>
        </div>
        <p className="mb-4 text-xs text-gray-500">체크하면 명단에 추가되고, 해제하면 빠집니다. 수정 후 변경사항을 저장해 주세요.</p>
        <div className="mb-4 border border-gray-200" aria-live="polite">
          {groups.map(({key, label}, index) => {
            const group = ordered.filter(member => member[key] === true);
            return <div key={key} className={`flex ${index ? "border-t border-gray-200" : ""}`}>
              <div className="flex w-32 shrink-0 items-center gap-2 border-r border-gray-200 bg-gray-50 px-4 py-3 text-sm"><span className="font-semibold">{label}</span><span className="text-xs text-gray-500">{group.length}명</span></div>
              <div className="flex flex-wrap items-center gap-2 px-4 py-2">
                {group.length ? group.map(member => {
                  const added = originals.get(member.userId)?.[key] !== true;
                  return <span key={member.userId} className={`inline-flex items-center gap-2 whitespace-nowrap rounded border px-3 py-1 text-sm ${added ? "border-blue-200 bg-blue-50 text-blue-700" : "border-gray-200 bg-gray-50"}`}>
                    {member.userName}{added && <span className="text-xs font-semibold">추가</span>}
                  </span>;
                }) : <span className="text-xs text-gray-500">선택된 셀원이 없습니다.</span>}
              </div>
            </div>;
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {ordered.map(member => <div key={member.userId} className="border border-gray-200 px-3 py-3">
            <p className="mb-2 text-sm font-medium">{member.userName}</p>
            <div className="flex flex-wrap gap-3">
              {groups.map(({key, label}) => <label key={key} className="flex min-h-[24px] items-center gap-1.5 text-xs text-gray-600">
                <input type="checkbox" checked={member[key] === true} disabled={isSaving} onChange={event => onToggle(member.userId, key, event.target.checked)} aria-label={`${member.userName} ${label}`} />{label}
              </label>)}
            </div>
          </div>)}
        </div>
        {warning && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{warning}</p>}
      </section>
      <section className="mt-6 border-t border-gray-200 pt-6" aria-labelledby="print-members-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><h2 id="print-members-title" className="text-base font-semibold">출력명단 수정</h2><span className="text-xs text-gray-500">{outputMembers.length}명</span></div>
          <div className="flex items-center gap-2">
            {selected.length > 0 && <span className="text-xs text-gray-500">{selected.length}명 선택</span>}
            <button type="button" disabled={isSaving || !selected.length} className={buttonClass} onClick={() => {onExclude(selected); setSelected([]);}}>삭제하기</button>
            <button type="button" disabled={isSaving} className={buttonClass} onClick={() => {onReset(); setSelected([]);}}>초기화</button>
          </div>
        </div>
        <p className="mb-4 text-xs text-gray-500">출력에서 제외할 셀원을 체크한 뒤 삭제하기를 눌러주세요. 초기화하면 전체 출력명단이 복원됩니다.</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {outputMembers.map(member => <label key={member.userId} className="flex min-h-[44px] items-center gap-2 border border-gray-200 px-3 py-2 text-sm">
            <input type="checkbox" disabled={isSaving} checked={selected.includes(member.userId)} onChange={event => setSelected(current => event.target.checked ? [...current, member.userId] : current.filter(id => id !== member.userId))} />{member.userName}
          </label>)}
        </div>
        {!outputMembers.length && <p className="bg-gray-50 p-5 text-center text-sm text-gray-500">출력할 셀원이 없습니다. 초기화로 명단을 복원할 수 있습니다.</p>}
      </section>
    </div>
  );
}
