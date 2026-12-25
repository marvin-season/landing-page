import { chapterTitle, isTxtChapterHeading, type Novel } from "./model";

function formatChapterHeading(title: string, index: number) {
  const cleaned = title.replace(/[\r\n]+/g, " ").trim();
  if (isTxtChapterHeading(cleaned)) return cleaned;
  const num = chapterTitle(index);
  return cleaned ? `${num} ${cleaned}` : num;
}

export function exportNovelMarkdown(novel: Novel): string {
  const title = novel.title.trim() || "未命名小说";
  const sections = novel.chapters.map((chapter, index) => {
    const heading = formatChapterHeading(chapter.title, index);
    return `## ${heading}\n\n${chapter.text.trim()}`;
  });
  return `# ${title}\n\n${sections.join("\n\n")}\n`;
}

function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function chapterParagraphsXhtml(text: string) {
  const paragraphs = text
    .replace(/\r\n?/g, "\n")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!paragraphs.length) return "<p>&#160;</p>";
  return paragraphs.map((p) => `<p>${escapeXml(p)}</p>`).join("\n");
}

// Standard CRC32 table for uncompressed (STORE) ZIP archives.
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

type ZipEntry = { name: string; content: Uint8Array };

function buildStoredZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.content;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true); // Local file header signature
    localView.setUint16(4, 20, true); // Version needed
    localView.setUint16(6, 0x0800, true); // UTF-8 filename flag
    localView.setUint16(8, 0, true); // Compression method: STORE
    localView.setUint16(10, 0, true); // Mod time
    localView.setUint16(12, 0, true); // Mod date
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true); // Central directory signature
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + data.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);
  endView.setUint32(0, 0x06054b50, true); // End of central directory signature
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  endView.setUint16(20, 0, true);

  const totalLength = offset + centralSize + endRecord.length;
  const archive = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of localParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  archive.set(endRecord, cursor);
  return archive;
}

export function exportNovelEpubBytes(novel: Novel): Uint8Array {
  const encoder = new TextEncoder();
  const title = novel.title.trim() || "未命名小说";
  const escapedTitle = escapeXml(title);
  const bookId = `urn:uuid:${crypto.randomUUID()}`;
  const modified = `${new Date().toISOString().slice(0, 19)}Z`;

  const chapterFiles = novel.chapters.map((chapter, index) => {
    const fileName = `chapter-${String(index + 1).padStart(4, "0")}.xhtml`;
    const heading = formatChapterHeading(chapter.title, index);
    const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN" lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(heading)}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <h1>${escapeXml(heading)}</h1>
  ${chapterParagraphsXhtml(chapter.text)}
</body>
</html>`;
    return { id: `ch-${index + 1}`, fileName, heading, xhtml };
  });

  const navXhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN" lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapedTitle}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>目录</h1>
    <ol>
      ${chapterFiles.map((ch) => `<li><a href="${ch.fileName}">${escapeXml(ch.heading)}</a></li>`).join("\n      ")}
    </ol>
  </nav>
</body>
</html>`;

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="zh-CN">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${bookId}</dc:identifier>
    <dc:title>${escapedTitle}</dc:title>
    <dc:language>zh-CN</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    <item id="css" href="style.css" media-type="text/css" />
    ${chapterFiles.map((ch) => `<item id="${ch.id}" href="${ch.fileName}" media-type="application/xhtml+xml" />`).join("\n    ")}
  </manifest>
  <spine>
    ${chapterFiles.map((ch) => `<itemref idref="${ch.id}" />`).join("\n    ")}
  </spine>
</package>`;

  const containerXml = `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`;

  const css = `body { font-family: serif; line-height: 1.85; margin: 1.2em; }
h1 { font-size: 1.4em; margin-bottom: 1em; }
p { text-indent: 2em; margin: 0.6em 0; }`;

  // Per EPUB spec, mimetype MUST be the first entry and uncompressed (STORE).
  const entries: ZipEntry[] = [
    { name: "mimetype", content: encoder.encode("application/epub+zip") },
    { name: "META-INF/container.xml", content: encoder.encode(containerXml) },
    { name: "OEBPS/content.opf", content: encoder.encode(opf) },
    { name: "OEBPS/nav.xhtml", content: encoder.encode(navXhtml) },
    { name: "OEBPS/style.css", content: encoder.encode(css) },
    ...chapterFiles.map((ch) => ({
      name: `OEBPS/${ch.fileName}`,
      content: encoder.encode(ch.xhtml),
    })),
  ];

  return buildStoredZip(entries);
}

export function exportNovelEpubBlob(novel: Novel): Blob {
  const bytes = exportNovelEpubBytes(novel);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "application/epub+zip" });
}
