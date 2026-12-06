import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

export interface ExportColumn {
  key: string;
  header: string;
  align?: 'left' | 'right';
}

export interface ExportSummaryItem {
  label: string;
  value: string;
}

/**
 * Renders report onto a high-DPI HTML canvas using the browser's loaded Noto Sans Lao font
 * so Lao Unicode text appears sharply in PDF without missing-glyph boxes.
 */
function buildPdfDocument(
  shopName: string,
  title: string,
  dateLabel: string,
  summary: ExportSummaryItem[],
  columns: ExportColumn[],
  rows: Array<Record<string, string | number>>
): jsPDF {
  const pageWidth = 1240; // ~A4 portrait at 150 DPI
  const pageHeight = 1754;
  const margin = 64;
  const rowHeight = 46;
  const headerHeight = 250;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = doc.internal.pageSize.getWidth();
  const pdfH = doc.internal.pageSize.getHeight();

  const maxRowsFirstPage = Math.floor((pageHeight - headerHeight - margin - 60) / rowHeight);
  const maxRowsNextPage = Math.floor((pageHeight - 140 - margin - 60) / rowHeight);

  const chunks: Array<Array<Record<string, string | number>>> = [];
  if (rows.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(rows.slice(0, maxRowsFirstPage));
    let idx = maxRowsFirstPage;
    while (idx < rows.length) {
      chunks.push(rows.slice(idx, idx + maxRowsNextPage));
      idx += maxRowsNextPage;
    }
  }

  chunks.forEach((chunkRows, pageIdx) => {
    if (pageIdx > 0) doc.addPage();
    const canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    let y = margin;
    if (pageIdx === 0) {
      // Top header band
      ctx.fillStyle = '#0E8F6B';
      ctx.fillRect(margin, y, pageWidth - margin * 2, 92);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px "Noto Sans Lao", sans-serif';
      ctx.fillText(title, margin + 24, y + 42);
      ctx.font = '20px "Noto Sans Lao", sans-serif';
      ctx.fillText(`${shopName}  ·  ${dateLabel}`, margin + 24, y + 74);

      y += 116;

      // Summary strip
      const boxW = (pageWidth - margin * 2 - 16 * (summary.length - 1)) / Math.max(1, summary.length);
      summary.forEach((item, i) => {
        const x = margin + i * (boxW + 16);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, y, boxW, 84);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, boxW, 84);

        ctx.fillStyle = '#64748b';
        ctx.font = '18px "Noto Sans Lao", sans-serif';
        ctx.fillText(item.label, x + 18, y + 32);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px "Noto Sans Lao", sans-serif';
        ctx.fillText(item.value, x + 18, y + 66);
      });
      y += 108;
    } else {
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 22px "Noto Sans Lao", sans-serif';
      ctx.fillText(`${title} (ໜ້າ ${pageIdx + 1})`, margin, y + 28);
      y += 56;
    }

    // Table header
    const tableW = pageWidth - margin * 2;
    const colW = tableW / Math.max(1, columns.length);

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(margin, y, tableW, 44);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 18px "Noto Sans Lao", sans-serif';
    columns.forEach((col, ci) => {
      const textX = col.align === 'right' ? margin + (ci + 1) * colW - 12 : margin + ci * colW + 12;
      ctx.textAlign = col.align === 'right' ? 'right' : 'left';
      ctx.fillText(col.header, textX, y + 29);
    });
    y += 44;

    // Rows
    ctx.font = '18px "Noto Sans Lao", sans-serif';
    if (chunkRows.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748b';
      ctx.fillText('ບໍ່ມີຂໍ້ມູນໃນວັນທີທີ່ເລືອກ', margin + tableW / 2, y + 54);
    } else {
      chunkRows.forEach((row, ri) => {
        if (ri % 2 === 1) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(margin, y, tableW, rowHeight);
        }
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(margin, y + rowHeight);
        ctx.lineTo(margin + tableW, y + rowHeight);
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        columns.forEach((col, ci) => {
          const val = String(row[col.key] ?? '-');
          const textX = col.align === 'right' ? margin + (ci + 1) * colW - 12 : margin + ci * colW + 12;
          ctx.textAlign = col.align === 'right' ? 'right' : 'left';
          ctx.fillText(val.slice(0, 28), textX, y + 30);
        });
        y += rowHeight;
      });
    }

    ctx.textAlign = 'left';
    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
  });

  return doc;
}

function buildWorkbook(
  sheetName: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number>>
): XLSX.WorkBook {
  const mapped = rows.map((r) => {
    const out: Record<string, string | number> = {};
    columns.forEach((c) => {
      out[c.header] = r[c.key] ?? '';
    });
    return out;
  });
  const ws = XLSX.utils.json_to_sheet(mapped.length ? mapped : [{ ຂໍ້ຄວາມ: 'ບໍ່ມີຂໍ້ມູນ' }]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  return wb;
}

export const exportService = {
  exportPDF(
    fileName: string,
    shopName: string,
    title: string,
    dateLabel: string,
    summary: ExportSummaryItem[],
    columns: ExportColumn[],
    rows: Array<Record<string, string | number>>
  ) {
    const doc = buildPdfDocument(shopName, title, dateLabel, summary, columns, rows);
    doc.save(`${fileName}.pdf`);
  },

  exportExcel(
    fileName: string,
    sheetName: string,
    columns: ExportColumn[],
    rows: Array<Record<string, string | number>>
  ) {
    const wb = buildWorkbook(sheetName, columns, rows);
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  },

  async shareReport(
    format: 'pdf' | 'excel',
    fileName: string,
    shopName: string,
    title: string,
    dateLabel: string,
    summary: ExportSummaryItem[],
    columns: ExportColumn[],
    rows: Array<Record<string, string | number>>
  ): Promise<{ shared: boolean; message: string }> {
    let file: File;
    if (format === 'pdf') {
      const doc = buildPdfDocument(shopName, title, dateLabel, summary, columns, rows);
      const blob = doc.output('blob');
      file = new File([blob], `${fileName}.pdf`, { type: 'application/pdf' });
    } else {
      const wb = buildWorkbook(title, columns, rows);
      const arrayBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([arrayBuf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      file = new File([blob], `${fileName}.xlsx`, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    }

    if (
      typeof navigator !== 'undefined' &&
      'share' in navigator &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title,
          text: `${title} (${dateLabel})`,
          files: [file],
        });
        return { shared: true, message: 'ແຊລາຍງານສຳເລັດ' };
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return { shared: false, message: 'ຍົກເລີກການແຊ' };
        }
      }
    }

    // Fallback: download file cleanly
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return {
      shared: false,
      message: 'ອຸປະກອນນີ້ບໍ່ຮອງຮັບ Share API — ດາວໂຫຼດໄຟລ໌ລົງເຄື່ອງແລ້ວ',
    };
  },
};
