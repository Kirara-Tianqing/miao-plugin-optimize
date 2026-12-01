/**
 * 接管 miao 的「练度统计」模板（character/profile-stat）
 *
 * 不改 miao 任何文件：包一层 miao 的 Common.render，
 * 命中 character/profile-stat 时改用本插件 resources/profile-stat.html（深色护眼主题）渲染，
 * 数据原样透传（avatars/info/updateTime/face/mode/week/game/uid）。
 *
 * 开关关闭或渲染失败时，自动降级为 miao 原模板。
 */
const FLAG = '__miaoPanelStatTheme'
const log = (level, msg) => {
  try { globalThis.logger?.[level]?.(msg) } catch {}
}

export async function installStatTheme ({ isEnabled = () => true } = {}) {
  try {
    const { default: Common } = await import('../../miao-plugin/components/Common.js')
    if (!Common || typeof Common.render !== 'function' || Common[FLAG]) return false
    const original = Common.render

    Common.render = async function (arg1, arg2, arg3, arg4) {
      if (!isEnabled()) return original.apply(this, arguments)
      try {
        const is4 = arguments.length === 4 && typeof arg2 === 'string'
        const plugin = is4 ? String(arg1) : 'miao-plugin'
        const tplPath = is4 ? arg2 : arg1
        const data = is4 ? arg3 : arg2
        const cfg = (is4 ? arg4 : arg3) || {}
        if (plugin === 'miao-plugin' && tplPath === 'character/profile-stat' && cfg.e?.runtime?.render) {
          const ret = await cfg.e.runtime.render('miao-plugin-optimize', 'profile-stat', data, {
            retType: cfg.retType || 'base64',
            recallMsg: cfg.recallMsg,
          })
          if (ret) return ret
          log('debug', '[练度统计主题] 自定义模板渲染为空，改用 miao 原模板')
        }
      } catch (err) {
        log('error', `[练度统计主题] 渲染失败，降级为 miao 原模板：${err?.name || 'Error'}`)
      }
      return original.apply(this, arguments)
    }

    Common[FLAG] = true
    log('info', '[练度统计主题] 已接管 miao character/profile-stat（深色护眼）')
    return true
  } catch (err) {
    log('error', `[练度统计主题] 装载失败：${err?.message || err}`)
    return false
  }
}
