/**
 * 两个开关的运行状态，持久化到 data/state.json
 *
 * data/ 已写进 .gitignore，不会进仓库；
 * 状态文件丢失时回落到默认值（两个开关都开）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const FILE = path.join(ROOT, 'data/state.json')

const DEFAULTS = {
  /** 面板服务失败时自动切换米游社接口 */
  panelSwitch: true,
  /** 练度统计深色主题 */
  statTheme: true,
}

let state = { ...DEFAULTS }

try {
  state = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }
} catch {}

export function getState () {
  return { ...state }
}

export function isOn (key) {
  return state[key] !== false
}

export function setState (patch) {
  state = { ...state, ...patch }
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify(state, null, 2))
  } catch {}
  return getState()
}
