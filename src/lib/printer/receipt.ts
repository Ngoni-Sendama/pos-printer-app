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

import type { TodoItem } from '@/lib/store/todoStore';

export type PaperWidth = 58 | 80;

/**
 * RECEIPTS ARE ASCII-ONLY.
 *
 * ESC/POS text is sent as bytes interpreted through a printer-side code page,
 * and these units commonly default to a GBK/Chinese charset. Any character
 * outside ASCII (`×`, `·`, `…`, smart quotes, even `toLocaleString()` output
 * in some locales) comes out as an unrelated CJK glyph. Stick to ASCII here —
 * the phone screen can use whatever Unicode it likes.
 */
function formatTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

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
    text(`${paperWidth}mm paper - React Native + Expo`, { align: 'center' }),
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
    text(formatTimestamp(now), { align: 'center' }),
    feed(3),
  ];

  if (withCut) {
    nodes.push(cut());
  }

  return nodes;
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, Math.max(0, max - 3))}...`;
}

type TodoReceiptOptions = {
  items: TodoItem[];
  paperWidth: PaperWidth;
  cut: boolean;
  now?: Date;
};

/**
 * Print the locally stored todo list: `qty × label` with the scanned code on
 * its own line, plus a done marker and a total. Column budget is reserved for
 * the narrower 58 mm paper (32 columns vs 48).
 */
export function todoReceipt({
  items,
  paperWidth,
  cut: withCut,
  now = new Date(),
}: TodoReceiptOptions): Node[] {
  const labelChars = paperWidth === 58 ? 20 : 36;
  const codeChars = paperWidth === 58 ? 30 : 46;
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);

  const nodes: Node[] = [
    text('SCAN LIST', { align: 'center', bold: true, size: 2 }),
    text(`${items.length} item${items.length === 1 ? '' : 's'} - ${formatTimestamp(now)}`, {
      align: 'center',
    }),
    line({ style: 'dashed' }),
  ];

  for (const item of items) {
    nodes.push(
      columns([
        { content: truncate(`${item.qty}x ${item.label}`, labelChars), width: 3 },
        {
          content: item.done ? 'DONE' : '',
          width: 1,
          align: 'right',
          style: { bold: true },
        },
      ]),
    );
    nodes.push(text(`  ${truncate(item.code, codeChars)}`, {}));
  }

  nodes.push(
    line({ style: 'dashed' }),
    columns([
      { content: 'TOTAL', width: 3, style: { bold: true } },
      { content: `${totalQty} unit${totalQty === 1 ? '' : 's'}`, width: 1, align: 'right', style: { bold: true } },
    ]),
    feed(3),
  );

  if (withCut) nodes.push(cut());

  return nodes;
}
