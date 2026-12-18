import type { PrintDocument, PrintQuestion, PrintSection } from '@shared/print'

/**
 * 生成可编辑的 Word（.docx）文件。
 *
 * 平板离线版没法调用 Office，这里直接按 OOXML 规范拼一个最小 docx：
 * 只用「存储」方式打包 zip（不压缩），Word / WPS / 石墨 / 腾讯文档都能打开编辑。
 */

const encoder = new TextEncoder()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i]
    for (let k = 0; k < 8; k += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

interface ZipEntry {
  name: string
  data: Uint8Array
}

/** 以「仅存储」方式生成 zip，够 Word 用，避免引入压缩库 */
function zip(entries: ZipEntry[]): Uint8Array {
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  const now = new Date()
  const dosTime =
    ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xffff
  const dosDate =
    (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name)
    const crc = crc32(entry.data)
    const local = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true)
    lv.setUint16(8, 0, true)
    lv.setUint16(10, dosTime, true)
    lv.setUint16(12, dosDate, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, entry.data.length, true)
    lv.setUint32(22, entry.data.length, true)
    lv.setUint16(26, nameBytes.length, true)
    lv.setUint16(28, 0, true)
    local.set(nameBytes, 30)
    chunks.push(local, entry.data)

    const cen = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(cen.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true)
    cv.setUint16(10, 0, true)
    cv.setUint16(12, dosTime, true)
    cv.setUint16(14, dosDate, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, entry.data.length, true)
    cv.setUint32(24, entry.data.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint16(30, 0, true)
    cv.setUint16(32, 0, true)
    cv.setUint16(34, 0, true)
    cv.setUint16(36, 0, true)
    cv.setUint32(38, 0, true)
    cv.setUint32(42, offset, true)
    cen.set(nameBytes, 46)
    central.push(cen)

    offset += local.length + entry.data.length
  }

  const centralSize = central.reduce((sum, item) => sum + item.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, entries.length, true)
  ev.setUint16(10, entries.length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)

  const total = offset + centralSize + end.length
  const out = new Uint8Array(total)
  let cursor = 0
  for (const part of [...chunks, ...central, end]) {
    out.set(part, cursor)
    cursor += part.length
  }
  return out
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 题干预处理：去掉 HTML 标签、把填空标记换成下划线 */
function plain(html: string): string {
  if (!html) return ''
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

const FONT = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体" w:cs="Times New Roman"/>'

interface RunStyle {
  bold?: boolean
  size?: number
  align?: 'left' | 'center' | 'right'
  spaceAfter?: number
  indent?: boolean
}

function paragraph(text: string, style: RunStyle = {}): string {
  const size = Math.round((style.size ?? 10.5) * 2)
  const parts = text.split('\n')
  const runs = parts
    .map(
      (line, index) =>
        `${index > 0 ? '<w:r><w:br/></w:r>' : ''}<w:r><w:rPr>${FONT}${
          style.bold ? '<w:b/>' : ''
        }<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escapeXml(
          line
        )}</w:t></w:r>`
    )
    .join('')
  const jc = style.align ? `<w:jc w:val="${style.align}"/>` : ''
  const spacing = `<w:spacing w:after="${style.spaceAfter ?? 40}" w:line="300" w:lineRule="auto"/>`
  const ind = style.indent ? '<w:ind w:firstLine="0"/>' : ''
  return `<w:p><w:pPr>${spacing}${jc}${ind}</w:pPr>${runs}</w:p>`
}

function blankLines(count: number): string[] {
  const out: string[] = []
  for (let i = 0; i < count; i += 1) out.push(paragraph(''))
  return out
}

function optionsText(question: PrintQuestion): string {
  if (question.kind === 'choice') {
    return question.options.map((option, index) => `${String.fromCharCode(65 + index)}. ${plain(option)}`).join('    ')
  }
  if (question.kind === 'judge') {
    return question.optionLabels.join('    ')
  }
  if (question.kind === 'generic') {
    return question.options.map((option) => plain(option)).join('    ')
  }
  return ''
}

function stemText(question: PrintQuestion): string {
  if (question.kind === 'fill' || question.kind === 'cloze') {
    return question.segments
      .map((segment) =>
        segment.type === 'text' ? plain(segment.text) : '_'.repeat(Math.max(4, Math.round(segment.width * 6)))
      )
      .join('')
  }
  if (question.kind === 'vertical') {
    return `${question.operands.join(' ')}（竖式）`
  }
  if (question.kind === 'calc') {
    return plain(question.expression)
  }
  if (question.kind === 'matching') {
    return `左：${question.left.map(plain).join('、')}    右：${question.right.map(plain).join('、')}`
  }
  if (question.kind === 'sorting') {
    return `${plain(question.stem)}：${question.items.map(plain).join(' / ')}`
  }
  if (question.kind === 'pinyin-word') {
    return question.items
      .map((item) => `${item.pinyin.join(' ')}  ${item.chars.join('')}`)
      .join('    ')
  }
  return plain(question.stem)
}

function answerLinesFor(question: PrintQuestion): number {
  if (question.kind === 'short') return Math.min(6, Math.max(1, question.lines))
  if (question.kind === 'calc') return Math.min(6, Math.max(1, question.lines))
  if (question.kind === 'generic') return Math.min(4, Math.max(0, question.lines))
  return 0
}

function sectionBody(section: PrintSection, showScore: boolean): string[] {
  const out: string[] = []
  const labeled = section.label ? section.title.startsWith(section.label) : false
  const scored = /共\s*\d+\s*分|[（(]\s*\d+\s*分\s*[）)]/.test(section.title)
  const head = `${section.label && !labeled ? `${section.label}、` : ''}${section.title}${
    showScore && section.score && !scored ? `（共 ${section.score} 分）` : ''
  }`
  out.push(paragraph(head, { bold: true, size: 11, spaceAfter: 60 }))
  if (section.instruction) out.push(paragraph(section.instruction, { size: 9.5, spaceAfter: 60 }))

  for (const question of section.questions) {
    const score = showScore && question.score ? `（${question.score} 分）` : ''
    out.push(paragraph(`${question.no}. ${stemText(question)}${score}`, { spaceAfter: 30 }))
    const options = optionsText(question)
    if (options) out.push(paragraph(options, { size: 10, spaceAfter: 40 }))
    const lines = answerLinesFor(question)
    if (lines > 0) out.push(...blankLines(lines))
  }
  return out
}

function practiceBody(doc: PrintDocument): string[] {
  const sheet = doc.practice
  if (!sheet) return []
  const out: string[] = [paragraph(sheet.title, { bold: true, size: 12, align: 'center' })]
  for (const row of sheet.rows) {
    const cells = row.cells.map((cell) => (cell.mode === 'blank' ? '　' : cell.text)).join('    ')
    if (row.caption) out.push(paragraph(row.caption, { size: 9 }))
    out.push(paragraph(cells, { size: 14, spaceAfter: 60 }))
  }
  return out
}

function buildDocumentXml(doc: PrintDocument): string {
  const body: string[] = []
  const meta = doc.meta
  body.push(paragraph(doc.title, { bold: true, size: 16, align: 'center', spaceAfter: 80 }))
  if (doc.subtitle) body.push(paragraph(doc.subtitle, { size: 10, align: 'center', spaceAfter: 60 }))

  const metaBits = [
    meta.subject,
    `${meta.grade} 年级`,
    meta.duration ? `${meta.duration} 分钟` : '',
    `满分 ${meta.totalScore} 分`,
    `共 ${meta.questionCount} 题`
  ].filter(Boolean)
  body.push(paragraph(metaBits.join('　'), { size: 10, align: 'center', spaceAfter: 80 }))

  if (doc.options.header.infoLine) {
    body.push(paragraph('姓名__________　班级__________　得分__________', { size: 10, spaceAfter: 80 }))
  }
  if (doc.options.header.notice && doc.options.header.notice.trim()) {
    for (const line of doc.options.header.notice.split('\n')) {
      body.push(paragraph(line, { size: 9.5 }))
    }
  }

  if (doc.practice) {
    body.push(...practiceBody(doc))
  } else {
    for (const section of doc.sections) {
      body.push(...sectionBody(section, doc.options.showScore))
    }
  }

  if (doc.answers.length > 0) {
    body.push(paragraph('参考答案', { bold: true, size: 12, align: 'center', spaceAfter: 80 }))
    for (const item of doc.answers) {
      body.push(paragraph(`${item.no}. ${plain(item.answer)}`, { size: 10, spaceAfter: 20 }))
      if (doc.options.showSolution && item.solution) {
        body.push(paragraph(`解析：${plain(item.solution)}`, { size: 9.5, spaceAfter: 40 }))
      }
    }
  }

  body.push(paragraph(`导出时间：${doc.createdAt}`, { size: 9, align: 'right' }))

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join(
    ''
  )}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr></w:body></w:document>`
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`

/** 生成 docx 字节 */
export function buildDocx(doc: PrintDocument): Uint8Array {
  return zip([
    { name: '[Content_Types].xml', data: encoder.encode(CONTENT_TYPES) },
    { name: '_rels/.rels', data: encoder.encode(ROOT_RELS) },
    { name: 'word/document.xml', data: encoder.encode(buildDocumentXml(doc)) }
  ])
}

/** 转成 base64，交给安卓端写入「下载/正贤学习」并弹出分享 */
export function docxToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as number[])
  }
  return btoa(binary)
}

/** 文件名清洗：去掉路径分隔符等非法字符 */
export function safeFileName(raw: string, fallback = '正贤学习'): string {
  const cleaned = (raw || '')
    .replace(/[\\/:*?"<>|\r\n\t]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.slice(0, 60) || fallback
}
