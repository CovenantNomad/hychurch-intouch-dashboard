const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
// Use the installed TypeScript compiler and Node runner; no test dependency install required.
function load(relative, customRequire = require) {
  const source = fs.readFileSync(path.join(__dirname, '../..', relative), 'utf8');
  const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const mod = {exports: {}};
  new Function('require', 'module', 'exports', js)(customRequire, mod, mod.exports);
  return mod.exports;
}
const {buildFormationRows, buildLotteryPages, meetingLabel, ticketName} = load('utils/cellFormation.ts');
const cells = [{groupId: 'age1', groupName: '1청', cellId: 'c1', cellName: '은혜셀'}, {groupId: 'age2', groupName: '2청', cellId: 'c2', cellName: '소망셀'}];
const member = (id, extra = {}) => ({userId: id, userName: id, previousCellId: 'c1', previousCellName: '은혜셀', meeting: '1등급', isKeep: false, isNew: false, ...extra});

test('킵셀원/새가족은 대상에서 제외하며 양쪽 분류도 각각 표시한다', () => {
  const members = [member('대상'), member('킵', {isKeep: true}), member('새', {isNew: true}), member('둘다', {isKeep: true, isNew: true})];
  const before = JSON.stringify(members);
  const rows = buildFormationRows(cells, members);
  assert.deepEqual(rows[0].targets.map(m => m.userId), ['대상']);
  assert.equal(rows[0].keep.length, 2);
  assert.equal(rows[0].newcomers.length, 2);
  assert.equal(rows[1].targets.length, 0);
  assert.equal(JSON.stringify(members), before);
});
test('중복 셀/회원을 거부하고 연결되지 않은 셀도 명단에서 유실하지 않는다', () => {
  assert.throws(() => buildFormationRows([...cells, cells[0]], []), /중복/);
  assert.throws(() => buildFormationRows(cells, [member('중복'), member('중복')]), /중복/);
  const rows = buildFormationRows(cells, [member('누락', {previousCellId: 'missing'})]);
  assert.equal(rows[2].groupName, '연령 미지정');
  assert.equal(rows[2].targets[0].userId, '누락');
});
test('MEMBERLIST.meeting만 사용하며 연령/등급별 페이지와 12매 제한을 지킨다', () => {
  const members = Array.from({length: 13}, (_, i) => member(`이름${i}`, {grade: 'A'}));
  members.push(member('2등급', {meeting: '2등급', grade: 'A'}), member('다른연령', {previousCellId: 'c2'}), member('미지정', {meeting: ''}));
  const pages = buildLotteryPages(buildFormationRows(cells, members), {});
  assert.deepEqual(pages.map(p => p.length), [12, 1, 1, 1, 1]);
  assert.equal(pages.flat().length, 16);
  assert.equal(new Set(pages.flat().map(p => p.id)).size, 16);
  pages.forEach(page => {
    assert.equal(new Set(page.map(p => p.groupId)).size, 1);
    assert.equal(new Set(page.map(p => p.meeting)).size, 1);
  });
  assert.equal(meetingLabel(' 2 등급 '), '2등급');
  assert.equal(meetingLabel('A'), '등급 미지정');
});
test('이름은 생년 두자리와 실제 성별을 표시하고 누락값은 추정하지 않는다', () => {
  assert.equal(ticketName('강수빈', {birthday: '1996-05-01', gender: 'WOMAN'}), '96 강수빈(여)');
  assert.equal(ticketName('홍길동', {birthday: '2003-01-01', gender: 'MAN'}), '03 홍길동(남)');
  assert.equal(ticketName('미상'), '생년 미상 미상(성별 미상)');
  assert.deepEqual(buildLotteryPages([], {}), []);
});
test('실제 XLSX로 왕복 변환해 대상 열 제거, 빈 비고, 수식 아닌 문자열을 확인한다', async () => {
  const XLSX = require('xlsx-js-style');
  let workbook;
  const {downloadFormationExcel} = load('utils/cellFormationExcel.ts', () => ({...XLSX, writeFile: book => {workbook = book;}}));
  await downloadFormationExcel(buildFormationRows(cells, [member('=1+1', {isKeep: true}), member('새가족', {isNew: true}), member('제외대상')]));
  const bytes = XLSX.write(workbook, {type: 'buffer', bookType: 'xlsx'});
  const read = XLSX.read(bytes, {type: 'buffer'});
  const sheet = read.Sheets[read.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, {header: 1});
  assert.deepEqual(rows[0], ['연령별 구분', '셀이름', '킵셀원', '새가족', '비고']);
  assert.deepEqual(rows[1], ['1청', '은혜셀', '=1+1', '새가족', '']);
  assert.equal(sheet.C2.t, 's');
  assert.equal(sheet.C2.f, undefined);
  assert.ok(!JSON.stringify(rows).includes('제외대상'));
});
