// final-report.md → Word(.docx). 실행: NODE_PATH=<docx 설치 경로>/node_modules node docs/report/build_docx.js
// 마크다운의 일부 문법만 쓴다: 제목(# ## ###), 문단, 목록(- 1.), 인용(>), 표(|), 그림(![설명](경로)), **굵게** *기울임* `코드`.
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, ImageRun, Footer, PageNumber, LevelFormat, BorderStyle,
} = require("docx");

const DIR = __dirname;
const SRC = path.join(DIR, "final-report.md");
const OUT = path.join(DIR, "RootCause_Stream_최종보고서.docx");
const FONT = process.env.REPORT_FONT || "Malgun Gothic";   // 맥 Pages 로 배치만 확인할 때는 "Apple SD Gothic Neo"
const FONTS = { ascii: FONT, eastAsia: FONT, hAnsi: FONT, cs: FONT };
const BODY_SIZE = 21;              // 10.5pt
const NAVY = "1F4E79", MUTED = "6F6F6F", RULE = "C9CED6", BAND = "F0F4F8";
const CONTENT_W = 9071;            // A4 폭 11906 - 좌우 여백 1417×2 (DXA)
const CONTENT_PX = 605;            // 같은 폭을 96dpi 픽셀로 (16cm)

function runs(text, opts = {}) {
  // **굵게**, *기울임*, `코드` 를 TextRun 으로. 글꼴·크기는 모든 글자에 직접 지정한다
  // (문서 기본값만 두면 Pages 등에서 크기가 다르게 적용된다).
  const base = { font: FONTS, size: BODY_SIZE, ...opts };
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else if (t.startsWith("`")) out.push(new TextRun({ text: t.slice(1, -1), ...base, font: { ascii: "Consolas", hAnsi: "Consolas", eastAsia: FONT }, size: base.size - 2 }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...base }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}

function table(lines) {
  const rows = lines.filter((l, i) => i !== 1).map(l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim()));
  const align = lines[1].trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim().endsWith(":") ? AlignmentType.RIGHT : AlignmentType.LEFT);
  const n = rows[0].length;
  // 열 폭: 열마다 가장 긴 글자 수에 비례 (최소 8%)
  const len = Array.from({ length: n }, (_, j) => Math.max(...rows.map(r => (r[j] || "").replace(/\*\*|`/g, "").length), 4));
  const tot = len.reduce((a, b) => a + b, 0);
  let w = len.map(x => Math.max(Math.round(CONTENT_W * x / tot), Math.round(CONTENT_W * 0.08)));
  const scale = CONTENT_W / w.reduce((a, b) => a + b, 0);
  w = w.map(x => Math.floor(x * scale));
  w[n - 1] += CONTENT_W - w.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: w,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: i === 0,
      children: r.map((c, j) => new TableCell({
        width: { size: w[j], type: WidthType.DXA },
        shading: i === 0 ? { type: ShadingType.CLEAR, color: "auto", fill: BAND } : undefined,
        margins: { top: 60, bottom: 60, left: 90, right: 90 },
        borders: { top: i === 0 ? { style: BorderStyle.SINGLE, size: 8, color: NAVY } : none, bottom: border, left: none, right: none },
        children: [new Paragraph({
          alignment: align[j], spacing: { before: 0, after: 0, line: 276 },
          children: runs(c, { size: 18, bold: i === 0 ? true : undefined, color: i === 0 ? NAVY : undefined }),
        })],
      })),
    })),
  });
}

function image(caption, rel) {
  const file = path.join(DIR, rel);
  const buf = fs.readFileSync(file);
  // PNG 크기 읽기 (IHDR)
  const wpx = buf.readUInt32BE(16), hpx = buf.readUInt32BE(20);
  const width = CONTENT_PX, height = Math.round(CONTENT_PX * hpx / wpx);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 160, after: 60 }, keepNext: true,
      children: [new ImageRun({ type: "png", data: buf, transformation: { width, height } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 200 },
      children: runs(caption, { size: 18, color: MUTED }) }),
  ];
}

function build() {
  const lines = fs.readFileSync(SRC, "utf8").split("\n");
  const body = [];
  let listInstance = 0, inNumbered = false, i = 0, seenH2 = false;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { inNumbered = false; i++; continue; }
    if (l.startsWith("# ")) {
      body.push(new Paragraph({ heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, children: runs(l.slice(2), { size: 34, bold: true, color: NAVY }) }));
      i++; continue;
    }
    if (!seenH2 && !l.startsWith("#")) {      // 제목 아래 부제 줄
      body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: runs(l, { size: 20, color: MUTED }) }));
      i++; continue;
    }
    if (l.startsWith("## ")) {
      seenH2 = true;
      body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: runs(l.slice(3), { size: 28, bold: true, color: NAVY }) }));
      i++; continue;
    }
    if (l.startsWith("### ")) {
      body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs(l.slice(4), { size: 23, bold: true, color: "2D2D2D" }) }));
      i++; continue;
    }
    const img = l.match(/^!\[(.*)\]\((.*)\)$/);
    if (img) { body.push(...image(img[1], img[2])); i++; continue; }
    if (l.startsWith("|")) {
      const block = [];
      while (i < lines.length && lines[i].startsWith("|")) block.push(lines[i++]);
      body.push(table(block));
      body.push(new Paragraph({ spacing: { before: 0, after: 120 }, children: [] }));
      continue;
    }
    if (l.startsWith("> ")) {
      body.push(new Paragraph({
        indent: { left: 400 }, spacing: { before: 120, after: 160 },
        border: { left: { style: BorderStyle.SINGLE, size: 18, color: NAVY, space: 10 } },
        children: runs(l.slice(2), { color: NAVY, bold: true }),
      }));
      i++; continue;
    }
    if (l.startsWith("- ")) { body.push(new Paragraph({ numbering: { reference: "bullet", level: 0 }, children: runs(l.slice(2)) })); i++; continue; }
    const num = l.match(/^\d+\. (.*)$/);
    if (num) {
      if (!inNumbered) { listInstance++; inNumbered = true; }
      body.push(new Paragraph({ numbering: { reference: "num", level: 0, instance: listInstance }, children: runs(num[1]) }));
      i++; continue;
    }
    body.push(new Paragraph({ children: runs(l) }));
    i++;
  }

  const doc = new Document({
    creator: "RootCause Stream",
    title: "RootCause Stream 최종 보고서",
    styles: {
      default: { document: { run: { font: FONTS, size: BODY_SIZE },
                             paragraph: { spacing: { line: 312, after: 120 } } } },
      paragraphStyles: [
        { id: "Normal", name: "Normal", run: { font: FONT, size: BODY_SIZE }, paragraph: { spacing: { line: 312, after: 120 } } },
        { id: "Title", name: "Title", basedOn: "Normal", next: "Normal",
          run: { font: FONT, size: 34, bold: true, color: NAVY }, paragraph: { spacing: { before: 0, after: 160 }, keepNext: true } },
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { font: FONT, size: 28, bold: true, color: NAVY }, paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, outlineLevel: 0 } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { font: FONT, size: 23, bold: true, color: "2D2D2D" }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
      ],
    },
    numbering: { config: [
      { reference: "bullet", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 400, hanging: 260 } } } }] },
      { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 420, hanging: 320 } } } }] },
    ] },
    sections: [{
      properties: { page: { margin: { top: 1417, bottom: 1417, left: 1417, right: 1417 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: MUTED })] })] }) },
      children: body,
    }],
  });
  return Packer.toBuffer(doc).then(b => { fs.writeFileSync(OUT, b); console.log("→", OUT); });
}

build();
