// Port of the table of live-repo assets/reports/AssetSchedule.tsx: a bold, shaded row per category
// ("name (assets count)"), its assets under it, indented, when the run asked for details (code and
// name, the identification beneath), and the TOTAL row, in web's ten columns. Like web, the rows
// are not striped: only the category rows are shaded (web `action.hover`). The figures scroll
// sideways.

import React from 'react';
import type {
  AssetSchedule,
  AssetScheduleFigures,
} from '../../../api/modules/assets/reports/services';
import type { AssetAmount } from '../../../api/modules/assets/types';
import ReportGrid, {
  type GridCell,
  type GridColumn,
  type GridRow,
  type GridTotalCell,
} from '../../../components/reports/ReportGrid';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { twoDecimals } from '../../dashboard/format';

const labels = dictionary.assets.reports.schedule.labels;

// Web's figure columns, in order.
const FIGURES: { key: keyof AssetScheduleFigures; label: string }[] = [
  { key: 'cost_bf', label: labels.costBf },
  { key: 'additions', label: labels.additions },
  { key: 'disposals_cost', label: labels.disposalsCost },
  { key: 'cost_cf', label: labels.costCf },
  { key: 'dep_bf', label: labels.depBf },
  { key: 'dep_charge', label: labels.depCharge },
  { key: 'dep_released', label: labels.depReleased },
  { key: 'dep_cf', label: labels.depCf },
  { key: 'nbv_cf', label: labels.nbvCf },
];

const COLUMNS: GridColumn[] = [
  { label: labels.category, width: 220 },
  ...FIGURES.map((figure) => ({ label: figure.label, width: 130, align: 'right' as const })),
];

// Web fmt: two decimals with en-US grouping; a missing figure shows 0.00.
const fmt = (amount: AssetAmount | null | undefined) => twoDecimals(Number(amount ?? 0));

const figureCells = (line: AssetScheduleFigures, bold: boolean): GridCell[] =>
  FIGURES.map((figure) => ({ text: fmt(line[figure.key]), bold }));

function scheduleRows(schedule: AssetSchedule, shade: string, plain: string): GridRow[] {
  return (schedule.categories ?? []).flatMap((category, categoryIndex) => [
    {
      key: `category-${categoryIndex}`,
      background: shade,
      cells: [
        { text: `${category.category_name} (${category.assets_count ?? ''})`, bold: true },
        ...figureCells(category, true),
      ],
    },
    ...(category.assets ?? []).map((asset, assetIndex) => ({
      key: `asset-${categoryIndex}-${assetIndex}`,
      background: plain,
      cells: [
        {
          text: `${asset.code} ${asset.asset_name ?? ''}`.trim(),
          caption: asset.identification || undefined,
          indent: 1,
        },
        ...figureCells(asset, false),
      ],
    })),
  ]);
}

export default function AssetScheduleTable({ schedule }: { schedule: AssetSchedule }) {
  const { palette } = useAppTheme();

  const total: GridTotalCell[] = [
    { content: labels.total },
    ...FIGURES.map((figure) => ({ content: fmt(schedule.totals?.[figure.key]) })),
  ];

  return (
    <ReportGrid
      columns={COLUMNS}
      rows={scheduleRows(schedule, palette.background, palette.paper)}
      total={total}
      // Web's table has a plain header.
      headerColor={palette.background}
      headerTextColor={palette.textPrimary}
    />
  );
}
