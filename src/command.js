/**
 * 开关命令（仅主人）
 *
 *   #op设置                   查看两个开关的状态（图片面板，渲染失败退回文字）
 *   #面板自动切换 开 / 关      面板服务失败时是否自动切换米游社接口
 *   #练度统计主题 开 / 关      是否使用深色练度统计主题
 *
 * 开关状态即时生效，不需要重启；结果持久化在 data/state.json。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import plugin from '../../../lib/plugins/plugin.js'
import { getState, setState } from './state.js'

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
let VERSION = '1.0.0'
try {
  VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || VERSION
} catch {}

const ON_RE = /^(开|开启|打开|启用|on|true|1)$/i
const OFF_RE = /^(关|关闭|停用|禁用|off|false|0)$/i

const SWITCH_RE = '(开|开启|打开|启用|关|关闭|停用|禁用|on|off|true|false|1|0)?'

const onOff = (on) => (on ? '开启' : '关闭')

function stamp () {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 图片面板的数据 */
function statusData (state) {
  return {
    version: VERSION,
    updatedAt: stamp(),
    switches: [
      {
        title: '面板服务自动切换',
        on: state.panelSwitch !== false,
        desc: '面板服务（MiniGG / Mihomo 等）失败时，自动改用米游社接口重试',
      },
      {
        title: '练度统计深色主题',
        on: state.statTheme !== false,
        desc: '接管 miao 的 character/profile-stat 模板，改用深色护眼样式',
      },
    ],
    commands: [
      { cmd: '#op设置', desc: '查看本页' },
      { cmd: '#面板自动切换 开 / 关', desc: '开关面板自动切换' },
      { cmd: '#练度统计主题 开 / 关', desc: '开关深色主题' },
    ],
  }
}

/** 渲染不可用时的文字版 */
function statusText (state) {
  return [
    '【miao-plugin-optimize】',
    `面板服务自动切换：${onOff(state.panelSwitch)}`,
    `练度统计深色主题：${onOff(state.statTheme)}`,
    '',
    '开关命令：',
    '· #面板自动切换 开 / 关',
    '· #练度统计主题 开 / 关',
    '· #op设置 —— 查看本页',
  ].join('\n')
}

export class miaoOptimizeCommand extends plugin {
  constructor () {
    super({
      name: 'miao优化开关',
      dsc: '开关面板自动切换 / 练度统计主题',
      event: 'message',
      priority: 5,
      rule: [
        { reg: /^#\s*op设置$/i, fnc: 'status', permission: 'master' },
        { reg: new RegExp(`^#\\s*面板自动切换\\s*${SWITCH_RE}$`, 'i'), fnc: 'panel', permission: 'master' },
        { reg: new RegExp(`^#\\s*练度统计主题\\s*${SWITCH_RE}$`, 'i'), fnc: 'theme', permission: 'master' },
      ],
    })
  }

  async status () {
    const state = getState()

    const runtime = this.e?.runtime
    if (typeof runtime?.render === 'function') {
      try {
        const ret = await runtime.render('miao-plugin-optimize', 'op-settings', statusData(state))
        if (ret !== false) return true
      } catch (err) {
        try {
          globalThis.logger?.error?.(`[op设置] 面板渲染失败，改用文字：${err?.message || err}`)
        } catch {}
      }
    }

    return this.reply(statusText(state))
  }

  async panel () {
    const arg = this.e.msg.replace(/^#\s*面板自动切换\s*/, '').trim()
    if (!arg) return this.status()
    if (ON_RE.test(arg)) {
      setState({ panelSwitch: true })
      return this.reply('面板服务自动切换已开启（即时生效）')
    }
    if (OFF_RE.test(arg)) {
      setState({ panelSwitch: false })
      return this.reply('面板服务自动切换已关闭（面板更新失败时不再切米游社，改为原服务提示）')
    }
    return this.reply('用法：#面板自动切换 开 / 关')
  }

  async theme () {
    const arg = this.e.msg.replace(/^#\s*练度统计主题\s*/, '').trim()
    if (!arg) return this.status()
    if (ON_RE.test(arg)) {
      setState({ statTheme: true })
      return this.reply('练度统计深色主题已开启（即时生效）')
    }
    if (OFF_RE.test(arg)) {
      setState({ statTheme: false })
      return this.reply('练度统计深色主题已关闭（恢复 miao 原模板）')
    }
    return this.reply('用法：#练度统计主题 开 / 关')
  }
}
