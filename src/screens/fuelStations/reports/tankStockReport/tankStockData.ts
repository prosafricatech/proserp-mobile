// Port of summarizeTankStock and totalsOf in live-repo fuelStation/reports/tankStockReport/
// TankStockReportPDF.jsx (the Excel exporter repeats the summary): per product (by id) and tank
// (by name), the first day's opening, the movements added up and the last day's closing; and a
// product's TOTAL row. The on-screen tables, the PDF and the Excel file all read these.

import type {
  TankStockProduct,
  TankStockReport,
  TankStockTank,
} from '../../../../api/modules/fuelStations/types';

export type TankStockDay = TankStockReport['report_data'][number];

/** Web summarizeTankStock: opening of the first day, summed movements, closing of the last day. */
export function summarizeTankStock(reportData: TankStockDay[]): TankStockProduct[] {
  const products = new Map<
    number,
    { id: number; name: string; unit?: string | null; tanks: Map<string, TankStockTank> }
  >();

  reportData.forEach((day) => {
    day.readings.forEach((product) => {
      if (!products.has(product.id)) {
        products.set(product.id, {
          id: product.id,
          name: product.name,
          unit: product.unit,
          tanks: new Map(),
        });
      }
      const productData = products.get(product.id)!;

      product.tanks.forEach((tank) => {
        if (!productData.tanks.has(tank.tank)) {
          productData.tanks.set(tank.tank, {
            tank: tank.tank,
            opening: tank.opening,
            stock_in: 0,
            stock_out: 0,
            closing: tank.closing,
          });
        }
        const tankData = productData.tanks.get(tank.tank)!;
        tankData.stock_in = (tankData.stock_in ?? 0) + (tank.stock_in || 0);
        tankData.stock_out = (tankData.stock_out ?? 0) + (tank.stock_out || 0);
        tankData.closing = tank.closing;
      });
    });
  });

  return Array.from(products.values()).map((product) => ({
    ...product,
    tanks: Array.from(product.tanks.values()),
  }));
}

export type TankStockTotals = {
  opening: number;
  stock_in: number;
  stock_out: number;
  closing: number;
};

/** Web totalsOf: a product's TOTAL row. */
export const tankStockTotals = (tanks: TankStockTank[]): TankStockTotals =>
  tanks.reduce<TankStockTotals>(
    (acc, tank) => ({
      opening: acc.opening + (tank.opening || 0),
      stock_in: acc.stock_in + (tank.stock_in || 0),
      stock_out: acc.stock_out + (tank.stock_out || 0),
      closing: acc.closing + (tank.closing || 0),
    }),
    { opening: 0, stock_in: 0, stock_out: 0, closing: 0 }
  );

/** The product as the PDF and the tables name it: `Diesel (Ltrs)`. */
export const productLabel = (product: TankStockProduct) =>
  `${product.name}${product.unit ? ` (${product.unit})` : ''}`;
