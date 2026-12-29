// Port of live-repo src/lib/excel/uitls.ts getExcelColumnName, used by the procurement report
// exporters: 1 → A, 26 → Z, 27 → AA.
export function getExcelColumnName(index: number) {
  let column = '';
  let current = index;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    current = Math.floor((current - 1) / 26);
  }
  return column;
}
