/**
 * Minimal, standards-compliant PDF 1.4 generator for server-side analytics report exports.
 * Escapes PDF text literals safely and computes accurate xref byte offsets.
 */

function escapePdfText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

export interface PdfReportSection {
  heading: string;
  lines: string[];
}

export function generateAnalyticsPdfBuffer(params: {
  title: string;
  subtitle: string;
  generatedAt: string;
  sections: PdfReportSection[];
}): Buffer {
  const pagesLines: string[][] = [];
  let currentLines: string[] = [];

  const pushLine = (line: string) => {
    if (currentLines.length >= 46) {
      pagesLines.push(currentLines);
      currentLines = [];
    }
    currentLines.push(line);
  };

  pushLine(`TITLE:${params.title}`);
  pushLine(`SUB:${params.subtitle}`);
  pushLine(`SUB:Generated: ${params.generatedAt}`);
  pushLine('RULE:');

  for (const section of params.sections) {
    pushLine('');
    pushLine(`HEAD:${section.heading}`);
    for (const line of section.lines) {
      // Wrap long lines cleanly at 92 chars
      if (line.length <= 92) {
        pushLine(`BODY:${line}`);
      } else {
        for (let i = 0; i < line.length; i += 90) {
          pushLine(`BODY:${line.slice(i, i + 90)}`);
        }
      }
    }
  }

  if (currentLines.length > 0) {
    pagesLines.push(currentLines);
  }

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Regular Font, 4: Bold Font, then pairs of (Page, ContentStream)
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  let nextObjNum = 5;
  const pagePairs: Array<{ pageNum: number; contentNum: number; stream: string }> = [];

  for (const lines of pagesLines) {
    const pageNum = nextObjNum++;
    const contentNum = nextObjNum++;
    pageObjNums.push(pageNum);

    const ops: string[] = ['BT'];
    let y = 760;

    for (const raw of lines) {
      if (raw === '') {
        y -= 10;
        continue;
      }
      if (raw.startsWith('TITLE:')) {
        ops.push(`/F2 15 Tf 48 ${y} Td (${escapePdfText(raw.slice(6))}) Tj`);
        ops.push(`0 0 Td`);
        y -= 20;
      } else if (raw.startsWith('SUB:')) {
        ops.push(`/F1 9 Tf 48 ${y} Td (${escapePdfText(raw.slice(4))}) Tj`);
        y -= 14;
      } else if (raw === 'RULE:') {
        ops.push('ET');
        ops.push(`0.8 w 48 ${y + 4} m 564 ${y + 4} l S`);
        ops.push('BT');
        y -= 10;
      } else if (raw.startsWith('HEAD:')) {
        ops.push(`/F2 11 Tf 48 ${y} Td (${escapePdfText(raw.slice(5))}) Tj`);
        y -= 15;
      } else {
        const text = raw.startsWith('BODY:') ? raw.slice(5) : raw;
        ops.push(`/F1 9.5 Tf 54 ${y} Td (${escapePdfText(text)}) Tj`);
        y -= 13;
      }
    }
    ops.push('ET');

    // Reset transformation matrix per line by using Tm instead of cumulative Td
    const fixedOps: string[] = [];
    let curY = 760;
    for (const raw of lines) {
      if (raw === '') {
        curY -= 8;
        continue;
      }
      if (raw.startsWith('TITLE:')) {
        fixedOps.push(`BT /F2 15 Tf 1 0 0 1 48 ${curY} Tm (${escapePdfText(raw.slice(6))}) Tj ET`);
        curY -= 20;
      } else if (raw.startsWith('SUB:')) {
        fixedOps.push(`BT /F1 9 Tf 1 0 0 1 48 ${curY} Tm (${escapePdfText(raw.slice(4))}) Tj ET`);
        curY -= 13;
      } else if (raw === 'RULE:') {
        fixedOps.push(`0.7 w 48 ${curY + 4} m 564 ${curY + 4} l S`);
        curY -= 10;
      } else if (raw.startsWith('HEAD:')) {
        fixedOps.push(`BT /F2 11 Tf 1 0 0 1 48 ${curY} Tm (${escapePdfText(raw.slice(5))}) Tj ET`);
        curY -= 15;
      } else {
        const text = raw.startsWith('BODY:') ? raw.slice(5) : raw;
        fixedOps.push(`BT /F1 9.5 Tf 1 0 0 1 54 ${curY} Tm (${escapePdfText(text)}) Tj ET`);
        curY -= 13;
      }
    }

    pagePairs.push({
      pageNum,
      contentNum,
      stream: fixedOps.join('\n'),
    });
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`
  );
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);

  for (const p of pagePairs) {
    objects.push(
      `${p.pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${p.contentNum} 0 R >>\nendobj\n`
    );
    const len = Buffer.byteLength(p.stream, 'utf8');
    objects.push(
      `${p.contentNum} 0 obj\n<< /Length ${len} >>\nstream\n${p.stream}\nendstream\nendobj\n`
    );
  }

  const header = '%PDF-1.4\n';
  const chunks: string[] = [header];
  const offsets: number[] = [0]; // obj 0
  let bytePos = Buffer.byteLength(header, 'utf8');

  for (const obj of objects) {
    offsets.push(bytePos);
    chunks.push(obj);
    bytePos += Buffer.byteLength(obj, 'utf8');
  }

  const xrefOffset = bytePos;
  const xrefLines = [
    `xref`,
    `0 ${offsets.length}`,
    `0000000000 65535 f `,
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n `),
  ];
  const trailer = [
    ...xrefLines,
    `trailer`,
    `<< /Size ${offsets.length} /Root 1 0 R >>`,
    `startxref`,
    `${xrefOffset}`,
    `%%EOF`,
  ].join('\n');

  chunks.push(trailer);
  return Buffer.from(chunks.join(''), 'utf8');
}
