/* 반반(BANBAN) V2 — 의존성 0개 엑셀(.xlsx) 생성기
   ─────────────────────────────────────────────────────────────
   · 외부 라이브러리/CDN 없이 브라우저에서 바로 실제 Excel 통합 문서(OOXML)를 만든다.
   · ZIP은 무압축(Store) + CRC32, 문자열은 inlineStr(UTF-8) — 한글이 그대로 보존된다.
   · 쓰는 법:
       BANBAN_XLSX.download('파일명.xlsx', [
         { name: '요약', cols: [14, 40], rows: [['구분','값'], ['총 PV', 123]] }
       ]);
     rows 의 셀은 string / number / { v: 값, s: 스타일번호 } 이다.
       스타일: 0 기본 · 1 굵게 · 2 머리글(굵게·회색바탕·가운데) · 3 소수 1자리 · 4 날짜/일시(가운데)
   · 시트 이름은 Excel 규칙(31자, []:*?/\ 금지)에 맞춰 자동으로 다듬는다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  /* ── CRC32 ── */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* ── UTF-8 ── */
  function utf8(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    var s = unescape(encodeURIComponent(str)), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /* ── XML 이스케이프(제어문자 제거 — Excel이 거부하는 문자) ── */
  function xesc(v) {
    return String(v == null ? '' : v)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  /* ── ZIP(Store) ── */
  function dosTime(d) {
    var time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() / 2) & 31);
    var date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    return { time: time, date: date };
  }
  function u16(n) { return [n & 0xFF, (n >>> 8) & 0xFF]; }
  function u32(n) { return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; }

  function zip(files) {
    var dt = dosTime(new Date());
    var locals = [], centrals = [], offset = 0;
    files.forEach(function (f) {
      var name = utf8(f.name);
      var data = (f.data instanceof Uint8Array) ? f.data : utf8(String(f.data));
      var crc = crc32(data);
      var local = [].concat(
        u32(0x04034B50), u16(20), u16(0x0800), u16(0), u16(dt.time), u16(dt.date),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0)
      );
      locals.push(new Uint8Array(local), name, data);
      var central = [].concat(
        u32(0x02014B50), u16(20), u16(20), u16(0x0800), u16(0), u16(dt.time), u16(dt.date),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0),
        u16(0), u16(0), u32(0), u32(offset)
      );
      centrals.push(new Uint8Array(central), name);
      offset += local.length + name.length + data.length;
    });
    var cdSize = centrals.reduce(function (a, p) { return a + p.length; }, 0);
    var eocd = new Uint8Array([].concat(
      u32(0x06054B50), u16(0), u16(0), u16(files.length), u16(files.length),
      u32(cdSize), u32(offset), u16(0)
    ));
    var all = locals.concat(centrals).concat([eocd]);
    var total = all.reduce(function (a, p) { return a + p.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }

  /* ── 셀 주소 ── */
  function colName(i) {
    var s = '';
    i = i + 1;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  var STYLES_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="3">' +
      '<font><sz val="11"/><name val="맑은 고딕"/><family val="2"/></font>' +
      '<font><b/><sz val="11"/><name val="맑은 고딕"/><family val="2"/></font>' +
      '<font><b/><sz val="12"/><name val="맑은 고딕"/><family val="2"/></font>' +
    '</fonts>' +
    '<fills count="3">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFEDEAE2"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
      '<border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left/><right/><top/><bottom style="thin"><color rgb="FFB9B2A4"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="6">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  function cellXml(ref, cell) {
    if (cell === null || cell === undefined || cell === '') return '';
    var s = 0, v = cell;
    if (typeof cell === 'object') { v = cell.v; s = cell.s || 0; if (v === null || v === undefined || v === '') return ''; }
    if (typeof v === 'number' && isFinite(v)) {
      if (!s || s === 2) s = (s === 2) ? 2 : 0;
      return '<c r="' + ref + '"' + (s ? ' s="' + s + '"' : '') + '><v>' + v + '</v></c>';
    }
    if (typeof v === 'boolean') v = v ? 'TRUE' : 'FALSE';
    var text = String(v).replace(/\r\n?/g, '\n');
    return '<c r="' + ref + '"' + (s ? ' s="' + s + '"' : '') + ' t="inlineStr"><is><t xml:space="preserve">' +
      xesc(text) + '</t></is></c>';
  }

  function sheetXml(sheet) {
    var rows = sheet.rows || [];
    var cols = sheet.cols || [];
    var freeze = sheet.freeze === false ? null : 1;
    var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/></sheetPr>';
    xml += '<sheetViews><sheetView workbookViewId="0"' + (freeze ? ' tabSelected="0"' : '') + '>' +
      (freeze ? '<pane ySplit="' + freeze + '" topLeftCell="A' + (freeze + 1) + '" activePane="bottomLeft" state="frozen"/>' +
        '<selection pane="bottomLeft" activeCell="A' + (freeze + 1) + '" sqref="A' + (freeze + 1) + '"/>' : '') +
      '</sheetView></sheetViews>';
    xml += '<sheetFormatPr defaultRowHeight="18"/>';
    if (cols.length) {
      xml += '<cols>' + cols.map(function (w, i) {
        var width = (typeof w === 'object' ? w.w : w) || 12;
        return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + width + '" customWidth="1"/>';
      }).join('') + '</cols>';
    }
    xml += '<sheetData>';
    rows.forEach(function (row, ri) {
      var cells = Array.isArray(row) ? row : (row.cells || []);
      var r = ri + 1;
      var body = cells.map(function (cell, ci) {
        if (cell === null || cell === undefined) return '';
        var s = 0, v = cell;
        if (typeof cell === 'object') { v = cell.v; s = cell.s || 0; }
        if (typeof v === 'string' && v === '') return '';
        return cellXml(colName(ci) + r, cell);
      }).join('');
      var ht = (Array.isArray(row) ? null : row.h) || 0;
      xml += '<row r="' + r + '"' + (ht ? ' ht="' + ht + '" customHeight="1"' : '') + '>' + body + '</row>';
    });
    xml += '</sheetData>';
    if (sheet.merges && sheet.merges.length) {
      xml += '<mergeCells count="' + sheet.merges.length + '">' +
        sheet.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>';
    }
    xml += '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
      '</worksheet>';
    return xml;
  }

  function safeName(name, i, used) {
    var n = String(name || ('시트' + (i + 1))).replace(/[\[\]\:\*\?\/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31);
    if (!n) n = '시트' + (i + 1);
    var base = n, k = 2;
    while (used[n.toLowerCase()]) { n = base.slice(0, 28) + ' ' + (k++); }
    used[n.toLowerCase()] = 1;
    return n;
  }

  /* sheets: [{ name, cols:[w..], rows:[[cell..]], freeze:1, merges:['A1:C1'] }] */
  function build(sheets) {
    sheets = (sheets || []).filter(Boolean);
    if (!sheets.length) sheets = [{ name: '시트1', rows: [['데이터 없음']] }];
    var used = {};
    var names = sheets.map(function (s, i) { return safeName(s.name, i, used); });
    var now = new Date();
    var files = [];

    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      sheets.map(function (s, i) {
        return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }).join('') +
      '</Types>';

    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>';

    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<workbookPr/>' +
      '<sheets>' + names.map(function (n, i) {
        return '<sheet name="' + xesc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
      }).join('') + '</sheets>' +
      '</workbook>';

    var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      names.map(function (n, i) {
        return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
      }).join('') +
      '<Relationship Id="rId' + (names.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    var stamp = now.getUTCFullYear() + '-' + ('0' + (now.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + now.getUTCDate()).slice(-2) +
      'T' + ('0' + now.getUTCHours()).slice(-2) + ':' + ('0' + now.getUTCMinutes()).slice(-2) + ':' + ('0' + now.getUTCSeconds()).slice(-2) + 'Z';
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>반반 BANBAN 통계 보고서</dc:title>' +
      '<dc:creator>반반(BANBAN) 어드민</dc:creator>' +
      '<cp:lastModifiedBy>반반(BANBAN) 어드민</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + stamp + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + stamp + '</dcterms:modified>' +
      '</cp:coreProperties>';
    var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
      '<Application>반반 BANBAN Admin</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop>' +
      '<HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>워크시트</vt:lpstr></vt:variant>' +
      '<vt:variant><vt:i4>' + sheets.length + '</vt:i4></vt:variant></vt:vector></HeadingPairs>' +
      '<TitlesOfParts><vt:vector size="' + sheets.length + '" baseType="lpstr">' +
      names.map(function (n) { return '<vt:lpstr>' + xesc(n) + '</vt:lpstr>'; }).join('') + '</vt:vector></TitlesOfParts>' +
      '</Properties>';

    files.push({ name: '[Content_Types].xml', data: ct });
    files.push({ name: '_rels/.rels', data: rels });
    files.push({ name: 'docProps/core.xml', data: core });
    files.push({ name: 'docProps/app.xml', data: app });
    files.push({ name: 'xl/workbook.xml', data: wb });
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: wbRels });
    files.push({ name: 'xl/styles.xml', data: STYLES_XML });
    sheets.forEach(function (s, i) {
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheetXml(s) });
    });

    return new Blob([zip(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function download(filename, sheets) {
    var blob = build(sheets);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'banban-stats.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return blob;
  }

  window.BANBAN_XLSX = { build: build, download: download, _crc32: crc32, _zip: zip };
})();
