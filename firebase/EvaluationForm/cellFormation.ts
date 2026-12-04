import {collection, doc, getDoc, getDocs} from "firebase/firestore";
import {db} from "../../client/firebaseConfig";
import {COMMUNITY_COLLCTION as C, EVALUATIONFORM_COLLCTION as E} from "../../interface/firebase";
import {IndividualEvaluationDataType} from "../../interface/EvaluationFormTypes";
import {buildFormationRows, FormationCell} from "../../utils/cellFormation";

export async function getCellFormationRoster() {
  const setting = await getDoc(doc(db, E.EVALUATIONFORM, E.SETTINGS));
  const seasonName = setting.data()?.seasonName;
  if (!setting.data()?.isActive || typeof seasonName !== "string" || !seasonName) {
    throw new Error("활성화된 셀평가 기간이 없습니다.");
  }
  const [groupSnapshot, memberSnapshot] = await Promise.all([
    getDocs(collection(db, C.COMMUNITY, C.AGE, C.COMMUNITIES)),
    getDocs(collection(db, E.EVALUATIONFORM, seasonName, E.MEMBERLIST)),
  ]);
  const groups = groupSnapshot.docs.filter(d => d.data().isActive !== false).sort((a, b) => Number(a.data().order ?? 0) - Number(b.data().order ?? 0));
  const cells = await Promise.all(groups.map(async group => {
    const snapshot = await getDocs(collection(db, C.COMMUNITY, C.AGE, C.COMMUNITIES, group.id, C.COMMUNITY_LIST));
    return snapshot.docs.filter(d => d.data().isActive !== false).map(d => {
      const data = d.data();
      if (!data.cellId || !data.cellName) throw new Error("연령별 셀 정보가 불완전합니다. 셀편성을 확인해 주세요.");
      return {groupId: group.id, groupName: String(group.data().name ?? group.id), cellId: String(data.cellId), cellName: String(data.cellName)} as FormationCell;
    }).sort((a, b) => a.cellName.localeCompare(b.cellName, "ko"));
  }));
  const members = memberSnapshot.docs.map(d => ({...d.data(), documentId: d.id} as IndividualEvaluationDataType));
  const latest = await getDoc(doc(db, E.EVALUATIONFORM, E.SETTINGS));
  if (!latest.data()?.isActive || latest.data()?.seasonName !== seasonName) throw new Error("평가 기간이 변경되었습니다. 다시 조회해 주세요.");
  return {seasonName, rows: buildFormationRows(cells.flat(), members)};
}
