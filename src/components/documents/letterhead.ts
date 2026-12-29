// Port of live-repo src/components/pdf/letterhead.ts (getLetterhead) and PdfPage.tsx: the
// organization's letterhead for A4 / A3 documents. With the 'letterhead' template, the header
// and footer images run across the full page width on every printed page, the logo and the
// "Powered by" line give way to them, and the organization's contacts and tax numbers can be
// hidden from the document's "From" block.
//
// Web draws PDFs with @react-pdf/renderer; mobile writes HTML (a WebView on screen, expo-print
// for the PDF). How each shell uses this file:
//   const lh = getLetterhead(organization);              // or (organization, 'A3', 'landscape')
//   `<style>…your css…${letterheadCss(lh, '30px')}</style>` // after the shell's own @page rule
//   `<body>${letterheadBody(lh, bodyHtml)}</body>`
//   logo: `lh.header ? '' : <the logo or organization name>`        (web PdfLogo)
//   footer: `lh.footer ? '' : 'Powered by: proserp.co.tz'`          (web PageFooter)
//   "From" block: drop contacts when lh.hideContacts, TIN/VRN when lh.hideTaxNumbers
//                                                                  (web DocumentStakeholders)
// The 80 mm thermal documents keep their own layout, as web keeps <Page> for them.
//
// Print layout: the page margin becomes 0 and the images are fixed to the top and bottom of
// each page. The body sits in a one-cell table whose <thead> and <tfoot> are blank spacers of
// the images' heights; printing repeats them on every page, so text never runs under an
// image. On screen (the in-app viewer) the images sit above and below the document instead,
// and the spacers are hidden.

import type { Organization } from '../../auth/types';
import { escapeHtml } from '../../lib/files/share';

export type LetterheadImage = {
  src: string;
  /** Points (1/72 in), the unit web's react-pdf uses. */
  width: number;
  height: number;
};

export type Letterhead = {
  header: LetterheadImage | null;
  footer: LetterheadImage | null;
  /** Hide the organization's name, phone, email and address in the "From" block. */
  hideContacts: boolean;
  /** Hide the organization's TIN and VRN in the "From" block. */
  hideTaxNumbers: boolean;
};

export type PageSize = 'A4' | 'A3';
export type PageOrientation = 'portrait' | 'landscape';

// Web: react-pdf's page sizes in points.
const PAGE_SIZES: Record<PageSize, { width: number; height: number }> = {
  A4: { width: 595.28, height: 841.89 },
  A3: { width: 841.89, height: 1190.55 },
};

const NONE: Letterhead = { header: null, footer: null, hideContacts: false, hideTaxNumbers: false };

// Web treats 1, true, '1' and 'true' as set.
const isOn = (value: unknown) => value === true || value === 1 || value === '1' || value === 'true';

/** Web getLetterhead: the letterhead for one page size, or an empty one. */
export function getLetterhead(
  organization: Organization | null | undefined,
  size: PageSize = 'A4',
  orientation: PageOrientation = 'portrait'
): Letterhead {
  const settings = organization?.settings;
  if (!settings || settings.pdf_template !== 'letterhead') return NONE;

  const base = PAGE_SIZES[size];
  const page = orientation === 'landscape' ? { width: base.height, height: base.width } : base;

  // Web: an image needs both its URL and its ratio (height / width, sent by the backend). Its
  // height is capped at a quarter of the page.
  const image = (src: unknown, ratio: unknown): LetterheadImage | null => {
    const value = Number(ratio);
    if (typeof src !== 'string' || !src || !Number.isFinite(value) || value <= 0) return null;
    return {
      src,
      width: page.width,
      height: Math.min(page.width * value, page.height * 0.25),
    };
  };

  const header = image(settings.header_image_path, settings.header_image_ratio);
  const footer = image(settings.footer_image_path, settings.footer_image_ratio);
  // Web: the hide switches only apply when the letterhead has an image.
  const hasImage = Boolean(header || footer);

  return {
    header,
    footer,
    hideContacts: hasImage && isOn(settings.hide_letterhead_contacts),
    hideTaxNumbers: hasImage && isOn(settings.hide_letterhead_tax_numbers),
  };
}

/**
 * CSS for a letterhead page; '' without an image. Put it after the shell's own @page rule.
 * `pageMargin` is the shell's usual page margin (CSS length), kept on the sides and on an edge
 * without an image.
 */
export function letterheadCss(letterhead: Letterhead, pageMargin: string) {
  const { header, footer } = letterhead;
  if (!header && !footer) return '';

  // Web PdfPage: header height + 12 above the content, footer height + 30 below it.
  const top = header ? `${header.height + 12}pt` : pageMargin;
  const bottom = footer ? `${footer.height + 30}pt` : pageMargin;

  return `
  .lh-image { display: block; width: 100%; object-fit: contain; }
  .lh-frame { width: 100%; border-collapse: collapse; border-spacing: 0; }
  .lh-frame > thead > tr > td, .lh-frame > tfoot > tr > td,
  .lh-frame > tbody > tr > td { padding: 0; }
  .lh-top { height: ${top}; }
  .lh-bottom { height: ${bottom}; }
  @media screen {
    .lh-frame > thead, .lh-frame > tfoot { display: none; }
  }
  @media print {
    @page { margin: 0; }
    .lh-frame { margin: 0 ${pageMargin}; width: calc(100% - 2 * ${pageMargin}); }
    .lh-image { position: fixed; left: 0; }
    .lh-header { top: 0; ${header ? `height: ${header.height}pt;` : ''} }
    .lh-footer { bottom: 0; ${footer ? `height: ${footer.height}pt;` : ''} }
  }`;
}

/** The document body inside the letterhead frame; the body unchanged without an image. */
export function letterheadBody(letterhead: Letterhead, body: string) {
  const { header, footer } = letterhead;
  if (!header && !footer) return body;

  const img = (image: LetterheadImage | null, className: string) =>
    image ? `<img class="lh-image ${className}" src="${escapeHtml(image.src)}" alt="" />` : '';

  return `${img(header, 'lh-header')}
<table class="lh-frame">
  <thead><tr><td class="lh-top"></td></tr></thead>
  <tfoot><tr><td class="lh-bottom"></td></tr></tfoot>
  <tbody><tr><td>${body}</td></tr></tbody>
</table>
${img(footer, 'lh-footer')}`;
}
