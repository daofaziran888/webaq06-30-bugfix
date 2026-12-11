import { listRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'
import { hasReportContent } from './content'
import { evidenceKinds, type EvidenceKind, type Section } from './records'

export type IntakeItem = {
  kind: EvidenceKind
  source: number
  audience: Section['audience']
  body: string
}
export type Intake = { report: string; carrier: string; items: IntakeItem[] }

export function readIntake(raw: string): Intake {
  const value = JSON.parse(raw)
  if (!value || typeof value !== 'object' || typeof value.report !== 'string' || typeof value.carrier !== 'string' || !Array.isArray(value.items)) {
    throw new Error('来件应提供报告编号、来件编号和证据条目。')
  }
  const report = value.report.trim()
  const carrier = value.carrier.trim()
  if (!report || !carrier || value.items.length === 0 || value.items.length > 100) throw new Error('来件缺少编号，或条目数超出 1 至 100 条。')
  const items = value.items.map((entry: Partial<IntakeItem> | null): IntakeItem => {
    if (!entry || !entry.kind || !Object.prototype.hasOwnProperty.call(evidenceKinds, entry.kind) ||
        typeof entry.source !== 'number' || !Number.isSafeInteger(entry.source) || entry.source < 1 ||
        typeof entry.body !== 'string' || entry.body.length > 24000 ||
        (entry.audience !== 'review' && entry.audience !== 'public')) {
      throw new Error('存在无法识别的条目，核对证据类型、来源及使用范围。')
    }
    if (!hasReportContent(entry.body, 'review')) throw new Error('来件含空白证据。')
    return { kind: entry.kind, source: entry.source, body: entry.body, audience: entry.audience }
  })
  return { report, carrier, items }
}

/** 来件条目在目标报告里的来源记录；跨报告或缺失的来源返回 undefined。 */
export function findIntakeSource(item: IntakeItem, report: string): EntryRow | undefined {
  return listRows(item.kind).find(row => Number(row.id) === item.source && row['报告编号'] === report)
}

/** 检查来件：报告存在，且每条来源都属于该报告。检查与登记共用同一套核对。 */
export function checkIntake(intake: Intake): void {
  if (!listRows('report').some(row => row['报告编号'] === intake.report)) throw new Error('没有这份报告。')
  for (const item of intake.items) {
    if (!findIntakeSource(item, intake.report)) throw new Error(`报告 ${intake.report} 缺少来源 ${item.source}。`)
  }
}
