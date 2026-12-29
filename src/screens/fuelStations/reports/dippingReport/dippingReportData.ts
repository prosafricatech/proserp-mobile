// Port of the data steps live-repo DippingReportPDF.jsx and exporters/dippingReport.tsx repeat:
// each tank's deviation added up from dipping to dipping, a product's TOTAL row and the Summary
// (per product and tank: the first opening, the movements and deviations added up, the last
// figures). The on-screen tables, the PDF and the Excel file all read these.

import type {
  DippingReportEntry,
  DippingReportTank,
} from '../../../../api/modules/fuelStations/types';

export type DippingTankLine = DippingReportTank & { accumulated_deviation: number };

export type DippingReading = { id: number; name: string; tanks: DippingTankLine[] };

export type DippingBlock = Omit<DippingReportEntry, 'readings'> & { readings: DippingReading[] };

/**
 * Web processedReports: each tank's deviation added up, by tank name, from the first dipping of
 * the report to this one (the Cumulative Deviation column).
 */
export function withAccumulatedDeviation(reportData: DippingReportEntry[]): DippingBlock[] {
  const cumulative: Record<string, number> = {};

  return reportData.map((report) => ({
    ...report,
    readings: report.readings.map((reading) => ({
      ...reading,
      tanks: reading.tanks.map((tank) => {
        // Number() keeps web's arithmetic: a missing deviation makes the running total NaN.
        cumulative[tank.tank] = (cumulative[tank.tank] || 0) + Number(tank.deviation);
        return { ...tank, accumulated_deviation: cumulative[tank.tank] };
      }),
    })),
  }));
}

/**
 * Web's Tank Difference on a tank row of the PDF: opening + stock in − closing, 0 when a figure is
 * missing.
 */
// WEB-QUIRK: the PDF works a tank's difference out here, while its TOTAL row adds up the server's
// `tank_difference` (and the Excel rows print the server's figure).
export const tankDifferenceOf = (tank: DippingReportTank) =>
  Number(tank.opening) + Number(tank.stock_in) - Number(tank.reading) || 0;

type TotalsSource = {
  opening?: number | null;
  stock_in?: number | null;
  stock_out?: number | null;
  reading?: number | null;
  tank_difference?: number | null;
  deviation?: number | null;
  calculated_stock?: number | null;
  cummulative_deviation?: number | null;
};

export type DippingTotals = {
  opening: number;
  stockIn: number;
  stockOut: number;
  reading: number;
  tankDifference: number;
  deviation: number;
  calculatedStock: number;
  cumulativeDeviation: number;
};

/** Web readingTotals / productTotals: the TOTAL row under a product's tanks. */
export const dippingTotals = (tanks: TotalsSource[]): DippingTotals =>
  tanks.reduce<DippingTotals>(
    (acc, tank) => ({
      opening: acc.opening + (tank.opening || 0),
      stockIn: acc.stockIn + (tank.stock_in || 0),
      stockOut: acc.stockOut + (tank.stock_out || 0),
      reading: acc.reading + (tank.reading || 0),
      tankDifference: acc.tankDifference + (tank.tank_difference || 0),
      deviation: acc.deviation + (tank.deviation || 0),
      calculatedStock: acc.calculatedStock + (tank.calculated_stock || 0),
      cumulativeDeviation: acc.cumulativeDeviation + (tank.cummulative_deviation || 0),
    }),
    {
      opening: 0,
      stockIn: 0,
      stockOut: 0,
      reading: 0,
      tankDifference: 0,
      deviation: 0,
      calculatedStock: 0,
      cumulativeDeviation: 0,
    }
  );

export type DippingSummaryTank = {
  tank: string;
  opening: number | null | undefined;
  stock_in: number;
  stock_out: number;
  reading: number;
  calculated_stock: number;
  deviation: number;
  cummulative_deviation: number;
  tank_difference: number;
  /** The Summary's Cumulative Deviation: the deviations added up over the product's tanks. */
  running_deviation: number;
};

export type DippingSummaryProduct = { id: number; name: string; tanks: DippingSummaryTank[] };

/**
 * Web productArray: every dipping's tanks per product (by id) and tank (by name): the first
 * opening, stock in / out and deviation added up, the last closing, calculated stock, stock
 * deviation and tank difference.
 */
export function summarizeDippings(reportData: DippingReportEntry[]): DippingSummaryProduct[] {
  const products = new Map<
    number,
    { id: number; name: string; tanks: Map<string, DippingSummaryTank> }
  >();

  reportData
    .flatMap((dipping) => dipping.readings)
    .forEach((product) => {
      if (!products.has(product.id)) {
        products.set(product.id, { id: product.id, name: product.name, tanks: new Map() });
      }
      const productData = products.get(product.id)!;

      product.tanks.forEach((tank) => {
        if (!productData.tanks.has(tank.tank)) {
          productData.tanks.set(tank.tank, {
            tank: tank.tank,
            opening: tank.opening,
            stock_in: 0,
            stock_out: 0,
            reading: tank.reading,
            calculated_stock: tank.calculated_stock ?? 0,
            deviation: 0,
            cummulative_deviation: tank.cummulative_deviation ?? 0,
            tank_difference: 0,
            running_deviation: 0,
          });
        }
        const tankData = productData.tanks.get(tank.tank)!;

        // Only the first opening counts.
        if (tankData.opening === undefined) tankData.opening = tank.opening || 0;
        tankData.stock_in += tank.stock_in || 0;
        tankData.stock_out += tank.stock_out || 0;
        tankData.reading = tank.reading || 0;
        tankData.calculated_stock = tank.calculated_stock || 0;
        tankData.deviation += tank.deviation || 0;
        tankData.cummulative_deviation = tank.cummulative_deviation || 0;
        tankData.tank_difference = tank.tank_difference || 0;
      });
    });

  return Array.from(products.values()).map((product) => {
    // WEB-QUIRK: the Summary's Cumulative Deviation column is a running total over the product's
    // tanks (web commulativeTotal), not a figure of the tank itself.
    let running = 0;
    return {
      id: product.id,
      name: product.name,
      tanks: Array.from(product.tanks.values()).map((tank) => {
        running += tank.deviation;
        return { ...tank, running_deviation: running };
      }),
    };
  });
}
