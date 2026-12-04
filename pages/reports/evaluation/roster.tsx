import Head from "next/head";
import {useRouter} from "next/router";
import {useMemo, useRef, useState} from "react";
import {useQuery} from "react-query";
import {useSetRecoilState} from "recoil";
import {useReactToPrint} from "react-to-print";
import {ArrowLeftIcon} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";
import Layout from "../../../components/Layout/Layout";
import PageLayout from "../../../components/Layout/PageLayout";
import SectionContainer from "../../../components/Atoms/Container/SectionContainer";
import BlockContainer from "../../../components/Atoms/Container/BlockContainer";
import {getCellFormationRoster} from "../../../firebase/EvaluationForm/cellFormation";
import {buildLotteryPages, FormationProfile, LotteryTicket, meetingLabel} from "../../../utils/cellFormation";
import {downloadFormationExcel} from "../../../utils/cellFormationExcel";
import graphlqlRequestClient from "../../../client/graphqlRequestClient";
import {FindUserDocument, FindUserQuery} from "../../../graphql/generated";
import {stateSetting} from "../../../stores/stateSetting";

const buttonClass = "rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 shadow-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

function Ticket({ticket}: {ticket: LotteryTicket}) {
  return <article className="formation-ticket">
    <div className="formation-ticket-top"><span>하나님의 귀한 영혼</span><strong>{ticket.meeting}</strong></div>
    <p className="formation-ticket-name">{ticket.name}</p>
    <p className="formation-ticket-cell">기존 셀 · {ticket.cellName}</p>
  </article>;
}

export default function CellFormationRoster() {
  const router = useRouter();
  const setSetting = useSetRecoilState(stateSetting);
  const [view, setView] = useState<"roster" | "excel" | "lottery">("roster");
  const [groupId, setGroupId] = useState("");
  const [meeting, setMeeting] = useState("");
  const [downloading, setDownloading] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const roster = useQuery(["cellFormationRoster"], getCellFormationRoster, {retry: false, refetchOnWindowFocus: false, staleTime: 0});
  const targets = useMemo(() => roster.data?.rows.flatMap(row => row.targets) ?? [], [roster.data]);
  const profileIds = useMemo(() => targets.map(m => m.userId).sort(), [targets]);
  const profiles = useQuery(["cellFormationProfiles", profileIds], async () => {
    const result: Record<string, FormationProfile> = {};
    let next = 0;
    // Limit concurrent requests; a failed lookup prevents incomplete printing.
    await Promise.all(Array.from({length: Math.min(6, profileIds.length)}, async () => {
      while (next < profileIds.length) {
        const id = profileIds[next++];
        const response = await graphlqlRequestClient.request<FindUserQuery>(FindUserDocument, {id});
        if (!response.user) throw new Error("회원 정보를 찾을 수 없습니다.");
        result[id] = {birthday: response.user.birthday, gender: response.user.gender};
      }
    }));
    return result;
  }, {enabled: view === "lottery" && !!roster.data, retry: false, staleTime: 0, refetchOnWindowFocus: false});
  const pages = useMemo(() => buildLotteryPages(roster.data?.rows ?? [], profiles.data ?? {}), [roster.data, profiles.data]);
  const groups = Array.from(new Map((roster.data?.rows ?? []).map(row => [row.groupId, row.groupName])).entries());
  const selectedGroup = groups.some(([id]) => id === groupId) ? groupId : groups[0]?.[0];
  const groupPages = pages.filter(page => page[0].groupId === selectedGroup);
  const meetings = Array.from(new Set(groupPages.map(page => page[0].meeting)));
  const selectedMeeting = meetings.includes(meeting) ? meeting : meetings[0];
  const selectedTickets = groupPages.filter(page => page[0].meeting === selectedMeeting).flat();
  const printReady = !!roster.data && !roster.isError && !roster.isFetching && profiles.isSuccess && !profiles.isFetching && pages.length > 0;
  const print = useReactToPrint({
    content: () => printRef.current,
    documentTitle: "셀편성_제비뽑기",
    pageStyle: "@page {size: A4 portrait; margin: 0;} html, body {margin: 0!important; padding: 0!important;} .formation-print-page {break-after: page;} .formation-print-page:last-child {break-after: auto;}",
    onPrintError: () => toast.error("인쇄를 준비하지 못했습니다. 다시 시도해 주세요."),
  });
  const back = () => {
    if (view !== "roster") {setView("roster"); return;}
    setSetting(current => ({...current, reportSelectedCategoryId: 2}));
    void router.push("/reports");
  };
  const excel = async () => {
    if (!roster.data || roster.isError || roster.isFetching || downloading) return;
    setDownloading(true);
    try {await downloadFormationExcel(roster.data.rows);}
    catch {toast.error("엑셀 파일을 만들지 못했습니다. 다시 시도해 주세요.");}
    finally {setDownloading(false);}
  };
  const rows = roster.data?.rows ?? [];
  const needsReview = rows.some(row => row.groupId === "__unassigned") || targets.some(m => meetingLabel(m.meeting) === "등급 미지정");

  return <Layout><Head><title>셀편성 관련 명단 | INTOUCH CHURCH</title></Head><PageLayout><SectionContainer><BlockContainer firstBlock>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4"><button type="button" onClick={back} aria-label="뒤로가기" className={buttonClass}><ArrowLeftIcon className="h-5 w-5" /></button><h1 className="text-xl font-semibold">{view === "lottery" ? "셀편성 준비하기" : view === "excel" ? "킵셀원/새가족 출력" : "셀편성 관련 명단"}</h1></div>
      <div className="flex gap-2">
        {view === "roster" ? <><button type="button" className={buttonClass} disabled={!roster.data || roster.isError || roster.isFetching} onClick={() => setView("excel")}>킵셀원/새가족 출력</button><button type="button" className={buttonClass} disabled={!roster.data || roster.isError || roster.isFetching} onClick={() => setView("lottery")}>셀편성 준비하기</button></> : view === "excel" ? <button type="button" className={buttonClass} onClick={excel} disabled={!roster.data || roster.isError || roster.isFetching || downloading}>{downloading ? "파일 준비 중…" : "엑셀 다운로드"}</button> : <button type="button" className={buttonClass} disabled={!printReady} onClick={print}>전체 PDF 출력</button>}
      </div>
    </header>
    {roster.isLoading ? <p role="status">명단을 불러오는 중입니다…</p> : roster.isError ? <div role="alert" className="text-red-600"><p>{roster.error instanceof Error ? roster.error.message : "명단을 불러오지 못했습니다."}</p><button type="button" onClick={() => void roster.refetch()} className={`${buttonClass} mt-3`}>다시 시도</button></div> : <>
      {needsReview && <p role="status" className="mb-4 text-sm text-amber-700">연령 또는 셀모임 등급이 없는 인원은 ‘미지정’으로 별도 표시합니다. 출력 전 확인해 주세요.</p>}
      {view !== "lottery" ? <>
        <p className="mb-3 text-sm text-gray-500">{view === "excel" ? "엑셀 다운로드 미리보기 · 비고란은 빈칸으로 출력됩니다." : `연령별 구분 순 · ${rows.length}개 셀`}</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px] border-collapse text-sm"><colgroup>{[12, 16, 23, 21, 28].map(width => <col key={width} style={{width: `${width}%`}} />)}</colgroup><thead><tr>{["연령별 구분", "셀이름", "킵셀원", "새가족", view === "excel" ? "비고" : "셀편성대상"].map(label => <th key={label} className="border bg-gray-50 p-4 text-left">{label}</th>)}</tr></thead><tbody>
          {rows.map((row, index) => <tr key={row.cellId}>
            {(index === 0 || rows[index - 1].groupId !== row.groupId) && <td rowSpan={rows.filter(r => r.groupId === row.groupId).length} className="border bg-gray-50 p-4 align-top font-medium">{row.groupName}</td>}
            <td className="border p-4 align-top">{row.cellName}</td><td className="border p-4 align-top">{row.keep.map(m => m.userName).join(", ") || "—"}</td><td className="border p-4 align-top">{row.newcomers.map(m => m.userName).join(", ") || "—"}</td><td className="border p-4 align-top">{view === "excel" ? "" : row.targets.map(m => m.userName).join(", ") || "—"}</td>
          </tr>)}
        </tbody></table></div>
        {!rows.length && <p className="py-8 text-center text-gray-500">등록된 명단이 없습니다.</p>}
        {view === "roster" && <p className="mt-4 text-right text-sm text-gray-600">킵셀원 {rows.reduce((n, r) => n + r.keep.length, 0)}명 · 새가족 {rows.reduce((n, r) => n + r.newcomers.length, 0)}명 · 셀편성대상 {targets.length}명</p>}
      </> : <>
        <p className="mb-4 text-sm text-gray-500">연령별 구분 → 셀모임 등급별 제비뽑기 용지</p>
        {profiles.isLoading || profiles.isFetching ? <p role="status">생년·성별 정보를 불러오는 중입니다…</p> : profiles.isError ? <div role="alert" className="text-red-600">회원 정보를 불러오지 못해 출력을 중단했습니다. <button type="button" className={buttonClass} onClick={() => void profiles.refetch()}>다시 시도</button></div> : <div className="flex flex-col gap-8 md:flex-row">
          <aside className="w-full shrink-0 md:w-44"><h2 className="mb-3 font-semibold">연령별 구분</h2>{groups.map(([id, name]) => <button type="button" key={id} aria-pressed={id === selectedGroup} className={`${buttonClass} mb-2 w-full text-left ${id === selectedGroup ? "font-bold ring-1 ring-gray-500" : ""}`} onClick={() => {setGroupId(id); setMeeting("");}}>{name} · {pages.filter(p => p[0].groupId === id).flat().length}명</button>)}</aside>
          <section className="min-w-0 flex-1"><h2 className="mb-4 font-semibold">{groups.find(([id]) => id === selectedGroup)?.[1]} · 셀모임 등급</h2><div className="mb-5 flex flex-wrap gap-2">{meetings.map(rank => <button type="button" key={rank} aria-pressed={selectedMeeting === rank} className={`${buttonClass} ${selectedMeeting === rank ? "font-bold ring-1 ring-gray-500" : ""}`} onClick={() => setMeeting(rank)}>{rank} · {groupPages.filter(p => p[0].meeting === rank).flat().length}명</button>)}</div>
            <div className="flex flex-wrap gap-x-[10mm] gap-y-3">{selectedTickets.map(ticket => <Ticket key={ticket.id} ticket={ticket} />)}</div>
            {!selectedTickets.length && <p className="py-8 text-gray-500">셀편성대상 인원이 없습니다.</p>}
            <p className="mt-5 text-sm text-gray-500">가로 7cm × 세로 4cm · A4 세로, 최대 12매 · 점선을 따라 재단해 주세요.</p><p className="mt-2 text-sm text-gray-500">전체 PDF 출력 → 프린터에서 ‘PDF로 저장’ 선택 · 실제 크기(100%) · 머리글/바닥글 해제</p>
          </section>
        </div>}
      </>}
    </>}
    <div style={{display: "none"}}><div ref={printRef}>{pages.map((page, index) => <section key={`${page[0].id}-${index}`} className="formation-print-page"><h2 style={{fontSize: "11pt", margin: "0 0 3mm"}}>셀편성 제비뽑기 | {page[0].groupName} · {page[0].meeting}</h2><p style={{fontSize: "9pt", margin: "0 0 6mm", color: "#6b7280"}}>각 용지 70 × 40mm · 실제 크기(100%)</p><div style={{display: "grid", gridTemplateColumns: "70mm 70mm", columnGap: "10mm"}}>{page.map(ticket => <Ticket key={ticket.id} ticket={ticket} />)}</div></section>)}</div></div>
    <style>{`
      .formation-ticket {box-sizing:border-box;width:70mm;height:40mm;border:0.2mm dashed #9ca3af;padding:4mm 5mm;display:flex;flex-direction:column;justify-content:space-between;break-inside:avoid;color:#111827;background:white;}
      .formation-ticket-top {display:flex;justify-content:space-between;gap:2mm;font-size:8pt;white-space:nowrap;}
      .formation-ticket-name {margin:0;text-align:center;font-size:17pt;font-weight:500;line-height:1.25;overflow-wrap:anywhere;}
      .formation-ticket-cell {margin:0;text-align:center;font-size:8pt;color:#6b7280;}
      .formation-print-page {box-sizing:border-box;width:210mm;height:297mm;padding:12mm 30mm 10mm;background:white;color:#111827;}
    `}</style>
  </BlockContainer></SectionContainer></PageLayout></Layout>;
}
