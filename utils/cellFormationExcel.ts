import {FormationRow} from "./cellFormation";

export async function downloadFormationExcel(rows: FormationRow[]) {
  const XLSX = await import("xlsx-js-style");
  const sheet = XLSX.utils.aoa_to_sheet([
    ["연령별 구분", "셀이름", "킵셀원", "새가족", "비고"],
    ...rows.map(row => [row.groupName, row.cellName, row.keep.map(m => m.userName).join(", "), row.newcomers.map(m => m.userName).join(", "), ""]),
  ]);
  sheet["!cols"] = [14, 20, 42, 42, 35].map(wch => ({wch}));
  sheet["!rows"] = [{hpt: 28}, ...rows.map(row => ({hpt: Math.max(32, Math.ceil(Math.max(row.keep.length, row.newcomers.length) / 5) * 18)}))];
  sheet["!autofilter"] = {ref: sheet["!ref"]!};
  Object.keys(sheet).filter(key => !key.startsWith("!")).forEach(key => {
    const header = XLSX.utils.decode_cell(key).r === 0;
    sheet[key].s = {
      font: {name: "맑은 고딕", sz: 11, bold: header},
      alignment: {vertical: "center", wrapText: true},
      ...(header ? {fill: {fgColor: {rgb: "F3F4F6"}}} : {}),
      border: Object.fromEntries(["top", "bottom", "left", "right"].map(side => [side, {style: "thin", color: {rgb: "D1D5DB"}}])),
    };
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "킵셀원·새가족");
  XLSX.writeFile(workbook, "셀편성_킵셀원_새가족.xlsx");
}
