import { strToU8, strFromU8, zipSync, unzipSync } from 'fflate';

// ---------- WAV (16-bit PCM) ----------
export function encodeWav(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numCh = Math.max(1, Math.min(2, channels.length));
  const len = channels[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = numCh * bytesPerSample;
  const dataSize = len * blockAlign;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < len; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch]?.[i] ?? channels[0][i] ?? 0));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Uint8Array(buf);
}

// ---------- BMP (24-bit uncompressed) ----------
export function encodeBmp(img: ImageData): Uint8Array {
  const { width: w, height: h, data } = img;
  const rowSize = Math.floor((24 * w + 31) / 32) * 4;
  const pixelArraySize = rowSize * h;
  const fileSize = 54 + pixelArraySize;
  const out = new Uint8Array(fileSize);
  const dv = new DataView(out.buffer);
  out[0] = 0x42; // B
  out[1] = 0x4d; // M
  dv.setUint32(2, fileSize, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true); // BITMAPINFOHEADER
  dv.setInt32(18, w, true);
  dv.setInt32(22, h, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  dv.setUint32(30, 0, true); // BI_RGB
  dv.setUint32(34, pixelArraySize, true);
  dv.setInt32(38, 2835, true); // 72 DPI
  dv.setInt32(42, 2835, true);
  for (let y = 0; y < h; y++) {
    const srcY = h - 1 - y;
    let dst = 54 + y * rowSize;
    for (let x = 0; x < w; x++) {
      const idx = (srcY * w + x) * 4;
      out[dst++] = data[idx + 2];
      out[dst++] = data[idx + 1];
      out[dst++] = data[idx];
    }
  }
  return out;
}

// ---------- TIFF (uncompressed RGB baseline, little-endian) ----------
export function encodeTiff(img: ImageData): Uint8Array {
  const { width: w, height: h, data } = img;
  const nTags = 12;
  const ifdOffset = 8;
  const ifdSize = 2 + nTags * 12 + 4;
  const valuesOffset = ifdOffset + ifdSize; // 158
  // BitsPerSample (6 bytes) at 158..164, XRes (8 bytes) at 164..172, YRes (8 bytes) at 172..180
  const pixelOffset = valuesOffset + 6 + 8 + 8; // 180
  const pixelBytes = w * h * 3;
  const out = new Uint8Array(pixelOffset + pixelBytes);
  const dv = new DataView(out.buffer);

  out[0] = 0x49;
  out[1] = 0x49;
  dv.setUint16(2, 42, true);
  dv.setUint32(4, ifdOffset, true);

  dv.setUint16(ifdOffset, nTags, true);
  const tags: [number, number, number, number][] = [
    // tag, type (3=SHORT,4=LONG,5=RATIONAL), count, value/offset
    [256, 4, 1, w],
    [257, 4, 1, h],
    [258, 3, 3, valuesOffset],
    [259, 3, 1, 1], // Compression = none
    [262, 3, 1, 2], // Photometric = RGB
    [273, 4, 1, pixelOffset],
    [277, 3, 1, 3], // SamplesPerPixel
    [278, 4, 1, h], // RowsPerStrip
    [279, 4, 1, pixelBytes],
    [282, 5, 1, valuesOffset + 6],
    [283, 5, 1, valuesOffset + 14],
    [296, 3, 1, 2], // ResolutionUnit = inch
  ];
  let pos = ifdOffset + 2;
  for (const [tag, type, count, val] of tags) {
    dv.setUint16(pos, tag, true);
    dv.setUint16(pos + 2, type, true);
    dv.setUint32(pos + 4, count, true);
    if (type === 3 && count === 1) {
      dv.setUint16(pos + 8, val, true);
      dv.setUint16(pos + 10, 0, true);
    } else {
      dv.setUint32(pos + 8, val, true);
    }
    pos += 12;
  }
  dv.setUint32(pos, 0, true); // next IFD = none
  // BitsPerSample values
  dv.setUint16(valuesOffset, 8, true);
  dv.setUint16(valuesOffset + 2, 8, true);
  dv.setUint16(valuesOffset + 4, 8, true);
  // X & Y resolution = 72/1
  dv.setUint32(valuesOffset + 6, 72, true);
  dv.setUint32(valuesOffset + 10, 1, true);
  dv.setUint32(valuesOffset + 14, 72, true);
  dv.setUint32(valuesOffset + 18, 1, true);

  let dst = pixelOffset;
  for (let i = 0; i < w * h; i++) {
    out[dst++] = data[i * 4];
    out[dst++] = data[i * 4 + 1];
    out[dst++] = data[i * 4 + 2];
  }
  return out;
}

// ---------- ICO (PNG-compressed icon, standard on Windows & macOS) ----------
export function encodeIco(pngBytes: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(22 + pngBytes.length);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true); // icon type
  dv.setUint16(4, 1, true); // 1 image
  out[6] = width >= 256 ? 0 : width;
  out[7] = height >= 256 ? 0 : height;
  out[8] = 0;
  out[9] = 0;
  dv.setUint16(10, 1, true);
  dv.setUint16(12, 32, true);
  dv.setUint32(14, pngBytes.length, true);
  dv.setUint32(18, 22, true);
  out.set(pngBytes, 22);
  return out;
}

// ---------- POSIX ustar ----------
function writeOctal(target: Uint8Array, offset: number, length: number, value: number) {
  const s = Math.floor(value).toString(8).padStart(length - 1, '0') + '\0';
  for (let i = 0; i < length; i++) target[offset + i] = i < s.length ? s.charCodeAt(i) : 0x20;
}

export function buildTar(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const blocks: Uint8Array[] = [];
  const now = Math.floor(Date.now() / 1000);
  for (const f of files) {
    const header = new Uint8Array(512);
    const enc = new TextEncoder();
    const nameBytes = enc.encode(f.name.slice(0, 100));
    header.set(nameBytes.subarray(0, 100), 0);
    writeOctal(header, 100, 8, 0o644);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, f.data.length);
    writeOctal(header, 136, 12, now);
    for (let i = 148; i < 156; i++) header[i] = 0x20;
    header[156] = '0'.charCodeAt(0); // regular file
    const ustar = enc.encode('ustar');
    header.set(ustar, 257);
    header[263] = 0x30; // '0'
    header[264] = 0x30; // '0'
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += header[i];
    const cs = sum.toString(8).padStart(6, '0') + '\0 ';
    for (let i = 0; i < 8; i++) header[148 + i] = cs.charCodeAt(i);

    blocks.push(header);
    const paddedLen = Math.ceil(f.data.length / 512) * 512;
    const body = new Uint8Array(paddedLen);
    body.set(f.data, 0);
    blocks.push(body);
  }
  blocks.push(new Uint8Array(1024));
  const total = blocks.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const b of blocks) {
    out.set(b, off);
    off += b.length;
  }
  return out;
}

export function parseTar(bytes: Uint8Array): { name: string; data: Uint8Array }[] {
  const out: { name: string; data: Uint8Array }[] = [];
  let pos = 0;
  while (pos + 512 <= bytes.length) {
    const header = bytes.subarray(pos, pos + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;
    let nameEnd = 0;
    while (nameEnd < 100 && header[nameEnd] !== 0) nameEnd++;
    const name = strFromU8(header.subarray(0, nameEnd));
    let sizeStr = '';
    for (let i = 124; i < 136; i++) {
      const c = header[i];
      if (c === 0 || c === 0x20) continue;
      sizeStr += String.fromCharCode(c);
    }
    const size = parseInt(sizeStr.trim(), 8) || 0;
    const typeFlag = header[156];
    const dataStart = pos + 512;
    if (typeFlag === 0 || typeFlag === 48 /* '0' */) {
      if (name) out.push({ name, data: bytes.slice(dataStart, dataStart + size) });
    }
    pos = dataStart + Math.ceil(size / 512) * 512;
  }
  return out;
}

// ---------- MOBI6 PalmDOC (spec-verified uncompressed MOBI writer + PalmDOC reader) ----------
function u32be(v: number): number[] {
  return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
}
function u16be(v: number): number[] {
  return [(v >>> 8) & 255, v & 255];
}

export function buildMobi(title: string, html: string, author = 'Beside Local Press'): Uint8Array {
  const enc = new TextEncoder();
  const safeHtml = html.includes('<html')
    ? html
    : `<html><head><meta charset="utf-8"/><title>${escapeXml(title)}</title></head><body>${html}</body></html>`;
  const textBytes = enc.encode(safeHtml);
  const textRecordSize = 4096;
  const textRecordCount = Math.max(1, Math.ceil(textBytes.length / textRecordSize));

  // EXTH header with author metadata (tag 100) & title (tag 503)
  const makeExthRec = (type: number, value: string): number[] => {
    const vb = Array.from(enc.encode(value));
    const len = 8 + vb.length;
    return [...u32be(type), ...u32be(len), ...vb];
  };
  const exthRecords = [...makeExthRec(100, author), ...makeExthRec(503, title)];
  const exthRawLen = 12 + exthRecords.length;
  const exthPaddedLen = Math.ceil(exthRawLen / 4) * 4;

  const mobiHeaderLen = 232;
  const exthOffsetInMobi = mobiHeaderLen; // relative to MOBI start, so Record0 offset = 16 + 232 = 248
  const exthLenInRecord0 = 16 + exthOffsetInMobi; // 248
  const afterExthRaw = 16 + exthOffsetInMobi + exthPaddedLen;
  const fullNameOffset = Math.ceil(afterExthRaw / 4) * 4;
  const titleBytes = enc.encode(title);
  const record0Len = fullNameOffset + titleBytes.length;

  const record0 = new Uint8Array(Math.ceil(record0Len / 4) * 4);
  // PalmDOC header (16 bytes)
  record0.set([...u16be(1), ...u16be(0), ...u32be(textBytes.length), ...u16be(textRecordCount), ...u16be(textRecordSize), ...u16be(0), ...u16be(0)], 0);

  // MOBI header starts at record 0 offset 16 (M+)
  const rec = record0;
  const put32 = (absOff: number, val: number) => {
    rec[absOff] = (val >>> 24) & 255;
    rec[absOff + 1] = (val >>> 16) & 255;
    rec[absOff + 2] = (val >>> 8) & 255;
    rec[absOff + 3] = val & 255;
  };
  const M = 16;
  rec.set([77, 79, 66, 73], M); // 'MOBI'
  put32(M + 4, mobiHeaderLen); // HeaderLength = 232
  put32(M + 8, 2); // MobiType = 2 (Mobipocket book)
  put32(M + 12, 65001); // TextEncoding = UTF-8
  put32(M + 16, 1000 + (textBytes.length % 60000)); // UniqueID
  put32(M + 20, 6); // FileVersion = 6 (MOBI6)
  for (let o = 24; o <= 60; o += 4) put32(M + o, 0xffffffff); // 10 index fields unused
  const eofRecordIndex = 1 + textRecordCount; // Record 1..N are text; EOF record after
  put32(M + 64, eofRecordIndex); // FirstNonBookIndex (M+64 -> record0 80)
  put32(M + 68, fullNameOffset); // FullNameOffset (record 0 abs offset!)
  put32(M + 72, titleBytes.length); // FullNameLength
  put32(M + 76, 9); // Locale (English)
  put32(M + 80, 9); // InputLanguage
  put32(M + 84, 9); // OutputLanguage
  put32(M + 88, 6); // MinVersion
  put32(M + 92, eofRecordIndex); // FirstImageIndex (no images)
  put32(M + 96, 0); // HuffmanRecordOffset
  put32(M + 100, 0); // HuffmanRecordCount
  put32(M + 104, 0); // HuffmanTableOffset
  put32(M + 108, 0); // HuffmanTableLength
  put32(M + 112, 0x40); // ExthFlags bit 6 -> EXTH present
  // M+116..147 zero (Unknown1)
  put32(M + 148, 0xffffffff); // DrmOffset = no DRM
  put32(M + 152, 0xffffffff); // DrmCount
  put32(M + 156, 0xffffffff); // DrmSize
  put32(M + 160, 0); // DrmFlags
  // M+164..175 zero (Unknown0)
  // M+176: FirstContentRecordNumber (uint16), M+178: LastContentRecordNumber (uint16)
  rec[M + 176] = 0;
  rec[M + 177] = 1;
  rec[M + 178] = (textRecordCount >>> 8) & 255;
  rec[M + 179] = textRecordCount & 255;
  put32(M + 180, 0); // Unknown6
  put32(M + 184, 0xffffffff); // FcisRecordIndex (none)
  put32(M + 188, 0); // FcisRecordCount
  put32(M + 192, 0xffffffff); // FlisRecordIndex
  put32(M + 196, 0); // FlisRecordCount
  put32(M + 200, 0); // Unknown7
  put32(M + 204, 0); // Unknown8
  put32(M + 208, 0xffffffff); // SrcsRecordIndex
  put32(M + 212, 0); // SrcsRecordCount
  put32(M + 216, 0); // Unknown9
  put32(M + 220, 0); // Unknown10
  put32(M + 224, 0); // ExtraRecordDataFlags = 0
  put32(M + 228, 0xffffffff); // IndxRecordOffset

  // EXTH block starting at record0[248]
  const EX = exthLenInRecord0;
  rec.set([69, 88, 84, 72], EX); // 'EXTH'
  put32(EX + 4, exthPaddedLen);
  put32(EX + 8, 2); // 2 metadata records
  rec.set(exthRecords, EX + 12);
  rec.set(titleBytes, fullNameOffset);

  // EOF record
  const eofRec = new Uint8Array([0xe9, 0x8e, 0x0d, 0x0a]);

  // Build text records (raw slices of textBytes)
  const records: Uint8Array[] = [record0];
  for (let i = 0; i < textRecordCount; i++) {
    records.push(textBytes.subarray(i * textRecordSize, (i + 1) * textRecordSize));
  }
  records.push(eofRec);

  // Assemble Palm Database (PDB)
  const headerSize = 78 + records.length * 8 + 2; // +2 gap after record list for alignment
  const offsets: number[] = [];
  let cursor = headerSize;
  for (const r of records) {
    if (cursor % 2 !== 0) cursor += 1;
    offsets.push(cursor);
    cursor += r.length;
  }
  const pdb = new Uint8Array(cursor);
  const pdv = new DataView(pdb.buffer);
  const nameB = enc.encode('Beside' + Math.random().toString(36).slice(2, 10));
  pdb.set(nameB.subarray(0, 31), 0);
  const nowPalm = Math.floor(Date.now() / 1000) + 2082844800;
  pdv.setUint32(40, nowPalm); // creationDate at 40
  pdv.setUint32(44, nowPalm); // modificationDate at 44
  pdb.set([66, 79, 79, 75], 64); // type 'BOOK' at offset 64
  pdb.set([77, 79, 66, 73], 68); // creator 'MOBI' at offset 68
  pdv.setUint32(72, records.length); // uniqueIDseed at 72
  pdv.setUint16(76, records.length); // numRecords at 76

  records.forEach((r, i) => {
    const entryOff = 78 + i * 8;
    pdv.setUint32(entryOff, offsets[i]);
    pdb[entryOff + 4] = 0x40; // record attribute
    pdb[entryOff + 5] = (i >>> 16) & 255;
    pdb[entryOff + 6] = (i >>> 8) & 255;
    pdb[entryOff + 7] = i & 255;
    pdb.set(r, offsets[i]);
  });
  return pdb;
}

// PalmDOC LZ77 decompression — bounded by maxOut so trailing raw bytes are ignored.
function palmDocDecompress(input: Uint8Array, maxOut: number): Uint8Array {
  const out = new Uint8Array(maxOut + 4096);
  let o = 0;
  let i = 0;
  while (i < input.length && o < maxOut) {
    const c = input[i++];
    if (c === 0 || (c >= 9 && c <= 0x7f)) {
      out[o++] = c;
    } else if (c >= 1 && c <= 8) {
      for (let n = 0; n < c && i < input.length && o < maxOut; n++) out[o++] = input[i++];
    } else if (c >= 0x80 && c <= 0xbf) {
      if (i >= input.length) break;
      const seq = (c << 8) | input[i++];
      const dist = (seq >> 3) & 0x7ff;
      const count = (seq & 7) + 3;
      if (dist === 0 || dist > o) continue;
      for (let n = 0; n < count && o < maxOut; n++) {
        out[o] = out[o - dist];
        o++;
      }
    } else {
      // 0xc0..0xff -> space + (c ^ 0x80)
      out[o++] = 0x20;
      out[o++] = c ^ 0x80;
    }
  }
  return out.slice(0, o);
}

export function extractMobi(bytes: Uint8Array): { title: string; html: string } | null {
  try {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 100) return null;
    const numRecords = dv.getUint16(76);
    if (numRecords < 3) return null;
    const offsets: number[] = [];
    for (let i = 0; i < numRecords; i++) offsets.push(dv.getUint32(78 + i * 8));
    offsets.push(bytes.length);

    const rec0Start = offsets[0];
    const rec0End = Math.min(offsets[1], bytes.length);
    const rec0 = bytes.subarray(rec0Start, rec0End);
    const compression = (rec0[0] << 8) | rec0[1];
    if (compression !== 1 && compression !== 2) return null; // HUFF/CDIC handled on desktop
    const textLength = (rec0[4] << 24) | (rec0[5] << 16) | (rec0[6] << 8) | rec0[7];
    const recCount = (rec0[8] << 8) | rec0[9];
    const encoding = (rec0[28] << 24) | (rec0[29] << 16) | (rec0[30] << 8) | rec0[31];
    let fullTitle = 'Imported book';
    const isMobi = rec0[16] === 77 && rec0[17] === 79 && rec0[18] === 66 && rec0[19] === 73;
    if (isMobi) {
      const nameOff = (rec0[84] << 24) | (rec0[85] << 16) | (rec0[86] << 8) | rec0[87];
      const nameLen = (rec0[88] << 24) | (rec0[89] << 16) | (rec0[90] << 8) | rec0[91];
      if (nameOff > 0 && nameLen > 0 && nameOff + nameLen <= rec0.length) {
        fullTitle = new TextDecoder('utf-8').decode(rec0.subarray(nameOff, nameOff + nameLen)).replace(/\0+$/, '');
      }
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    const safeCount = Math.min(recCount, numRecords - 1, 8192);
    for (let i = 1; i <= safeCount; i++) {
      const s = offsets[i];
      const e = offsets[i + 1] ?? bytes.length;
      if (s == null || e == null || s >= e || e > bytes.length) break;
      const raw = bytes.subarray(s, e);
      const remain = Math.max(0, textLength - total);
      if (remain <= 0) break;
      const part = compression === 1 ? raw.subarray(0, Math.min(raw.length, 4096, remain)) : palmDocDecompress(raw, Math.min(4096, remain));
      chunks.push(part);
      total += part.length;
    }
    const all = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      all.set(c.subarray(0, total - off), off);
      off += c.length;
      if (off >= total) break;
    }
    let html: string;
    try {
      html = new TextDecoder(encoding === 65001 ? 'utf-8' : 'windows-1252').decode(all);
    } catch {
      html = new TextDecoder('utf-8').decode(all);
    }
    // Drop trailing EOF marker artifacts if any
    html = html.replace(/\xE9\x8E|\u00e9\u017d/g, '');
    return { title: fullTitle, html };
  } catch {
    return null;
  }
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ---------- ODF packager (.odt and .odp via valid ODF zip, mimetype stored first uncompressed) ----------
export function packOdf(mimetype: string, contentXml: string, stylesXml?: string): Uint8Array {
  const entries: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {};
  entries['mimetype'] = [strToU8(mimetype), { level: 0 }];
  entries['META-INF/manifest.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${mimetype}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  ${stylesXml ? '<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>' : ''}
</manifest:manifest>`);
  entries['content.xml'] = strToU8(contentXml);
  if (stylesXml) entries['styles.xml'] = strToU8(stylesXml);
  return zipSync(entries, { level: 6 });
}

export function extractTextFromOdfXml(xmlStr: string): { text: string; images: string[] } {
  const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
  const paras: string[] = [];
  const allText = doc.getElementsByTagName('*');
  const lines: string[] = [];
  for (let i = 0; i < allText.length; i++) {
    const el = allText[i];
    const tag = el.localName || el.nodeName.replace(/^.*:/, '');
    if (tag === 'h' || tag === 'p') {
      // Skip nested p inside text boxes if already captured by parent loop? Collect leaf-most p/h
      if (el.parentElement && (el.parentElement.localName === 'p' || el.parentElement.localName === 'h')) continue;
      const txt = (el.textContent || '').trim();
      if (txt) lines.push(tag === 'h' ? `\n${txt}\n` : txt);
    }
  }
  void paras;
  const images: string[] = [];
  void images;
  return { text: lines.join('\n\n'), images };
}

export { zipSync, unzipSync };
