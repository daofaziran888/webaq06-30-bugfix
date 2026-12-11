/**
 * 来件检查与登记一致性 — 同一份跨报告引用，检查页面与登记入口必须给出相同结论。
 *
 * 覆盖:
 *   同报告来源 → 检查通过
 *   跨报告来源 → 检查即拒绝（与登记入口同一口径）
 *   未知报告 → 拒绝
 *   一批中混入一条跨报告来源 → 整批不通过
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { saveRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'
import { checkIntake, findIntakeSource, readIntake, type Intake, type IntakeItem } from './intake'

const REPORT_ROWS: EntryRow[] = [
  { id: 1, status: '拟稿', pending: true, abnormal: false, 报告编号: 'REPO-0001', 报告标题: '供电保障报告' },
  { id: 2, status: '拟稿', pending: true, abnormal: false, 报告编号: 'REPO-0002', 报告标题: '供电保障报告（二组）' },
]

const MEASURE_ROWS: EntryRow[] = [
  { id: 901, status: '拟稿', pending: true, abnormal: false, 报告编号: 'REPO-0001', 措施内容: '增加移动供电车', 执行期限: '2026-09-19' },
  { id: 902, status: '拟稿', pending: true, abnormal: false, 报告编号: 'REPO-0002', 措施内容: '增加移动供电车（二组）', 执行期限: '2026-09-19' },
]

function intakeOf(sources: number[], report = 'REPO-0001'): Intake {
  return readIntake(JSON.stringify({
    report,
    carrier: 'IN-0912',
    items: sources.map(source => ({ kind: 'measure', source, audience: 'review', body: '<p>复测备用率 <strong>76%</strong>。</p>' })),
  }))
}

function itemOf(source: number): IntakeItem {
  return { kind: 'measure', source, audience: 'review', body: '<p>复测备用率。</p>' }
}

beforeEach(() => {
  saveRows('report', REPORT_ROWS)
  saveRows('measure', MEASURE_ROWS)
})

describe('来件检查与登记共用同一套来源核对', () => {
  it('同报告来源通过检查', () => {
    expect(() => checkIntake(intakeOf([901]))).not.toThrow()
  })

  it('跨报告来源在检查环节即被拒绝', () => {
    expect(() => checkIntake(intakeOf([902]))).toThrow('报告 REPO-0001 缺少来源 902。')
  })

  it('同一来源编号在所属报告中可用', () => {
    expect(() => checkIntake(intakeOf([902], 'REPO-0002'))).not.toThrow()
  })

  it('不存在的报告被拒绝', () => {
    expect(() => checkIntake(intakeOf([901], 'REPO-9999'))).toThrow('没有这份报告。')
  })

  it('一批中混入一条跨报告来源即整批不通过', () => {
    expect(() => checkIntake(intakeOf([901, 902]))).toThrow('报告 REPO-0001 缺少来源 902。')
  })

  it('来源解析只认本报告记录', () => {
    expect(findIntakeSource(itemOf(901), 'REPO-0001')?.id).toBe(901)
    expect(findIntakeSource(itemOf(902), 'REPO-0001')).toBeUndefined()
    expect(findIntakeSource(itemOf(902), 'REPO-0002')?.id).toBe(902)
  })
})
