export interface AuditReportFindingInput {
  id?: string;
  title?: string;
  fileName?: string;
  file?: string;
  issueType?: string;
  category?: string;
  severity?: string;
  lineStart?: number;
  lineEnd?: number;
  line?: number;
  cwe?: string;
  owasp?: string;
  simpleExplanation?: string;
  whyVulnerable?: string;
  impact?: string;
  vulnerableCode?: string;
  vulnerableSnippet?: string;
  solutionCode?: string;
  secureSnippet?: string;
  laymanExplanation?: {
    analogy?: string;
    description?: string;
    impact?: string;
  };
}

export interface AuditReportDataInput {
  id?: string;
  timestamp?: string;
  scannedAt?: string;
  score?: number;
  grade?: string;
  fileName?: string;
  filename?: string;
  filesAnalyzedCount?: number;
  criticalCount?: number;
  highCount?: number;
  mediumCount?: number;
  lowCount?: number;
  findings?: AuditReportFindingInput[];
  vulnerabilities?: AuditReportFindingInput[];
  paidTxId?: string | null;
  txSender?: string | null;
  isLocked?: boolean;
}

type FontKey = 'F1' | 'F2' | 'F3' | 'F4';

interface RGB {
  r: number;
  g: number;
  b: number;
}

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const TOP_Y = PAGE_HEIGHT - 42;
const BOTTOM_Y = 52;

const COLORS = {
  darkBg: { r: 15, g: 15, b: 20 },
  purple: { r: 94, g: 14, b: 215 },
  purpleSoft: { r: 243, g: 238, b: 255 },
  white: { r: 255, g: 255, b: 255 },
  black: { r: 17, g: 24, b: 39 },
  slate700: { r: 51, g: 65, b: 85 },
  slate500: { r: 100, g: 116, b: 139 },
  slate200: { r: 226, g: 232, b: 240 },
  slate100: { r: 241, g: 245, b: 249 },
  slate50: { r: 248, g: 250, b: 252 },
  critical: { r: 220, g: 38, b: 38 },
  criticalBg: { r: 254, g: 242, b: 242 },
  high: { r: 217, g: 119, b: 6 },
  highBg: { r: 255, g: 251, b: 235 },
  medium: { r: 161, g: 98, b: 7 },
  mediumBg: { r: 254, g: 252, b: 232 },
  low: { r: 8, g: 145, b: 178 },
  lowBg: { r: 236, g: 254, b: 255 },
  emerald: { r: 5, g: 150, b: 105 },
  emeraldBright: { r: 0, g: 200, b: 125 },
  emeraldBg: { r: 236, g: 253, b: 245 },
};

function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2713|\u2714/g, '[OK]')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
}

function encodeSingleByte(input: string): Uint8Array {
  const bytes = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) {
    bytes[i] = input.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function truncateMiddle(text: string, maxLen: number): string {
  const clean = sanitizeWinAnsi(text);
  if (clean.length <= maxLen) return clean;
  const keepLeft = Math.floor((maxLen - 3) / 2);
  const keepRight = maxLen - 3 - keepLeft;
  return `${clean.slice(0, keepLeft)}...${clean.slice(clean.length - keepRight)}`;
}

function escapePdfText(text: string): string {
  return sanitizeWinAnsi(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function rgbFill(c: RGB): string {
  return `${(c.r / 255).toFixed(3)} ${(c.g / 255).toFixed(3)} ${(c.b / 255).toFixed(3)} rg`;
}

function rgbStroke(c: RGB): string {
  return `${(c.r / 255).toFixed(3)} ${(c.g / 255).toFixed(3)} ${(c.b / 255).toFixed(3)} RG`;
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const clean = sanitizeWinAnsi(text);
  const paragraphs = clean.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.trim() === '') {
      lines.push('');
      continue;
    }

    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      if (word.length > maxCharsPerLine) {
        if (current) {
          lines.push(current);
          current = '';
        }
        for (let i = 0; i < word.length; i += maxCharsPerLine) {
          lines.push(word.slice(i, i + maxCharsPerLine));
        }
        continue;
      }

      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxCharsPerLine) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [''];
}

function wrapCodeLines(code: string, maxCharsPerLine: number): string[] {
  const clean = sanitizeWinAnsi(code);
  const rawLines = clean.split('\n');
  const wrapped: string[] = [];

  for (const raw of rawLines) {
    if (raw.length <= maxCharsPerLine) {
      wrapped.push(raw);
    } else {
      for (let i = 0; i < raw.length; i += maxCharsPerLine) {
        wrapped.push(raw.slice(i, i + maxCharsPerLine));
      }
    }
  }

  return wrapped.length > 0 ? wrapped : [''];
}

class SimplePdfBuilder {
  private pages: string[][] = [];
  private currentOps: string[] = [];
  private y: number = TOP_Y;

  constructor() {
    this.startNewPage();
  }

  startNewPage(): void {
    if (this.currentOps.length > 0) {
      this.pages.push(this.currentOps);
    }
    this.currentOps = [];
    this.y = TOP_Y;
  }

  getY(): number {
    return this.y;
  }

  setY(nextY: number): void {
    this.y = nextY;
  }

  ensureSpace(requiredHeight: number): void {
    if (this.y - requiredHeight < BOTTOM_Y) {
      this.startNewPage();
    }
  }

  drawRect(
    x: number,
    yBottom: number,
    w: number,
    h: number,
    fillColor?: RGB,
    strokeColor?: RGB,
    lineWidth = 0.75
  ): void {
    const ops: string[] = ['q'];
    if (fillColor) ops.push(rgbFill(fillColor));
    if (strokeColor) {
      ops.push(rgbStroke(strokeColor));
      ops.push(`${lineWidth.toFixed(2)} w`);
    }
    ops.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (fillColor && strokeColor) ops.push('B');
    else if (fillColor) ops.push('f');
    else if (strokeColor) ops.push('S');
    ops.push('Q');
    this.currentOps.push(ops.join('\n'));
  }

  drawLine(x1: number, y1: number, x2: number, y2: number, color: RGB, lineWidth = 0.75): void {
    this.currentOps.push(
      `q\n${rgbStroke(color)}\n${lineWidth.toFixed(2)} w\n${x1.toFixed(2)} ${y1.toFixed(2)} m\n${x2.toFixed(2)} ${y2.toFixed(2)} l\nS\nQ`
    );
  }

  drawText(
    text: string,
    x: number,
    y: number,
    font: FontKey,
    fontSize: number,
    color: RGB
  ): void {
    const escaped = escapePdfText(text);
    this.currentOps.push(
      `q\nBT\n/${font} ${fontSize.toFixed(1)} Tf\n${rgbFill(color)}\n${x.toFixed(2)} ${y.toFixed(2)} Td\n(${escaped}) Tj\nET\nQ`
    );
  }

  drawRightText(
    text: string,
    rightX: number,
    y: number,
    font: FontKey,
    fontSize: number,
    color: RGB
  ): void {
    const clean = sanitizeWinAnsi(text);
    const avgCharWidth = font === 'F3' || font === 'F4' ? fontSize * 0.6 : fontSize * 0.52;
    const estWidth = clean.length * avgCharWidth;
    this.drawText(clean, Math.max(MARGIN_X, rightX - estWidth), y, font, fontSize, color);
  }

  buildBytes(): Uint8Array {
    if (this.currentOps.length > 0) {
      this.pages.push(this.currentOps);
      this.currentOps = [];
    }

    const totalPages = this.pages.length;

    // Add page footer to every page
    for (let i = 0; i < totalPages; i++) {
      const pageOps = this.pages[i];
      const footerOps: string[] = [];
      footerOps.push(
        `q\n${rgbStroke(COLORS.slate200)}\n0.75 w\n${MARGIN_X.toFixed(2)} 36.00 m\n${(PAGE_WIDTH - MARGIN_X).toFixed(2)} 36.00 l\nS\nQ`
      );
      const leftText = escapePdfText('VibeShield AI Security Engine  |  Automated Codebase Security Audit Report');
      footerOps.push(
        `q\nBT\n/F1 8.0 Tf\n${rgbFill(COLORS.slate500)}\n${MARGIN_X.toFixed(2)} 22.00 Td\n(${leftText}) Tj\nET\nQ`
      );
      const pageLabel = `Page ${i + 1} of ${totalPages}`;
      const estWidth = pageLabel.length * 8 * 0.52;
      footerOps.push(
        `q\nBT\n/F2 8.0 Tf\n${rgbFill(COLORS.slate500)}\n${(PAGE_WIDTH - MARGIN_X - estWidth).toFixed(2)} 22.00 Td\n(${escapePdfText(pageLabel)}) Tj\nET\nQ`
      );
      pageOps.push(...footerOps);
    }

    // Object numbering:
    // 1: Catalog
    // 2: Pages
    // 3: F1 Helvetica
    // 4: F2 Helvetica-Bold
    // 5: F3 Courier
    // 6: F4 Courier-Bold
    // 7..(7 + totalPages*2 - 1): Page + Content pairs
    const objects: string[] = [];
    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    const pageObjIds: number[] = [];
    for (let i = 0; i < totalPages; i++) {
      pageObjIds.push(7 + i * 2);
    }

    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`
    );
    objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
    objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');
    objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n');
    objects.push('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

    for (let i = 0; i < totalPages; i++) {
      const pageId = 7 + i * 2;
      const contentId = pageId + 1;
      const streamBody = this.pages[i].join('\n');
      const streamByteLength = encodeSingleByte(streamBody).length;

      objects.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
      );
      objects.push(
        `${contentId} 0 obj\n<< /Length ${streamByteLength} >>\nstream\n${streamBody}\nendstream\nendobj\n`
      );
    }

    const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const chunks: Uint8Array[] = [];
    let offset = 0;

    const headerBytes = encodeSingleByte(header);
    chunks.push(headerBytes);
    offset += headerBytes.length;

    const offsets: number[] = [0];
    for (const objStr of objects) {
      offsets.push(offset);
      const objBytes = encodeSingleByte(objStr);
      chunks.push(objBytes);
      offset += objBytes.length;
    }

    const xrefOffset = offset;
    const totalObjCount = objects.length + 1;
    let xref = `xref\n0 ${totalObjCount}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    xref += `trailer\n<< /Size ${totalObjCount} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    const xrefBytes = encodeSingleByte(xref);
    chunks.push(xrefBytes);

    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    const pdfBytes = new Uint8Array(totalLen);
    let pos = 0;
    for (const chunk of chunks) {
      pdfBytes.set(chunk, pos);
      pos += chunk.length;
    }

    return pdfBytes;
  }
}

function getSeverityStyle(severity: string): { label: string; color: RGB; bg: RGB } {
  const normalized = (severity || 'Low').toLowerCase();
  if (normalized === 'critical') {
    return { label: 'CRITICAL', color: COLORS.critical, bg: COLORS.criticalBg };
  }
  if (normalized === 'high') {
    return { label: 'HIGH', color: COLORS.high, bg: COLORS.highBg };
  }
  if (normalized === 'medium') {
    return { label: 'MEDIUM', color: COLORS.medium, bg: COLORS.mediumBg };
  }
  return { label: 'LOW', color: COLORS.low, bg: COLORS.lowBg };
}

function formatReportTimestamp(raw?: string): string {
  const date = raw ? new Date(raw) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toISOString();
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function generateAuditReportPdfBytes(data: AuditReportDataInput): Uint8Array {
  const findingsList = data.findings || data.vulnerabilities || [];
  const hasNoIssues = findingsList.length === 0;

  const calculatedScore = data.score !== undefined ? data.score : (hasNoIssues ? 100 : 80);
  const gradeValue = data.grade || (calculatedScore >= 80 ? 'A+' : calculatedScore >= 50 ? 'C' : 'F');

  const counts = {
    total: findingsList.length,
    critical: data.criticalCount ?? findingsList.filter((f) => (f.severity || '').toLowerCase() === 'critical').length,
    high: data.highCount ?? findingsList.filter((f) => (f.severity || '').toLowerCase() === 'high').length,
    medium: data.mediumCount ?? findingsList.filter((f) => (f.severity || '').toLowerCase() === 'medium').length,
    low: data.lowCount ?? findingsList.filter((f) => (f.severity || '').toLowerCase() === 'low').length,
  };

  const isPassed = calculatedScore >= 80 && counts.critical === 0 && counts.high === 0;
  const targetArchive = data.fileName || data.filename || 'YOUR_CODEBASE';
  const filesAnalyzed = data.filesAnalyzedCount ?? 1;
  const scanTimestamp = formatReportTimestamp(data.timestamp || data.scannedAt);
  const reportId = data.id || `scan-${Date.now()}`;

  const pdf = new SimplePdfBuilder();

  // --- TOP BANNER ---
  const bannerHeight = 84;
  const bannerBottom = pdf.getY() - bannerHeight;
  pdf.drawRect(MARGIN_X, bannerBottom, CONTENT_WIDTH, bannerHeight, COLORS.darkBg);
  pdf.drawRect(MARGIN_X, bannerBottom + bannerHeight - 4, CONTENT_WIDTH, 4, COLORS.purple);

  pdf.drawText('VIBESHIELD SECURITY AUDIT REPORT', MARGIN_X + 16, bannerBottom + 56, 'F2', 16, COLORS.white);
  pdf.drawText(
    'Automated Static & Zero-Knowledge Vulnerability Assessment',
    MARGIN_X + 16,
    bannerBottom + 39,
    'F1',
    9.5,
    COLORS.slate200
  );
  pdf.drawText(
    `Target: ${truncateMiddle(targetArchive, 46)}  |  Files Analyzed: ${filesAnalyzed}`,
    MARGIN_X + 16,
    bannerBottom + 18,
    'F3',
    8.5,
    COLORS.emeraldBright
  );

  // Score & Grade badge on right side of banner
  const badgeW = 108;
  const badgeH = 54;
  const badgeX = MARGIN_X + CONTENT_WIDTH - badgeW - 14;
  const badgeY = bannerBottom + 14;
  pdf.drawRect(badgeX, badgeY, badgeW, badgeH, isPassed ? COLORS.emerald : COLORS.critical);
  pdf.drawText(`SCORE: ${calculatedScore}/100`, badgeX + 12, badgeY + 34, 'F2', 10, COLORS.white);
  pdf.drawText(`GRADE ${gradeValue}`, badgeX + 12, badgeY + 16, 'F2', 13, COLORS.white);

  pdf.setY(bannerBottom - 16);

  // --- METADATA SUMMARY TABLE ---
  const metaRows: Array<[string, string]> = [
    ['Analyzed Target', targetArchive],
    ['Source Files Scanned', `${filesAnalyzed} file(s)`],
    ['Audit Timestamp', scanTimestamp],
    ['Report Reference ID', reportId],
    ['Overall Security Status', isPassed ? 'PASSED SECURITY AUDIT' : 'REMEDIATION REQUIRED'],
  ];

  if (data.paidTxId) {
    metaRows.push(['Algorand Verification Tx', data.paidTxId]);
  }

  const rowHeight = 19;
  const metaHeight = metaRows.length * rowHeight + 12;
  pdf.ensureSpace(metaHeight);
  const metaBottom = pdf.getY() - metaHeight;
  pdf.drawRect(MARGIN_X, metaBottom, CONTENT_WIDTH, metaHeight, COLORS.slate50, COLORS.slate200);

  let rowY = pdf.getY() - 18;
  metaRows.forEach(([label, value], idx) => {
    const labelColor = COLORS.slate500;
    const valueColor =
      label === 'Overall Security Status'
        ? isPassed
          ? COLORS.emerald
          : COLORS.critical
        : COLORS.black;

    pdf.drawText(`${label}:`, MARGIN_X + 12, rowY, 'F2', 9, labelColor);
    const wrappedVal = wrapText(value, 64);
    pdf.drawText(wrappedVal[0], MARGIN_X + 150, rowY, label.includes('Tx') || label.includes('ID') ? 'F3' : 'F1', 9, valueColor);
    if (idx < metaRows.length - 1) {
      pdf.drawLine(MARGIN_X + 10, rowY - 5, MARGIN_X + CONTENT_WIDTH - 10, rowY - 5, COLORS.slate200, 0.5);
    }
    rowY -= rowHeight;
  });

  pdf.setY(metaBottom - 16);

  // --- SEVERITY METRICS GRID (5 CARDS) ---
  const cards = [
    { label: 'TOTAL ISSUES', count: counts.total, color: COLORS.black, bg: COLORS.slate100 },
    { label: 'CRITICAL', count: counts.critical, color: COLORS.critical, bg: COLORS.criticalBg },
    { label: 'HIGH', count: counts.high, color: COLORS.high, bg: COLORS.highBg },
    { label: 'MEDIUM', count: counts.medium, color: COLORS.medium, bg: COLORS.mediumBg },
    { label: 'LOW', count: counts.low, color: COLORS.low, bg: COLORS.lowBg },
  ];

  const cardGap = 8;
  const cardW = (CONTENT_WIDTH - cardGap * 4) / 5;
  const cardH = 50;
  pdf.ensureSpace(cardH + 14);
  const cardsBottom = pdf.getY() - cardH;

  cards.forEach((card, i) => {
    const cx = MARGIN_X + i * (cardW + cardGap);
    pdf.drawRect(cx, cardsBottom, cardW, cardH, card.bg, card.color, 0.9);
    pdf.drawText(card.label, cx + 10, cardsBottom + 33, 'F2', 7.5, card.color);
    pdf.drawText(String(card.count), cx + 10, cardsBottom + 12, 'F2', 17, card.color);
  });

  pdf.setY(cardsBottom - 18);

  // --- EXECUTIVE SUMMARY ---
  const summaryText = hasNoIssues
    ? `Audit completed across ${filesAnalyzed} source file(s) in "${targetArchive}". No security vulnerabilities or exposed credentials were detected by the VibeShield Security Engine.`
    : `Audit completed across ${filesAnalyzed} source file(s) in "${targetArchive}". Identified ${counts.total} security finding(s) (${counts.critical} Critical, ${counts.high} High, ${counts.medium} Medium, ${counts.low} Low). Detailed locations, unsafe code excerpts, and recommended remediations are documented below.`;

  const summaryLines = wrapText(summaryText, 92);
  const summaryBoxH = 26 + summaryLines.length * 13;
  pdf.ensureSpace(summaryBoxH + 12);
  const summaryBottom = pdf.getY() - summaryBoxH;
  pdf.drawRect(MARGIN_X, summaryBottom, CONTENT_WIDTH, summaryBoxH, COLORS.purpleSoft, COLORS.purple, 0.75);
  pdf.drawText('EXECUTIVE SUMMARY', MARGIN_X + 12, pdf.getY() - 16, 'F2', 9.5, COLORS.purple);

  let sy = pdf.getY() - 31;
  for (const line of summaryLines) {
    pdf.drawText(line, MARGIN_X + 12, sy, 'F1', 9, COLORS.black);
    sy -= 13;
  }

  pdf.setY(summaryBottom - 20);

  // --- FINDINGS SECTION HEADER ---
  pdf.ensureSpace(30);
  pdf.drawText(
    hasNoIssues ? 'SECURITY AUDIT RESULT' : `DETAILED VULNERABILITY FINDINGS (${findingsList.length})`,
    MARGIN_X,
    pdf.getY() - 12,
    'F2',
    12,
    COLORS.black
  );
  pdf.drawLine(MARGIN_X, pdf.getY() - 18, MARGIN_X + CONTENT_WIDTH, pdf.getY() - 18, COLORS.purple, 1.2);
  pdf.setY(pdf.getY() - 30);

  if (hasNoIssues) {
    const cleanH = 56;
    pdf.ensureSpace(cleanH);
    const cleanBottom = pdf.getY() - cleanH;
    pdf.drawRect(MARGIN_X, cleanBottom, CONTENT_WIDTH, cleanH, COLORS.emeraldBg, COLORS.emerald, 1);
    pdf.drawText('NO VULNERABILITIES DETECTED', MARGIN_X + 14, cleanBottom + 34, 'F2', 11, COLORS.emerald);
    pdf.drawText(
      'All scanned files passed VibeShield static security checks with an overall grade of ' + gradeValue + '.',
      MARGIN_X + 14,
      cleanBottom + 16,
      'F1',
      9.5,
      COLORS.black
    );
    pdf.setY(cleanBottom - 16);
    return pdf.buildBytes();
  }

  // --- RENDER EACH FINDING ACCURATELY ---
  findingsList.forEach((finding, index) => {
    const sevStyle = getSeverityStyle(finding.severity || 'Low');
    const fileName = finding.fileName || finding.file || targetArchive;
    const lineNum = finding.lineStart || finding.line || 1;
    const issueType = finding.issueType || finding.category || 'Vulnerability';
    const title = finding.title ? `${finding.title}` : `Finding #${index + 1}`;
    const explanation =
      finding.simpleExplanation ||
      finding.laymanExplanation?.description ||
      finding.whyVulnerable ||
      'Security vulnerability detected in source code.';
    const unsafeCode = (finding.vulnerableCode || finding.vulnerableSnippet || '').trim();
    const safeCode = (finding.solutionCode || finding.secureSnippet || '').trim();

    const explanationLines = wrapText(explanation, 88);
    const unsafeLines = unsafeCode ? wrapCodeLines(unsafeCode, 78) : [];
    const safeLines = safeCode ? wrapCodeLines(safeCode, 78) : [];

    // Estimate header + explanation height so header isn't orphaned at bottom of a page
    const headerPlusDescHeight = 52 + explanationLines.length * 13;
    pdf.ensureSpace(Math.min(headerPlusDescHeight + 40, 180));

    // Finding header bar
    const hdrH = 26;
    const hdrBottom = pdf.getY() - hdrH;
    pdf.drawRect(MARGIN_X, hdrBottom, CONTENT_WIDTH, hdrH, COLORS.slate100, COLORS.slate200, 0.75);
    pdf.drawRect(MARGIN_X, hdrBottom, 5, hdrH, sevStyle.color);

    // Severity pill
    pdf.drawRect(MARGIN_X + 12, hdrBottom + 5, 62, 16, sevStyle.bg, sevStyle.color, 0.75);
    pdf.drawText(sevStyle.label, MARGIN_X + 18, hdrBottom + 9.5, 'F2', 8, sevStyle.color);

    // File + Line + Type
    const locationText = truncateMiddle(`#${index + 1}  ${fileName}  (Line ${lineNum})`, 56);
    pdf.drawText(locationText, MARGIN_X + 82, hdrBottom + 9.5, 'F4', 9, COLORS.black);
    pdf.drawRightText(issueType.toUpperCase(), MARGIN_X + CONTENT_WIDTH - 10, hdrBottom + 9.5, 'F2', 8, COLORS.slate500);

    pdf.setY(hdrBottom - 12);

    // Optional Title & CWE if available
    if (finding.title || finding.cwe) {
      pdf.ensureSpace(18);
      const subMeta = [finding.title ? title : '', finding.cwe ? finding.cwe : ''].filter(Boolean).join('  |  ');
      const subLines = wrapText(subMeta, 88);
      for (const sLine of subLines) {
        pdf.ensureSpace(14);
        pdf.drawText(sLine, MARGIN_X + 8, pdf.getY() - 2, 'F2', 9, COLORS.slate700);
        pdf.setY(pdf.getY() - 13);
      }
      pdf.setY(pdf.getY() - 2);
    }

    // Explanation lines
    for (const eLine of explanationLines) {
      pdf.ensureSpace(14);
      pdf.drawText(eLine, MARGIN_X + 8, pdf.getY() - 2, 'F1', 9.2, COLORS.black);
      pdf.setY(pdf.getY() - 13);
    }
    pdf.setY(pdf.getY() - 6);

    // Render Unsafe Code Block (paginating cleanly if long)
    if (unsafeLines.length > 0) {
      pdf.ensureSpace(34);
      pdf.drawText('UNSAFE CODE SNIPPET:', MARGIN_X + 8, pdf.getY() - 2, 'F2', 8, COLORS.critical);
      pdf.setY(pdf.getY() - 12);

      const lineH = 11.5;
      let i = 0;
      while (i < unsafeLines.length) {
        const availableH = pdf.getY() - BOTTOM_Y - 12;
        const maxLinesFit = Math.max(1, Math.floor(availableH / lineH));
        const chunk = unsafeLines.slice(i, i + maxLinesFit);
        const boxH = chunk.length * lineH + 12;
        const boxBottom = pdf.getY() - boxH;

        pdf.drawRect(MARGIN_X + 8, boxBottom, CONTENT_WIDTH - 16, boxH, COLORS.criticalBg, COLORS.critical, 0.6);
        pdf.drawRect(MARGIN_X + 8, boxBottom, 3, boxH, COLORS.critical);

        let cy = pdf.getY() - 13;
        for (const cLine of chunk) {
          pdf.drawText(cLine, MARGIN_X + 18, cy, 'F3', 8.2, COLORS.black);
          cy -= lineH;
        }

        pdf.setY(boxBottom - 8);
        i += chunk.length;
        if (i < unsafeLines.length) {
          pdf.startNewPage();
        }
      }
    }

    // Render Recommended Safe Fix Block
    if (safeLines.length > 0) {
      pdf.ensureSpace(34);
      pdf.drawText('RECOMMENDED SECURE FIX:', MARGIN_X + 8, pdf.getY() - 2, 'F2', 8, COLORS.emerald);
      pdf.setY(pdf.getY() - 12);

      const lineH = 11.5;
      let i = 0;
      while (i < safeLines.length) {
        const availableH = pdf.getY() - BOTTOM_Y - 12;
        const maxLinesFit = Math.max(1, Math.floor(availableH / lineH));
        const chunk = safeLines.slice(i, i + maxLinesFit);
        const boxH = chunk.length * lineH + 12;
        const boxBottom = pdf.getY() - boxH;

        pdf.drawRect(MARGIN_X + 8, boxBottom, CONTENT_WIDTH - 16, boxH, COLORS.emeraldBg, COLORS.emerald, 0.6);
        pdf.drawRect(MARGIN_X + 8, boxBottom, 3, boxH, COLORS.emerald);

        let cy = pdf.getY() - 13;
        for (const cLine of chunk) {
          pdf.drawText(cLine, MARGIN_X + 18, cy, 'F3', 8.2, COLORS.black);
          cy -= lineH;
        }

        pdf.setY(boxBottom - 10);
        i += chunk.length;
        if (i < safeLines.length) {
          pdf.startNewPage();
        }
      }
    }

    // Separator spacing between findings
    pdf.setY(pdf.getY() - 8);
  });

  return pdf.buildBytes();
}

export function downloadAuditReportPdf(data: AuditReportDataInput): string {
  const bytes = generateAuditReportPdfBytes(data);
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
  const rawName = (data.fileName || data.filename || 'codebase').replace(/[^a-zA-Z0-9._-]+/g, '_');
  const fileName = `VibeShield_Security_Report_${rawName}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return fileName;
}
