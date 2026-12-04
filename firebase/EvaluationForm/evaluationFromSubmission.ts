import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import toast from "react-hot-toast";
import {db} from "../../client/firebaseConfig";
import {
  IndividualEvaluationDataType,
  TCellEvaluationFrom,
  TEvaluationSubmission,
} from "../../interface/EvaluationFormTypes";
import {EVALUATIONFORM_COLLCTION} from "../../interface/firebase";

export const getEvaluationSubmissionCheck = async (seasonName: string) => {
  try {
    const submissionRef = collection(
      db,
      EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
      seasonName,
      EVALUATIONFORM_COLLCTION.SUBMISSION
    );

    let tempList: TEvaluationSubmission[] = [];

    const querySnapshot = await getDocs(submissionRef);
    querySnapshot.forEach((doc) => {
      const data = {
        cellId: doc.data().cellId,
        cellName: doc.data().cellName,
        submissionStatus: doc.data().submissionStatus,
        submissionDate: doc.data().submissionDate,
      };
      tempList.push(data);
    });

    return tempList;
  } catch (error: any) {
    console.log("@getEvaluationSubmissionByComm Error: ", error);
    toast.error(`에러가 발생하였습니다\n${error.message.split(":")[0]}`);
    return null;
  }
};

export const getCellEvaluationFormByCellId = async (cellId: string) => {
  try {
    const settingRef = doc(
      db,
      EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
      EVALUATIONFORM_COLLCTION.SETTINGS
    );
    const settingDoc = await getDoc(settingRef);

    if (settingDoc.exists()) {
      if (settingDoc.data().isActive) {
        const seasonName = settingDoc.data().seasonName;

        // 제출정보 가져오기
        const submissionRef = doc(
          db,
          EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
          seasonName,
          EVALUATIONFORM_COLLCTION.SUBMISSION,
          cellId
        );

        const submissionDoc = (
          await getDoc(submissionRef)
        ).data() as TEvaluationSubmission;

        // 작성내용 가져오기

        const membersCollecionRef = collection(
          db,
          EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
          seasonName,
          EVALUATIONFORM_COLLCTION.MEMBERLIST
        );

        const memberQuery = query(
          membersCollecionRef,
          where("previousCellId", "==", cellId)
        );
        const querySnapshot = await getDocs(memberQuery);

        let tempList: IndividualEvaluationDataType[] = [];
        querySnapshot.forEach((doc) => {
          // doc.data() is never undefined for query doc snapshots
          tempList.push({...doc.data(), documentId: doc.id} as IndividualEvaluationDataType);
        });

        // return 값 작성하기
        const resultData: TCellEvaluationFrom = {
          ...submissionDoc,
          seasonName,
          memberList: tempList,
        };

        return resultData;
      } else {
        return null;
      }
    }
  } catch (error: any) {
    console.log("@getCellMeeting Error: ", error);
    return null;
  }
};

export const getEvaluationFormByUserId = async (userId: string) => {
  try {
    const settingRef = doc(
      db,
      EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
      EVALUATIONFORM_COLLCTION.SETTINGS
    );
    const settingDoc = await getDoc(settingRef);

    if (settingDoc.exists()) {
      if (settingDoc.data().isActive) {
        const seasonName = settingDoc.data().seasonName;

        const memberDocRef = doc(
          db,
          EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
          seasonName,
          EVALUATIONFORM_COLLCTION.MEMBERLIST,
          userId
        );

        const memberDoc = await getDoc(memberDocRef);

        if (memberDoc.exists()) {
          console.log(memberDoc.exists());
          return memberDoc.data() as IndividualEvaluationDataType;
        } else {
          return null;
        }
      } else {
        return null;
      }
    }
  } catch (error: any) {
    console.log("@getCellMeeting Error: ", error);
    return null;
  }
};

// Read all documents before writing; reject stale seasons, moved members, or concurrent edits.
export async function updateEvaluationClassifications({
  cellId,
  seasonName,
  changes,
}: {
  cellId: string;
  seasonName: string;
  changes: import("../../utils/evaluationClassification").ClassificationChange[];
}): Promise<void> {
  if (!changes.length) return;
  if (!cellId || !seasonName || changes.length > 500 ||
      new Set(changes.map(change => change.documentId)).size !== changes.length) {
    throw new Error("저장할 명단을 확인해 주세요.");
  }
  const settingRef = doc(db, EVALUATIONFORM_COLLCTION.EVALUATIONFORM, EVALUATIONFORM_COLLCTION.SETTINGS);
  const refs = changes.map(change => doc(db, EVALUATIONFORM_COLLCTION.EVALUATIONFORM,
    seasonName, EVALUATIONFORM_COLLCTION.MEMBERLIST, change.documentId));
  await runTransaction(db, async transaction => {
    const setting = await transaction.get(settingRef);
    if (!setting.exists() || !setting.data().isActive || setting.data().seasonName !== seasonName) {
      throw new Error("평가 기간이 변경되었거나 종료되었습니다. 페이지를 새로고침해 주세요.");
    }
    const snapshots = await Promise.all(refs.map(ref => transaction.get(ref)));
    snapshots.forEach((snapshot, index) => {
      const change = changes[index];
      const current = snapshot.data();
      if (!snapshot.exists() || current?.previousCellId !== cellId || current?.userId !== change.userId) {
        throw new Error("셀원 정보가 변경되었습니다. 페이지를 새로고침해 주세요.");
      }
      if ((current.isKeep === true) !== change.before.isKeep || (current.isNew === true) !== change.before.isNew) {
        throw new Error("다른 사용자가 분류를 변경했습니다. 페이지를 새로고침한 뒤 다시 수정해 주세요.");
      }
    });
    changes.forEach((change, index) => {
      const update: {isKeep?: boolean; isNew?: boolean} = {};
      if (change.before.isKeep !== change.after.isKeep) update.isKeep = change.after.isKeep;
      if (change.before.isNew !== change.after.isNew) update.isNew = change.after.isNew;
      transaction.update(refs[index], update);
    });
  });
}
