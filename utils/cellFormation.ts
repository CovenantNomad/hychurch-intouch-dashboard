import {IndividualEvaluationDataType} from "../interface/EvaluationFormTypes";

export type FormationCell = {groupId: string; groupName: string; cellId: string; cellName: string};
export type FormationRow = FormationCell & {keep: IndividualEvaluationDataType[]; newcomers: IndividualEvaluationDataType[]; targets: IndividualEvaluationDataType[]};
export type FormationProfile = {birthday?: string | null; gender?: string | null};
export type LotteryTicket = {id: string; name: string; cellName: string; meeting: string; groupId: string; groupName: string};

export function meetingLabel(value: unknown): string {
  const match = String(value ?? "").trim().match(/^([1-9]\d*)\s*(?:등급)?$/);
  return match ? `${Number(match[1])}등급` : "등급 미지정";
}

export function buildFormationRows(cells: FormationCell[], members: IndividualEvaluationDataType[]): FormationRow[] {
  const ids = new Set<string>();
  cells.forEach(cell => {
    if (ids.has(cell.cellId)) throw new Error("여러 연령 구분에 중복 등록된 셀이 있습니다. 연령별 셀편성을 확인해 주세요.");
    ids.add(cell.cellId);
  });
  const userIds = new Set<string>();
  members.forEach(member => {
    if (!member.userId || userIds.has(member.userId)) throw new Error("평가 명단에 누락되거나 중복된 회원 ID가 있습니다.");
    userIds.add(member.userId);
  });
  const allCells = [...cells];
  members.forEach(member => {
    if (!ids.has(member.previousCellId)) {
      ids.add(member.previousCellId);
      allCells.push({groupId: "__unassigned", groupName: "연령 미지정", cellId: member.previousCellId, cellName: member.previousCellName || "셀 미지정"});
    }
  });
  return allCells.map(cell => {
    const list = members.filter(member => member.previousCellId === cell.cellId).sort((a, b) => a.userName.localeCompare(b.userName, "ko"));
    return {...cell, keep: list.filter(m => m.isKeep === true), newcomers: list.filter(m => m.isNew === true), targets: list.filter(m => m.isKeep !== true && m.isNew !== true)};
  });
}

export function ticketName(name: string, profile?: FormationProfile): string {
  const year = profile?.birthday?.match(/^(\d{4})-\d{2}-\d{2}/)?.[1].slice(-2) ?? "생년 미상";
  const gender = profile?.gender === "MAN" ? "남" : profile?.gender === "WOMAN" ? "여" : "성별 미상";
  return `${year} ${name}(${gender})`;
}

export function buildLotteryPages(rows: FormationRow[], profiles: Record<string, FormationProfile>): LotteryTicket[][] {
  const groups = new Map<string, Map<string, LotteryTicket[]>>();
  rows.forEach(row => row.targets.forEach(member => {
    const meeting = meetingLabel(member.meeting);
    if (!groups.has(row.groupId)) groups.set(row.groupId, new Map());
    const ranks = groups.get(row.groupId)!;
    if (!ranks.has(meeting)) ranks.set(meeting, []);
    ranks.get(meeting)!.push({id: member.userId, name: ticketName(member.userName, profiles[member.userId]), cellName: row.cellName, meeting, groupId: row.groupId, groupName: row.groupName});
  }));
  const pages: LotteryTicket[][] = [];
  groups.forEach(ranks => Array.from(ranks.entries()).sort(([a], [b]) => (parseInt(a) || Infinity) - (parseInt(b) || Infinity)).forEach(([, tickets]) => {
    tickets.sort((a, b) => a.name.localeCompare(b.name, "ko"));
    for (let index = 0; index < tickets.length; index += 12) pages.push(tickets.slice(index, index + 12));
  }));
  return pages;
}
