/**
 * miao-plugin 外部增强（入口）
 *
 * 两个功能：
 *   1. 面板服务失败自动切换接口：MiniGG / Mihomo 等失败时，自动改用米游社接口重试；
 *   2. 练度统计深色护眼主题：接管 miao 的 character/profile-stat 模板。
 *
 * 为什么单独做成插件：miao-plugin 更新（git pull / 重装）会覆盖自身文件，
 * 这些补丁放在独立插件里，更新 miao 不会丢；miao 内部结构变化时这里会降级并打日志。
 *
 * 两个功能都有命令开关（主人）：#面板自动切换 开/关、#练度统计主题 开/关，
 * 状态即时生效并持久化在 data/state.json。
 */
import Serv from '../miao-plugin/models/serv/Serv.js'
import { createPanelSwitch } from './src/panel-switch.js'
import { isOn } from './src/state.js'
import { miaoOptimizeCommand } from './src/command.js'

const FLAG = '__miaoPanelSwitch'
const log = (level, msg) => {
  try { globalThis.logger?.[level]?.(msg) } catch {}
}

export function install () {
  if (Serv?.[FLAG]) return false
  const original = Serv?.req
  if (typeof original !== 'function' || typeof Serv?.getServ !== 'function') {
    log('error', '[面板切换] 未找到 miao Serv.req，补丁跳过（版本可能已变化）')
    return false
  }
  Serv.req = createPanelSwitch({
    original,
    getServ: (uid, game, fromMys) => Serv.getServ(uid, game, fromMys),
    log,
    isEnabled: () => isOn('panelSwitch'),
  })
  Serv[FLAG] = true
  log('info', '[面板切换] 面板服务失败自动切换米游社接口已装载（原神/星铁）')
  return true
}

install()

// 接管 miao 练度统计模板（深色护眼主题）
import('./src/stat-theme.js')
  .then(({ installStatTheme }) => installStatTheme({ isEnabled: () => isOn('statTheme') }))
  .catch(() => {})

// 开关命令（#op设置 / #面板自动切换 / #练度统计主题）
export const apps = { miaoOptimizeCommand }
