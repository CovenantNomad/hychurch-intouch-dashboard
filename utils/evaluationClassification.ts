import {IndividualEvaluationDataType} from "../interface/EvaluationFormTypes";

export type ClassificationChange = {
  documentId: string;
  userId: string;
  before: {isKeep: boolean; isNew: boolean};
  after: {isKeep: boolean; isNew: boolean};
};

export function getClassificationChanges(
  saved: IndividualEvaluationDataType[],
  draft: IndividualEvaluationDataType[],
): ClassificationChange[] {
  const originals = new Map(saved.map(member => [member.userId, member]));
  return draft.flatMap(member => {
    const original = originals.get(member.userId);
    if (!original) return [];
    const before = {isKeep: original.isKeep === true, isNew: original.isNew === true};
    const after = {isKeep: member.isKeep === true, isNew: member.isNew === true};
    if (before.isKeep === after.isKeep && before.isNew === after.isNew) return [];
    if (!original.documentId) throw new Error("문서 정보를 확인할 수 없습니다. 페이지를 새로고침해 주세요.");
    return [{documentId: original.documentId, userId: member.userId, before, after}];
  });
}
