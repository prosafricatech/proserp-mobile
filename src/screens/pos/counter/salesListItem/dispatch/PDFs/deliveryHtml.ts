import type { DeliveryNoteDetails } from '../../../../../../api/modules/pos/sales/deliveryNotes/services';
import type { Organization } from '../../../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
} from '../../../../../../components/documents/documentHtml';
import { getLetterhead } from '../../../../../../components/documents/letterhead';
import { readableDate } from '../../../../../dashboard/format';

// Web PageFooter: nothing when the letterhead has a footer image.
const poweredBy = (organization: Organization) =>
  getLetterhead(organization).footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>';

// Web draws the delivery note and the dispatch with @react-pdf/renderer
// (dispatch/PDFs/DeliveryNotePDF.tsx and DispatchPDF.tsx); mobile writes the same layouts as
// HTML for the WebView and expo-print. Labels stay in English like web's PDFs.

// 80mm x 297mm, the page web gives react-pdf for thermal printers (in points).
export const THERMAL_PAGE = { width: 80 * 2.83465, height: 297 * 2.83465 };

type Column = { label: string; flex: number };

// Web PdfLogo: the logo, or the organization's name when it has none.
const pdfLogo = (organization: Organization) =>
  organization.logo_path
    ? `<img class="logo" src="${esc(organization.logo_path)}" />`
    : `<div class="major">${esc(organization.name)}</div>`;

// A flex row of label (main color) / value pairs, like web's info Views.
const infoCell = (label: string, value: string | null | undefined, main: string, padded = true) =>
  `<div style="flex:1;${padded ? 'padding:2px;' : ''}">
    <div class="min" style="color:${main}">${esc(label)}</div>
    <div class="min">${esc(value)}</div>
  </div>`;

// The items table: header cells in the main color, rows alternating white / light color.
function itemsTable(
  delivery: DeliveryNoteDetails,
  organization: Organization,
  columns: Column[],
  cells: (item: DeliveryNoteDetails['items'][number], index: number) => string[],
  { minHeight, rowBorder }: { minHeight: number; rowBorder: boolean }
) {
  const { main, light, contrast } = documentColors(organization);
  const totalFlex = columns.reduce((sum, column) => sum + column.flex, 0);
  const head = columns
    .map(
      (column) =>
        `<th style="background:${main};color:${contrast};width:${((column.flex / totalFlex) * 100).toFixed(2)}%">${esc(column.label)}</th>`
    )
    .join('');
  // The quantity column (always the fourth) is right aligned.
  const rows = delivery.items
    .map((item, index) => {
      const background = index % 2 === 0 ? '#FFFFFF' : light;
      const border = rowBorder ? `border-top:1px solid ${main};` : '';
      return `<tr>${cells(item, index)
        .map(
          (value, column) =>
            `<td style="background:${background};${border}${column === 3 ? 'text-align:right;' : ''}">${esc(value)}</td>`
        )
        .join('')}</tr>`;
    })
    .join('');
  return `<div style="min-height:${minHeight}px"><table><tr>${head}</tr>${rows}</table></div>`;
}

// Vehicle, driver and remarks, when the delivery note has any.
function additionalInfo(delivery: DeliveryNoteDetails, main: string, bordered: boolean) {
  if (!(delivery.driver_information || delivery.vehicle_information || delivery.remarks)) {
    return '';
  }
  const block = (label: string, value?: string | null) =>
    value ? infoCell(label, value, main) : '';
  return `<div class="row" style="margin-bottom:10px;${bordered ? 'border-bottom:1px solid black;' : ''}">
    ${block('Vehicle Information', delivery.vehicle_information)}
    ${block('Driver Information', delivery.driver_information)}
    ${block('Remarks', delivery.remarks)}
  </div>`;
}

// Web draws the signature lines as underlined runs of 12 non-breaking spaces.
const signatureLine = (groups: number) =>
  `<div class="min" style="text-decoration:underline">${Array.from({ length: groups }, () =>
    '&nbsp;'.repeat(12)
  ).join(' ')}</div>`;

function signatureSection(main: string) {
  return `<div class="row" style="margin-top:10px">
    <div style="flex:1;padding:2px">
      <div class="min">Received the above mentioned goods in good order and condition</div>
    </div>
  </div>
  <div class="row" style="margin-top:10px">
    <div style="flex:3;padding:2px">
      ${signatureLine(7)}
      <div class="min" style="color:${main}">Name</div>
    </div>
  </div>
  <div class="row" style="margin-top:10px">
    <div style="flex:1.5;padding:2px">
      ${signatureLine(3)}
      <div class="min" style="color:${main}">Signature</div>
    </div>
    <div style="flex:1.5;padding:2px">
      ${signatureLine(3)}
      <div class="min" style="color:${main}">Date</div>
    </div>
  </div>`;
}

const deliveryNoteColumns = (thermal: boolean): Column[] => [
  { label: 'S/N', flex: thermal ? 0.5 : 0.3 },
  { label: 'Product', flex: thermal ? 3.5 : 3 },
  { label: 'Unit', flex: 0.5 },
  { label: 'Qty', flex: 1 },
];

const deliveryNoteCells = (item: DeliveryNoteDetails['items'][number], index: number) => [
  String(index + 1),
  item.product.name,
  item.sale_item.measurement_unit?.symbol || '-',
  String(item.quantity),
];

// Port of live-repo components/pdf/DocumentStakeholders.tsx with FROM / TO labels.
function documentStakeholders(delivery: DeliveryNoteDetails, organization: Organization) {
  const { main, contrast } = documentColors(organization);
  // Web DocumentStakeholders: the letterhead can hide the organization's contacts and tax
  // numbers; with both hidden its column is left empty.
  const { hideContacts, hideTaxNumbers } = getLetterhead(organization);
  const showOrganization = !(hideContacts && hideTaxNumbers);
  const stakeholder = delivery.sale?.stakeholder;
  // The TO column is right aligned, but its header stays left aligned like web's.
  const header = (label: string) =>
    `<div style="font-size:10px;font-weight:bold;padding:4px;text-align:left;background:${main};color:${contrast}">${esc(label)}</div>`;
  const lines = (values: (string | false | null | undefined)[]) =>
    values
      .filter(Boolean)
      .map((value) => `<div class="min">${esc(value)}</div>`)
      .join('');

  return `<div class="row" style="margin-bottom:10px">
    <div style="flex:2;padding:2px">
      ${
        showOrganization
          ? `${header('FROM')}
      ${lines([
        !hideContacts && organization.name,
        !hideTaxNumbers && organization.tin && `TIN: ${organization.tin}`,
        !hideTaxNumbers && organization.settings?.vrn && `VRN: ${organization.settings.vrn}`,
        !hideContacts && organization.phone && `Phone: ${organization.phone}`,
        !hideContacts && organization.email,
        !hideContacts && organization.address,
      ])}`
          : ''
      }
    </div>
    <div style="flex:1"></div>
    <div style="flex:2;padding:1px;text-align:right">
      ${header('TO')}
      ${lines([
        stakeholder?.name,
        stakeholder?.tin && `TIN: ${stakeholder.tin}`,
        stakeholder?.vrn && `VRN: ${stakeholder.vrn}`,
        stakeholder?.phone && `Phone: ${stakeholder.phone}`,
        stakeholder?.email,
        stakeholder?.address,
      ])}
    </div>
  </div>`;
}

// The page of web's PDF80mm: everything centered in one narrow column.
function thermalShell(title: string, body: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<style>
  @page { size: 80mm 297mm; margin: 0; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; }
  .page { max-width: 80mm; margin: 0 auto; padding: 10px; box-sizing: border-box; }
  .row { display: flex; flex-direction: row; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  .min { font-size: 8px; padding: 1px; }
  .logo { max-width: 130px; max-height: 70px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; }
  th { font-size: 10px; font-weight: bold; padding: 4px; text-align: left; }
  td { font-size: 8px; padding: 2px; vertical-align: top; }
</style></head>
<body><div class="page">${body}</div></body></html>`;
}

// The FROM / TO blocks of the 80mm delivery note: a centered name and label: value rows.
function thermalParty(
  label: string,
  party: {
    name?: string | null;
    address?: string | null;
    tin?: string | null;
    vrn?: string | null;
    phone?: string | null;
    email?: string | null;
  },
  main: string,
  contrast: string
) {
  const pair = (pairLabel: string, value?: string | null) =>
    value
      ? `<div class="row" style="justify-content:space-between"><div class="min">${esc(pairLabel)}:</div><div class="min">${esc(value)}</div></div>`
      : '';
  return `<div class="row" style="margin-bottom:10px">
    <div style="flex:1;padding:1px">
      <div style="font-size:8px;padding:2px;margin-right:1px;background:${main};color:${contrast};text-align:center">${esc(label)}</div>
      <div class="mid" style="text-align:center">${esc(party.name)}</div>
      ${party.address ? `<div class="min" style="text-align:center">${esc(party.address)}</div>` : ''}
      ${pair('TIN', party.tin)}
      ${pair('VRN', party.vrn)}
      ${pair('Phone', party.phone)}
      ${pair('Email', party.email)}
    </div>
  </div>`;
}

// Port of live-repo dispatch/PDFs/DeliveryNotePDF.tsx: A4, or the 80mm thermal layout.
export function deliveryNoteHtml(
  delivery: DeliveryNoteDetails,
  organization: Organization,
  thermalPrinter = false
) {
  const { main, contrast } = documentColors(organization);
  const itemsAndSignature = `${itemsTable(
    delivery,
    organization,
    deliveryNoteColumns(thermalPrinter),
    deliveryNoteCells,
    { minHeight: thermalPrinter ? 0 : 150, rowBorder: thermalPrinter }
  )}
  ${additionalInfo(delivery, main, true)}
  ${signatureSection(main)}`;

  if (thermalPrinter) {
    const stakeholder = delivery.sale?.stakeholder;
    const body = `
      <div class="row" style="margin-bottom:10px;justify-content:center">
        <div style="flex:1;padding:1px;max-width:${organization.logo_path ? 130 : 250}px;text-align:center">${pdfLogo(organization)}</div>
      </div>
      <div class="row" style="margin-bottom:10px;text-align:center">
        <div style="flex:1;padding:1px">
          <div class="major" style="color:${main}">DELIVERY NOTE</div>
          <div class="mid">${esc(delivery.deliveryNo)}</div>
        </div>
      </div>
      <div class="row">
        ${infoCell('Dispatch Date:', readableDate(delivery.dispatch_date), main, false)}
        ${infoCell('Dispatched By:', delivery.creator?.name, main, false)}
      </div>
      <div class="row" style="margin-bottom:5px">
        ${infoCell('Dispatch From:', delivery.dispatch_from, main)}
        ${infoCell('Destination:', delivery.destination, main)}
      </div>
      ${thermalParty(
        'FROM',
        {
          name: organization.name,
          address: organization.address,
          tin: organization.tin,
          vrn: organization.settings?.vrn,
          phone: organization.phone,
          email: organization.email,
        },
        main,
        contrast
      )}
      ${thermalParty('TO', stakeholder ?? {}, main, contrast)}
      ${itemsAndSignature}`;
    return thermalShell(`Delivery Note ${delivery.deliveryNo}`, body);
  }

  const body = `${documentStakeholders(delivery, organization)}
    <div class="row" style="margin-bottom:10px">
      ${infoCell('Dispatch Date', readableDate(delivery.dispatch_date), main)}
      ${infoCell('Dispatched By', delivery.creator?.name, main)}
      ${infoCell('Dispatch From', delivery.dispatch_from, main)}
      ${infoCell('Destination', delivery.destination, main)}
    </div>
    ${itemsAndSignature}
    ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'DELIVERY NOTE',
    number: delivery.deliveryNo,
    body,
    withPrintFooter: false,
  });
}

// Port of live-repo dispatch/PDFs/DispatchPDF.tsx (A4 only).
export function dispatchHtml(delivery: DeliveryNoteDetails, organization: Organization) {
  const { main } = documentColors(organization);
  const body = `<div class="row" style="margin-bottom:10px">
      ${infoCell('Dispatch Date', readableDate(delivery.dispatch_date), main)}
      ${infoCell('Dispatched By', delivery.creator?.name, main)}
      ${infoCell('From', delivery.dispatch_from, main)}
      ${infoCell('Destination', delivery.destination, main)}
    </div>
    ${itemsTable(
      delivery,
      organization,
      [
        { label: 'S/N', flex: 0.3 },
        { label: 'Product', flex: 4 },
        { label: 'Unit', flex: 0.5 },
        { label: 'Quantity', flex: 1 },
        { label: 'Store', flex: 1.5 },
      ],
      (item, index) => [
        String(index + 1),
        item.product.name,
        item.sale_item.measurement_unit?.symbol || '-',
        String(item.quantity),
        item.store.name,
      ],
      { minHeight: 150, rowBorder: false }
    )}
    ${additionalInfo(delivery, main, false)}
    ${poweredBy(organization)}`;

  return documentShell({
    organization,
    title: 'Sale Dispatch',
    number: delivery.deliveryNo,
    body,
    withPrintFooter: false,
  });
}
