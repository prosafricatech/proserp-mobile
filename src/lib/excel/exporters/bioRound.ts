// Port of downloadRecordExcel in live-repo bioProduction/rounds/roundExport.ts: one daily record
// as a workbook (its number, the facts above the lines, then the lines). Web builds it in the
// browser and downloads it; mobile builds the same workbook on the device and returns the bytes
// for the share sheet. Load it lazily: `await import('…/exporters/bioRound')`.

import type { RoundRecord } from '../../../api/modules/bioProduction/types';
import {
  recordFacts,
  recordFileName,
  recordTable,
  type InputTypeLabels,
  type ReadingLabels,
  type RoundsText,
} from '../../../screens/bioProduction/rounds/roundTable';
import { createWorkbook } from '../workBook';

// Excel refuses these characters in a sheet name and allows 31 characters at most; web replaces
// the record number's first "/" only, which is enough for the numbers the server makes.
const sheetName = (name: string) => name.replace(/[\\/*?:[\]]/g, '-').slice(0, 31);

export async function exportBioRoundExcel({
  record,
  text,
  inputTypes,
  readings,
}: {
  record: RoundRecord;
  text: RoundsText;
  inputTypes: InputTypeLabels;
  readings: ReadingLabels;
}): Promise<ArrayBuffer> {
  const workbook = createWorkbook();
  const sheet = workbook.addWorksheet(sheetName(recordFileName(record)));
  const { head, rows, numeric } = recordTable(record, text, readings);

  sheet.addRow([record.recordNo]).font = { bold: true, size: 14 };
  recordFacts(record, text, inputTypes).forEach(([label, value]) => {
    const row = sheet.addRow([label, value]);
    row.getCell(1).font = { bold: true };
  });
  sheet.addRow([]);

  const headRow = sheet.addRow(head);
  headRow.font = { bold: true };
  headRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
  });
  rows.forEach((cells) => sheet.addRow(cells));

  numeric.forEach((isNumeric, index) => {
    if (isNumeric) sheet.getColumn(index + 1).alignment = { horizontal: 'right' };
  });
  sheet.columns.forEach((column, index) => {
    const longest = Math.max(
      head[index]?.length ?? 0,
      ...rows.map((cells) => cells[index]?.length ?? 0),
      12
    );
    column.width = Math.min(longest + 2, 40);
  });

  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
}
