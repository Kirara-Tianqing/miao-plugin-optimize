/**
 * 面板服务自动切换逻辑（纯函数，方便单独测试）
 *
 * 规则：
 * - 当前面板服务在 SWITCH_SERVS 内、且本次不是米游社更新时生效；
 * - 先照常请求原服务；失败时把失败文案缓冲下来，给用户一句切换提示，
 *   再用米游社接口重试一次，成功则正常出图；
 * - 失败原因是「角色没上展柜 / 没开显示详情」时，换接口也拿不到数据，
 *   原样提示、不切换；
 * - 开关关闭（isEnabled() 返回 false）时直接走原逻辑。
 */
const EMPTY_RE = /展柜|显示详情/

/** 这些面板服务失败时切到米游社（原神 mgg + 星铁 homo / avocado / enkahsr） */
const SWITCH_SERVS = new Set(['mgg', 'homo', 'avocado', 'enkahsr'])

function normalize (msg) {
  if (typeof msg === 'string') return msg
  if (Array.isArray(msg)) {
    return msg.map((item) => {
      if (typeof item === 'string') return item
      if (item && typeof item === 'object') return item.text || item.content || ''
      return ''
    }).join(' ')
  }
  if (msg && typeof msg === 'object') return msg.text || msg.content || ''
  return String(msg ?? '')
}

function safeReply (reply, e, msg, rest = []) {
  try {
    if (typeof reply === 'function') return reply.call(e, msg, ...rest)
  } catch {}
  return null
}

/**
 * @param {object} opts
 * @param {Function} opts.original    原始 Serv.req
 * @param {Function} opts.getServ     Serv.getServ
 * @param {Function} [opts.log]       日志函数 (level, msg)
 * @param {Function} [opts.isEnabled] 开关，返回 false 时直接走原逻辑
 * @param {string} [opts.notice]      切换提示模板，支持 {uid} / {serv}
 */
export function createPanelSwitch ({
  original,
  getServ,
  log = () => {},
  isEnabled = () => true,
  notice,
} = {}) {
  const noticeOf = (uid, name) => (notice
    ? notice.replace('{uid}', uid).replace('{serv}', name)
    : `UID:${uid} 面板服务(${name})暂时不可用，已自动切换米游社接口更新…`)

  return async function panelSwitch (e, player, fromMys = false) {
    if (fromMys || !isEnabled()) return original.call(this, e, player, fromMys)

    let serv = null
    try { serv = getServ(e?.uid || player?.uid, player?.game, false) } catch { serv = null }
    const servId = String(serv?._cfg?.id || '')
    const servName = serv?._cfg?.name || serv?.name || servId || '面板服务'
    if (!SWITCH_SERVS.has(servId)) return original.call(this, e, player, false)

    const uid = e?.uid || player?.uid || ''
    const buffered = []
    const originalReply = e?.reply
    const capture = typeof originalReply === 'function'
    const originalReplyed = e?._isReplyed
    if (capture) {
      e.reply = (msg, ...rest) => {
        buffered.push([msg, rest])
        return null
      }
    }

    let ret
    try {
      ret = await original.call(this, e, player, false)
    } catch (err) {
      ret = false
      log('debug', `[面板切换] ${servName} 请求异常：${err?.name || 'Error'}`)
    } finally {
      if (capture) e.reply = originalReply
    }

    const replay = () => {
      for (const [msg, rest] of buffered) safeReply(originalReply, e, msg, rest || [])
    }

    if (ret) {
      replay()
      return ret
    }

    // 失败文案是「没上展柜」这类问题：换接口也救不了，原样反馈
    const failText = buffered.map(([msg]) => normalize(msg)).join('\n')
    if (EMPTY_RE.test(failText)) {
      replay()
      return ret
    }

    if (e) e._isReplyed = originalReplyed
    log('mark', `[面板切换] ${servName} 失败，自动切换米游社 [uid:${uid}]`)
    safeReply(originalReply, e, noticeOf(uid, servName))

    let ret2
    try {
      ret2 = await original.call(this, e, player, true)
    } catch (err) {
      ret2 = false
      log('debug', `[面板切换] 米游社请求异常：${err?.name || 'Error'}`)
    }
    if (ret2) log('mark', `[面板切换] 米游社更新成功 [uid:${uid}]`)
    else log('mark', `[面板切换] 米游社更新仍然失败 [uid:${uid}]`)
    return ret2
  }
}
