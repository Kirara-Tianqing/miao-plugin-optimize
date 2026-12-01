# miao-plugin-optimize

给 [miao-plugin](https://github.com/Yoimiya-Kokomi/miao-plugin) 的增强，**不修改 miao 的任何文件**：

1. **面板服务失败自动切换米游社接口** —— MiniGG / Mihomo 等第三方面板接口挂掉时，自动改用米游社接口重试，不再只回一句“更新面板失败”；
2. **练度统计深色护眼主题** —— 接管 `character/profile-stat` 模板，重做配色、徽标与列宽，数据完全沿用 miao。

两个功能都能用命令随时开关，状态即时生效、重启后保留。

![license](https://img.shields.io/badge/license-MIT-blue)
![node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)
![yunzai](https://img.shields.io/badge/Yunzai-TRSS%20v3-9cf)

> 设计原则：全部在运行时挂钩子；miao-plugin 更新（`git pull` / 重装）不会覆盖本插件；任何一步出错都会自动降级到 miao 原逻辑，不会把面板搞挂。

---

## 效果展示

**练度统计**（`#练度统计` / `*练度统计`）

<img src="images/stat.webp" width="500" alt="面板练度统计">

**天赋统计**（`#天赋统计` / `*天赋统计`）

<img src="images/talent.webp" width="500" alt="天赋统计">

## 命令

| 命令 | 说明 |
| --- | --- |
| `#op设置` | 查看两个开关的当前状态 |
| `#面板自动切换 开` / `#面板自动切换 关` | 开关「面板服务失败自动切换接口」（原神 + 星铁共用） |
| `#练度统计主题 开` / `#练度统计主题 关` | 开关「练度统计深色主题」 |
| `#练度统计`  | 原神 使用本插件的深色主题 |
| `*练度统计`  | 星铁 使用本插件的深色主题 |

> 开关命令仅主人可用；`开` 也可以写 `开启 / on / 1`，`关` 也可以写 `关闭 / off / 0`。
> 状态持久化在 `data/state.json`（已 gitignore），文件丢失时回到默认「全开」。

## 安装

```bash
cd Yunzai/plugins
# github
git clone https://github.com/Kirara-Tianqing/miao-plugin-optimize.git
# gitee
git clone https://gitee.com/Kokomitianqing/miao-plugin-optimize.git
# 重启机器人
pm2 restart TRSS-Yunzai
```

> **目录名必须是 `miao-plugin-optimize`**。练度统计主题用
> `e.runtime.render('miao-plugin-optimize', 'profile-stat', ...)` 定位
> `plugins/miao-plugin-optimize/resources/profile-stat.html`；
> 改名后主题会静默失效（面板自动切换不受影响，因为它只依赖相对路径）。
>
> 如果你的启动方式不是 pm2，用你自己的重启命令即可。

启动日志（`pm2 logs` / 前台 stdout）里出现下面两行即为装载成功：

```text
[面板切换] 面板服务失败自动切换米游社接口已装载（原神/星铁）
[练度统计主题] 已接管 miao character/profile-stat（深色护眼）
```

## 工作原理

### 1. 面板接口自动切换

miao 在没有配置喵 Api Token 时，原神面板更新默认走 **MiniGG-Api**（`profile.microgg.cn`），星铁默认走 **Mihomo**。这些第三方服务维护、超时或返回异常时，原本只会提示“更新面板失败”。

本插件包装 `miao-plugin/models/serv/Serv.js` 的 `Serv.req`，在以下服务失败时自动切换：

| 游戏 | 面板服务 | 服务 id |
| --- | --- | --- |
| 原神 | MiniGG-Api | `mgg` |
| 星铁 | Mihomo | `homo` |
| 星铁 | avocado.wiki | `avocado` |
| 星铁 | EnkaHSR | `enkahsr` |

切换条件：

- 开关处于开启状态；
- 当前选中的服务在上表内；
- 本次不是 `#米游社更新面板`（`fromMys === true`，避免递归）；
- 请求失败，且失败文案**不是**“角色没上展柜 / 没开显示详情”这类换接口也没用的情况。

切换过程：

1. 缓冲 miao 原本的失败回复；
2. 先给用户一句：`UID:xxx 面板服务(<服务名>)暂时不可用，已自动切换米游社接口更新…`；
3. 用 miao 自己的米游社链路（原神 `mysPanel` / 星铁 `mysPanelHSR`）重试一次，成功则正常出图；
4. 米游社也失败时，保留米游社自己的错误提示。

原神手动选择的 Enka / Hutao 等服务不在切换范围；需要扩展时改
`src/panel-switch.js` 里的 `SWITCH_SERVS`。

### 2. 练度统计深色主题

包装 `miao-plugin/components/Common.js` 的 `Common.render`：当开关开启、渲染目标是
`miao-plugin` 的 `character/profile-stat`、且当前事件带 `e.runtime.render` 时，
改用本插件模板；其余情况原样透传。

- 数据字段完全沿用 miao：`avatars`、`info`、`updateTime`、`face`、`uid`、`game`、`mode`、`week`；
- 模板出错会 `catch` 并降级为 miao 原模板，同时打日志；
- `#星铁练度统计` 默认会被 ji-plugin 的 `roleList` 规则抢走（优先级更高），
  本插件用更靠前的优先级（`-999999`）只接管这一条命令，再交给 miao 的
  `ProfileStat.render`，从而用上深色主题；ji-plugin 的其余命令不受影响。

#### 配色

| 元素 | 颜色 |
| --- | --- |
| 页面底色 | `#12151c` |
| 卡片背景 | `#1b202b → #161a22` 渐变 |
| 正文 | `#c6d0de` |
| 次要文字 | `#8793a7` / `#7d899e` |
| 分隔线 / 斑马纹 | 白 4% / 白 1.2% · 2.8% |
| 金色点缀 | `#f0d49a` |
| 红色点缀 | `#f0a8a8` |
| 紫色点缀 | `#b3a3cf` |
| 蓝色点缀 | `#b7cfee` |
| 粉色（好感） | `#e7b6c8` |

#### 布局

原神 8 列：`#  角色  好感  A  E  Q  武器  圣遗物`；星铁 8 列（无好感、多一个 T）：
`#  角色  A  E  Q  T  光锥  遗器`；天赋统计模式下后两列换成「周本 / 天赋书」。

顶部信息胶囊：成就 / 锚点 / 角色 / 五星 / 更新时间（有数据才显示）；底部展示面板更新时间、
米游社更新时间与无 CK 提示。

#### 徽标规则

| 徽标 | 位置 | 规则 |
| --- | --- | --- |
| 人物等级 `Lv.90` | 角色名下方 | 90+ 金 / 80+ 蓝 / 70+ 青 / 其余灰；固定宽 46px |
| 命座 `6命`、`6魂` | 角色名下方 | 0 灰暗 / 1-3 中性 / 4-5 蓝 / 6 金；固定宽 38px |
| 好感 | 好感列 | 粉底粉字；固定宽 36px |
| 天赋 A/E/Q(/T) | 天赋列 | 13 红 / 10-12 金 / 8-9 亮蓝 / 5-7 蓝 / 1-4 灰 |
| 武器等级 | 武器列 | 同人物等级规则；固定宽 48px |
| 武器精炼 | 武器列 | 精5 金 / 精1-4 紫；固定宽 30px |
| 圣遗物评级 | 圣遗物列 | SSS、MAX 金 / ACE 红 / SS 紫 / S、A 蓝 / B、C、D 灰；固定宽 64px |

所有徽标宽度固定，等级 1 与 90、精1 与 精5 的占位一致，不会因文字长短改变列宽。

## 目录结构

```text
miao-plugin-optimize/
├── index.js                 # 入口：装载面板切换、加载主题、注册命令
├── package.json
├── src/
│   ├── panel-switch.js      # 面板接口自动切换（纯函数，可单独测试）
│   ├── stat-theme.js        # 接管 miao 的 Common.render
│   ├── stat-command.js      # #星铁练度统计 命令接管
│   ├── command.js           # #miao优化 / #面板自动切换 / #练度统计主题
│   └── state.js             # 开关状态（data/state.json）
├── resources/
│   └── profile-stat.html    # 深色主题模板（HTML + 内联 CSS）
├── data/                    # 运行时数据：state.json、模板备份（已 gitignore）
├── LICENSE
└── README.md
```

## 自定义主题

主题全部在 `resources/profile-stat.html` 里（HTML + 内联 CSS，单文件）。

**改颜色**：搜对应选择器，例如

- 人物等级金/蓝/青：`.lv.lv90` / `.lv.lv80` / `.lv.lv70`
- 天赋满级 / 13 级：`.tal.max` / `.tal.lv13`
- 武器精5：`.refine.refine5`
- 圣遗物评级：`.arts-mark.class-ACE` / `.class-SSS` / `.class-SS` / `.class-S` / `.class-B`
- 好感：`.fetter`
- 页面 / 卡片底色：`body` / `#container`

**改列宽**：`.pt-row.gs.stat`、`.pt-row.gs.talent`、`.pt-row.sr.stat`、`.pt-row.sr.talent`
四行的 `grid-template-columns`。约束公式：

```text
卡片内宽 = #container.width - 左右 padding
可用宽度 = 卡片内宽 - (列数 - 1) × column-gap
所有固定列 + 名字列(minmax 最小值) ≤ 可用宽度
```

列顺序：`序号 / 角色(1fr) / [好感] / A / E / Q / [T] / 武器(或周本) / 圣遗物(或天赋书)`。

**改字号 / 间距**：直接改对应选择器的 `font-size` / `padding` / `min-height`。

保存即生效（渲染器会监听模板文件），无需重启；模板语法写坏时会自动降级为 miao 原模板，
日志打 `[练度统计主题] 渲染失败，降级为 miao 原模板`。

## 日志关键字

| 日志 | 含义 |
| --- | --- |
| `[面板切换] 面板服务失败自动切换米游社接口已装载（原神/星铁）` | 面板切换功能装载成功（info） |
| `[面板切换] <服务> 失败，自动切换米游社 [uid:...]` | 触发了自动切换 |
| `[面板切换] 米游社更新成功 / 仍然失败` | 切换结果 |
| `[面板切换] 未找到 miao Serv.req，补丁跳过` | miao 版本不匹配，功能自动停用 |
| `[练度统计主题] 已接管 miao character/profile-stat（深色护眼）` | 主题装载成功（info） |
| `[练度统计主题] 渲染失败，降级为 miao 原模板` | 模板出错，已自动降级 |

> 装载 / 接管成功这两条是 info 级别，`logs/command.*.log` 只记 `warn` 及以上，
> 要用 `pm2 logs TRSS-Yunzai` 或前台输出查看。

## 兼容性

- 运行环境：TRSS-Yunzai v3（已测试）、Node.js ≥ 18；
- 依赖插件：miao-plugin 2.x（`Serv.req`、`Common.render`、`ProfileStat` 三个接口）；
- 不依赖任何第三方 npm 包。

miao 若大改上述接口，本插件会打日志并自动停用对应功能，不会影响 miao 本体；
届时更新 `src/` 下对应文件即可。

## 常见问题

**Q：MiniGG 挂了但没看到切换提示？**
A：先确认 `#miao优化` 里面板自动切换是「开启」，再看日志有没有 `[面板切换]`。
失败原因是“角色未上展柜”时不会切换（换接口也拿不到数据），也可能当前面板服务不在切换列表内。

**Q：`#练度统计` 还是原来的白色模板？**
A：先看 `#miao优化` 里主题开关是不是被关掉了；再确认插件目录名是
`miao-plugin-optimize`，且启动日志有 `[练度统计主题] 已接管…`。

**Q：改了模板后图片错乱 / 右侧被裁？**
A：看日志是否出现 `渲染失败，降级为 miao 原模板`；右侧被裁一般是固定列之和超过可用宽度，
按上面的公式重算，`.pt-table` 的 `overflow: hidden` 会把超出部分裁掉。

**Q：会不会影响 miao-plugin 更新？**
A：不会。本插件不写入 miao 的任何文件，所有改动都是运行时挂钩子。

**Q：开关状态存在哪？重启会丢吗？**
A：存在 `plugins/miao-plugin-optimize/data/state.json`，重启保留；删掉该文件即恢复「全开」。

## 卸载

| 想关掉 | 做法 |
| --- | --- |
| 面板自动切换 | 发送 `#面板自动切换 关`（或注释 `index.js` 里的 `install()` 调用后重启） |
| 深色主题 | 发送 `#练度统计主题 关`（或注释 `index.js` 里 `import('./src/stat-theme.js')…` 一行后重启） |
| 全部关闭 | 删除整个 `miao-plugin-optimize` 目录，重启 |

## 说明与免责

- 本项目只做“失败切换”和“本地模板渲染”，不抓取、不存储、不转发任何用户数据；
- 面板数据来自米游社 / 各第三方面板服务，请遵守对应平台的服务条款；
- 第三方面板服务（MiniGG、Mihomo、avocado.wiki、EnkaHSR 等）由其维护者提供，可用性不受本项目控制；
- 使用本插件产生的任何后果由使用者自行承担。

## License

[MIT](./LICENSE)
