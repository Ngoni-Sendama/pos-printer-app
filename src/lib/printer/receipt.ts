import {
  barcode,
  columns,
  cut,
  feed,
  line,
  qr,
  text,
  type Node,
} from 'react-native-thermal-printer-driver';

export type PaperWidth = 58 | 80;

type TestReceiptOptions = {
  paperWidth: PaperWidth;
  cut: boolean;
  now?: Date;
};

/**
 * A test pattern that exercises every ESC/POS feature we intend to use:
 * text styling, alignment, columns, barcode, QR, feed and (optional) cut.
 *
 * Pure: returns driver nodes only, so it can be unit-tested without a printer
 * and re-targeted at a later driver (see `docs/plan.md` §3.1).
 */
export function testReceipt({ paperWidth, cut: withCut, now = new Date() }: TestReceiptOptions): Node[] {
  const nodes: Node[] = [
    text('POS PRINTER DEMO', { align: 'center', bold: true, size: 2 }),
    text(`${paperWidth}mm paper · React Native + Expo`, { align: 'center' }),
    line({ style: 'dashed' }),

    text('Text styles', { bold: true }),
    text('Regular, bold', { bold: true }),
    text('Underlined', { underline: true }),
    text('Double width + height', { widthScale: 2, heightScale: 2, align: 'center' }),
    text('Right aligned', { align: 'right' }),
    line({ style: 'dashed' }),

    text('Columns', { bold: true }),
    columns([
      { content: 'Espresso x2', width: 3 },
      { content: '$7.00', width: 1, align: 'right' },
    ]),
    columns([
      { content: 'Croissant x1', width: 3 },
      { content: '$3.50', width: 1, align: 'right' },
    ]),
    columns([
      { content: 'TOTAL', width: 3, style: { bold: true } },
      { content: '$10.50', width: 1, align: 'right', style: { bold: true } },
    ]),
    line({ style: 'dashed' }),

    text('Barcode (CODE128)', { bold: true }),
    barcode('RN-EXPO-2026', { format: 'CODE128', height: 60, width: 2, hri: 'below' }),

    text('QR', { bold: true, align: 'center' }),
    qr('https://github.com/Ngoni-Sendama/pos-printer-app', { size: 6, errorLevel: 'M' }),

    line({ style: 'dashed' }),
    text(now.toLocaleString(), { align: 'center' }),
    feed(3),
  ];

  if (withCut) {
    nodes.push(cut());
  }

  return nodes;
}
