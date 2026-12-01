// Geração de arquivos para download: CSV e Excel (.xlsx).
// Tudo no navegador, sem biblioteca e sem enviar dados a terceiros.
//
//   baixar({ nome, formato: 'csv'|'xlsx', colunas: [{ rotulo }], linhas: [[v1, v2, ...]] })
//
// Valores: number, string, boolean, Date ou null.

// ─── Conversão de texto da tela para número ────────────────────────────
// "2.355" → 2355 · "16,94" → 16.94 · "75,3%" → 0.753 · "+238" / "−4" → 238 / -4
export function paraNumero(v) {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return v;
  const s = v.trim().replace(/−/g, '-');
  const m = s.match(/^([+-]?)(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?(%?)$/);
  if (!m) return v;
  const n = Number(`${m[1]}${m[2].replace(/\./g, '')}.${m[3] || '0'}`);
  // porcentagem vira { pct }: número com formato % no Excel, "22,3%" no CSV
  return m[4] ? { pct: n / 100 } : n;
}

// ─── CSV (padrão Excel Brasil: ; como separador, vírgula decimal, BOM) ─
function celulaCsv(v) {
  if (v == null) return '';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (v instanceof Date) return v.toLocaleDateString('pt-BR');
  if (typeof v === 'object' && 'pct' in v) return `${(v.pct * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  if (typeof v === 'number') return String(v).replace('.', ',');
  const s = String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function gerarCsv(colunas, linhas) {
  const cab = colunas.map((c) => celulaCsv(c.rotulo)).join(';');
  const corpo = linhas.map((l) => l.map(celulaCsv).join(';')).join('\r\n');
  return new Blob(['﻿', cab, '\r\n', corpo], { type: 'text/csv;charset=utf-8' });
}

// ─── XLSX (Office Open XML mínimo, zip sem compressão) ─────────────────
const xmlEsc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))
  // remove caracteres de controle que o XML não aceita
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

function letraColuna(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

// Datas do Excel: dias desde 1899-12-30.
const serialExcel = (d) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000;

function celulaXlsx(v, ref) {
  if (v == null || v === '') return '';
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
  if (typeof v === 'boolean') return `<c r="${ref}" t="b"><v>${v ? 1 : 0}</v></c>`;
  if (v instanceof Date) return `<c r="${ref}" s="2"><v>${serialExcel(v)}</v></c>`;
  if (typeof v === 'object' && 'pct' in v) return `<c r="${ref}" s="3"><v>${v.pct}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
}

function planilha(colunas, linhas) {
  const ultima = letraColuna(colunas.length - 1);
  // largura de cada coluna pelo maior texto (limitada)
  const larguras = colunas.map((c, i) => Math.min(60, Math.max(
    String(c.rotulo).length + 2,
    ...linhas.slice(0, 500).map((l) => (l[i] == null ? 0
      : String(l[i] instanceof Date ? '00/00/0000' : l[i]?.pct != null ? '00,00%' : l[i]).length + 1)),
  )));
  const cab = `<row r="1">${colunas.map((c, i) => `<c r="${letraColuna(i)}1" t="inlineStr" s="1"><is><t>${xmlEsc(c.rotulo)}</t></is></c>`).join('')}</row>`;
  const corpo = linhas.map((l, r) => `<row r="${r + 2}">${l.map((v, i) => celulaXlsx(v, `${letraColuna(i)}${r + 2}`)).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${cab}${corpo}</sheetData>
<autoFilter ref="A1:${ultima}${linhas.length + 1}"/>
</worksheet>`;
}

const ARQUIVOS_FIXOS = (nomeAba) => ({
  '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
  '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${xmlEsc(nomeAba)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
  'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  // estilo 1 = cabeçalho em negrito com fundo; 2 = data dd/mm/aaaa; 3 = porcentagem
  'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4FA3"/></patternFill></fill></fills>
<borders count="1"><border/></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="10" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`,
});

// CRC-32 (necessário no formato zip)
const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function zip(arquivos) {
  const enc = new TextEncoder();
  const partes = [];
  const central = [];
  let offset = 0;
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const nomeB = enc.encode(nome);
    const dados = enc.encode(conteudo);
    const crc = crc32(dados);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // nomes em UTF-8
    local.setUint16(8, 0, true);      // sem compressão
    local.setUint32(14, crc, true);
    local.setUint32(18, dados.length, true);
    local.setUint32(22, dados.length, true);
    local.setUint16(26, nomeB.length, true);
    partes.push(local, nomeB, dados);

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, dados.length, true);
    cd.setUint32(24, dados.length, true);
    cd.setUint16(28, nomeB.length, true);
    cd.setUint32(42, offset, true);
    central.push(cd, nomeB);
    offset += 30 + nomeB.length + dados.length;
  }
  const tamCentral = central.reduce((s, p) => s + p.byteLength, 0);
  const fim = new DataView(new ArrayBuffer(22));
  const n = Object.keys(arquivos).length;
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, n, true);
  fim.setUint16(10, n, true);
  fim.setUint32(12, tamCentral, true);
  fim.setUint32(16, offset, true);
  return new Blob([...partes, ...central, fim], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function gerarXlsx(colunas, linhas, nomeAba) {
  return zip({ ...ARQUIVOS_FIXOS(nomeAba), 'xl/worksheets/sheet1.xml': planilha(colunas, linhas) });
}

// ─── Download ──────────────────────────────────────────────────────────
export function baixarBlob(blob, nomeArquivo) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const limparNome = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

export function baixar({ nome, formato, colunas, linhas }) {
  const hoje = new Date();
  const carimbo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const base = `portfolio_${limparNome(nome)}_${carimbo}`;
  if (formato === 'xlsx') {
    // nome da aba: até 31 caracteres e sem : \ / ? * [ ]
    const aba = String(nome).replace(/[:\\/?*[\]]/g, ' ').slice(0, 31) || 'Dados';
    baixarBlob(gerarXlsx(colunas, linhas, aba), `${base}.xlsx`);
  } else {
    baixarBlob(gerarCsv(colunas, linhas), `${base}.csv`);
  }
}
