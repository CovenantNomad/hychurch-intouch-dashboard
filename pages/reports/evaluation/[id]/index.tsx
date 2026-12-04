import React, {useEffect, useRef, useState} from "react";
import Head from "next/head";
import {useRouter} from "next/router";
import {ArrowLeftIcon} from "@heroicons/react/24/outline";
import {useQuery, useQueryClient} from "react-query";
import {useSetRecoilState} from "recoil";
import {useReactToPrint} from "react-to-print";
import toast from "react-hot-toast";
import dayjs from "dayjs";
import Layout from "../../../../components/Layout/Layout";
import PageLayout from "../../../../components/Layout/PageLayout";
import SectionContainer from "../../../../components/Atoms/Container/SectionContainer";
import BlockContainer from "../../../../components/Atoms/Container/BlockContainer";
import Skeleton from "../../../../components/Atoms/Skeleton/Skeleton";
import EmptyStateSimple from "../../../../components/Atoms/EmptyStates/EmptyStateSimple";
import CellEvaluationFormPrintTemplate from "../../../../components/Templates/Reports/CellEvaluationFormPrintTemplate";
import EvaluationFormMemberEditSection from "../../../../components/Organisms/Reports/EvaluationFormMemberEditSection";
import {getCellEvaluationFormByCellId, updateEvaluationClassifications} from "../../../../firebase/EvaluationForm/evaluationFromSubmission";
import {IndividualEvaluationDataType, TCellEvaluationFrom} from "../../../../interface/EvaluationFormTypes";
import {createEvaluationPrintContent} from "../../../../utils/evaluationPrint";
import {getClassificationChanges} from "../../../../utils/evaluationClassification";
import {stateSetting} from "../../../../stores/stateSetting";

const buttonClass = "rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50";
const unsavedMessage = "저장하지 않은 분류 변경이 있습니다. 변경사항 저장을 먼저 눌러주세요.";

const EvaluationPrintScreen = () => {
  const router = useRouter();
  const cellId = typeof router.query.id === "string" ? router.query.id : "";
  const queryClient = useQueryClient();
  const setSetting = useSetRecoilState(stateSetting);
  const printRef = useRef<HTMLDivElement | null>(null);
  const savingRef = useRef(false);
  const [isEdit, setIsEdit] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [members, setMembers] = useState<IndividualEvaluationDataType[]>([]);
  const [savedMembers, setSavedMembers] = useState<IndividualEvaluationDataType[]>([]);
  const [seasonName, setSeasonName] = useState("");
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [warning, setWarning] = useState("");
  const {isLoading, data} = useQuery(
    ["getCellEvaluationFormByCellId", cellId],
    () => getCellEvaluationFormByCellId(cellId),
    {enabled: router.isReady && Boolean(cellId), staleTime: 10 * 60 * 1000, cacheTime: 30 * 60 * 1000, refetchOnWindowFocus: false},
  );

  useEffect(() => {
    setIsEdit(false);
    setExcludedIds([]);
    setWarning("");
    setMembers([]);
    setSavedMembers([]);
  }, [cellId]);

  useEffect(() => {
    if (data && !isEdit && !isSaving) {
      setMembers(data.memberList);
      setSavedMembers(data.memberList);
      setSeasonName(data.seasonName);
    }
  }, [data, isEdit, isSaving]);

  const originals = new Map(savedMembers.map(member => [member.userId, member]));
  const dirty = members.some(member => {
    const original = originals.get(member.userId);
    return (member.isKeep === true) !== (original?.isKeep === true) || (member.isNew === true) !== (original?.isNew === true);
  });
  useEffect(() => {
    if (!dirty && !isSaving) return;
    const guard = (event: BeforeUnloadEvent) => {event.preventDefault(); event.returnValue = "";};
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty, isSaving]);

  const canLeave = () => {
    if (savingRef.current) return false;
    if (dirty) {
      setWarning(unsavedMessage);
      toast.error(unsavedMessage, {id: "evaluation-unsaved"});
      return false;
    }
    setWarning("");
    return true;
  };
  const goBack = () => {
    if (!canLeave()) return;
    setSetting(current => ({...current, reportSelectedCategoryId: 2}));
    void router.push("/reports");
  };
  const saveClassifications = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    setWarning("");
    try {
      const changes = getClassificationChanges(savedMembers, members);
      if (!changes.length) return;
      await updateEvaluationClassifications({cellId, seasonName, changes});
      const updated = new Map(changes.map(change => [change.userId, change.after]));
      queryClient.setQueryData<TCellEvaluationFrom | null | undefined>(["getCellEvaluationFormByCellId", cellId], current => current && current.seasonName === seasonName ? {
        ...current,
        memberList: current.memberList.map(member => ({...member, ...updated.get(member.userId)})),
      } : current);
      setSavedMembers(members.map(member => ({...member})));
      // Other detail screens must not retain stale classification flags.
      void queryClient.invalidateQueries(["getEvaluationFormByUserId"], {refetchActive: false, refetchInactive: false});
      toast.dismiss("evaluation-unsaved");
      toast.success("킵셀원·새가족 분류를 저장했습니다.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "분류를 저장하지 못했습니다. 다시 시도해 주세요.";
      setWarning(message);
      toast.error(message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const pastorPrint = useReactToPrint({
    content: () => createEvaluationPrintContent(printRef.current, "pastor"),
    onPrintError: () => toast.error("인쇄를 준비하지 못했습니다. 다시 시도해 주세요."),
  });
  const memberPrint = useReactToPrint({
    content: () => createEvaluationPrintContent(printRef.current, "member"),
    onPrintError: () => toast.error("인쇄를 준비하지 못했습니다. 다시 시도해 주세요."),
  });

  return <Layout>
    <Head><title>INTOUCH CHURCH</title><link rel="icon" href="/favicon.ico" /></Head>
    <PageLayout><SectionContainer><BlockContainer firstBlock>
      <div className="lg:hidden">모바일에서는 사용할 수 없습니다</div>
      {isLoading || !router.isReady ? <div className="space-y-4 py-6"><Skeleton className="h-20 w-full bg-gray-100" /><Skeleton className="h-64 w-full bg-gray-100" /></div> : data ? <div>
        <header className="hidden lg:block">
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-lg bg-gray-50 px-6 py-5">
            <div className="flex items-center gap-4">
              <button type="button" onClick={goBack} disabled={isSaving} aria-label="셀평가서 목록으로 돌아가기" className={`${buttonClass} flex h-10 w-10 items-center justify-center px-0`}><ArrowLeftIcon className="h-5 w-5" aria-hidden="true" /></button>
              <div><h1 className="text-lg font-semibold text-gray-900">{data.cellName}</h1><p className="mt-1 text-xs text-gray-500">{data.submissionStatus} - {data.submissionDate ? dayjs(data.submissionDate.toDate()).format("YYYY-MM-DD HH:mm") : "제출시간 없음"}</p></div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" disabled={isSaving} onClick={() => {if (canLeave()) setIsEdit(current => !current);}} className={buttonClass}>{isEdit ? "편집완료" : "편집하기"}</button>
              <button type="button" disabled={isEdit || isSaving} onClick={pastorPrint} className={buttonClass}>목사님용</button>
              <button type="button" disabled={isEdit || isSaving} onClick={memberPrint} className={buttonClass}>셀원용</button>
            </div>
          </div>
        </header>
        {isEdit ? <EvaluationFormMemberEditSection
          members={members} savedMembers={savedMembers} excludedIds={excludedIds} isSaving={isSaving} warning={warning}
          onToggle={(id, field, checked) => {
            if (savingRef.current) return;
            setMembers(current => current.map(member => member.userId === id ? {...member, [field]: checked} : member));
            setWarning("");
          }}
          onSave={saveClassifications}
          onExclude={ids => setExcludedIds(current => Array.from(new Set([...current, ...ids])))}
          onReset={() => setExcludedIds([])}
        /> : <CellEvaluationFormPrintTemplate ref={printRef} cellName={data.cellName} memberList={members.filter(member => !excludedIds.includes(member.userId))} summaryMembers={members} />}
      </div> : <EmptyStateSimple />}
    </BlockContainer></SectionContainer></PageLayout>
  </Layout>;
};

export default EvaluationPrintScreen;
