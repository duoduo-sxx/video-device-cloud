// ============================================================
// 文件导出（桌面端打包预留：未来可替换为 Electron dialog 保存）
// ============================================================

/** 触发浏览器下载 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * 导出 CSV（带 UTF-8 BOM，避免 Excel 打开中文乱码）
 * @param rows 数据行
 * @param columns [{ key, label }]
 * @param filename 文件名（不含扩展名）
 */
export function exportCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns: { key: string; label: string; formatter?: (row: T) => string | number }[],
  filename: string
): void {
  const header = columns.map((c) => escapeCsv(c.label)).join(',')
  const body = rows
    .map((row) =>
      columns
        .map((c) => {
          const raw = c.formatter ? c.formatter(row) : row[c.key]
          return escapeCsv(raw === null || raw === undefined ? '' : String(raw))
        })
        .join(',')
    )
    .join('\r\n')

  const csv = `\uFEFF${header}\r\n${body}`
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  downloadBlob(blob, `${filename}_${new Date().toISOString().slice(0, 10)}.csv`)
}

function escapeCsv(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

/** 导出 JSON（用于备份/调试） */
export function exportJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' })
  downloadBlob(blob, `${filename}.json`)
}

/** 打印当前内容（需要容器 id） */
export function printElement(elementId: string): void {
  const el = document.getElementById(elementId)
  if (!el) return
  const win = window.open('', '_blank', 'width=1000,height=800')
  if (!win) return
  win.document.write(`<html><head><title>打印</title></head><body>${el.innerHTML}</body></html>`)
  win.document.close()
  win.focus()
  win.print()
  win.close()
}
