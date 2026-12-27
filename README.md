# dsh-oneclick-restart · v0.2.2

DSH 设置页「重启」分区：**检测运行中对话 → 二次确认 → 一键重启 Host / 桌面应用 → 观察新实例上线**。

仓库：https://github.com/fyb0603-bit/dsh-oneclick-restart · 许可：MIT

适用版本：DSH Desktop `0.4.0-rc.1`（引擎声明 `^0.4.0-rc.1`；v0.2.1 曾适配 `0.3.0-rc.4`）。纯本地插件，无数据库、无外部服务、无额外 npm 依赖。

## v0.2.2 适配（DSH 0.4.0-rc.1）

- 核对 0.4.0-rc.1 的 `webServer.register`、Web 路由认证（默认 `required` + owner Peer）、`agents.list()` / `Agent.status`、`settings.section` 槽位契约，均与现有实现兼容，宿主与客户端逻辑无需改动。
- 引擎声明更新为 `^0.4.0-rc.1`；新增 `scripts/smoke.mjs`（`npm test` / `node scripts/smoke.mjs`）覆盖三条路由的注册、同源/跨站校验、CSRF token、`confirm`、运行中对话确认、fail-closed 以及客户端 `settings.section` 注册，全部在桩环境中运行，不触发真实计划任务。
- 运行中验证：`GET /oneclick-restart/status`、`/token` 由默认认证层保护（未携桌面/浏览器凭据时为 401，旧版未注册时为 404）；完整 UI 读取需在 DSH 页面内验证。

## v0.2.1 修复（桌面端“拒绝跨站读取重启状态”）

DSH Desktop 的界面运行在自定义 `dsh-app://app` 源上，相对路径 `fetch` 由 Electron 主进程的 `forwardWebRequest` 转发给回环 Host。该转发会严格核对桌面 Origin、注入仅有主进程持有的 `dsh-desktop-session` 凭据，然后**删除 `Origin`、`Cookie`、`Sec-Fetch-Site` 再发出请求**，但 `Referer: dsh-app://app/` 仍在。宿主 webserver 用该凭据认证为 owner Peer，再把 `peer` 作为第三个参数交给插件路由。

v0.2.0 把桌面转发误判为跨站；v0.2.1 在保留普通浏览器严格同源校验的同时，识别这条受 DSH 自身认证保护的通道：

- 读取：无 `Origin`/`Sec-Fetch-Site`，且有 DSH 认证的 owner Peer；若带 `Referer`，必须是 `dsh-app://app`（同源 HTTP Referer 仍照旧接受）。普通浏览器没有 owner Peer 时仍需同源证据。
- 写入：桌面路径同样必须有 owner Peer，不能带非桌面 Referer；仍必须通过同源 `Origin`（普通浏览器）或 owner Peer（桌面）检查，并额外要求 `Content-Type: application/json` 与每进程随机 CSRF token。跨站页面既拿不到 token，也拿不到 DSH 的 owner Peer。

## v0.2 改了什么

| 方面 | v0.1 | v0.2 |
|---|---|---|
| 重启器结果 | 只能看日志猜 | `last-result.json` 记录 `running / done / failed`，带 `requestId`，原子写入 |
| 受理语义 | 计划任务一触发就当作成功 | 只有 `schtasks /Create` 与 `/Run` 都成功才写入 `accepted`；失败同步返回 502，可重试 |
| 防重复 | 连点可能排队多个任务 | 受理后 45 秒内重复 POST 直接回放同一受理，不再创建/触发任务 |
| 卡在“正在重启” | 只能刷新页面或干等 | 新 `bootId` 才算成功；受理过期或重启器报失败会回到可重试的错误态；50 秒超时给诊断 |
| 断线 | 轮询失败被当成错误 | 等待期间连接断开＝旧实例正在退出，步骤条前进到“启动新实例”，继续等新实例 |
| 运行中对话 | 只显示 id 布局零散 | 状态徽标 + 数量提示 + 前 3 个 id 与 `+N`；确认时勾选知晓；列表变化自动取消勾选并刷新 |
| 注册表不可读 | `running=[]`，看起来像“没有对话” | fail-closed：显示“无法读取运行中的对话”，禁用重启，服务端 503 拒绝 |
| 安全边界 | 仅校验 Host 与 CSRF 头 | 严格 loopback Host；读取校验 `Origin / Sec-Fetch-Site / Referer`，兼容 DSH Desktop 经认证的 `dsh-app` 转发；写入必须同源 `Origin` 或 DSH owner Peer + 进程内随机 token 常量时间比较；JSON 请求体 8 KB 上限 |
| 重启器安全性 | 按 pid 直接操作 | 先比对存活进程的可执行文件完整路径，缺失/不符/中途变化均拒绝终止；用 `schtasks.exe` 参数数组直接调用，不经 `cmd.exe` |
| 界面 | 一屏纯文本 + 按钮 | 设置卡片重做：状态徽标、后果说明、确认面板、步骤进度、进度条、结果/错误面板、可折叠诊断（版本、bootId、目标、日志尾部） |
| 日志 | 无上限追加 | 超过 256 KB 轮转为 `.1`，状态接口只回读最近 4 KB / 最多 14 行并清洗控制字符 |

## 三条硬约束的落点

| 约束 | 实现 |
|---|---|
| 不与现有插件冲突 | loader entry id `oneclick-restart`、路由前缀 `/oneclick-restart`、设置分区 slot id `oneclick-restart`、计划任务名 `DSHOneClickRestart`、状态目录 `~/.dsh/oneclick-restart`，全部独占命名。状态接口带 `plugin: "dsh-oneclick-restart"` 与版本；客户端发现标识不符即显示“重启服务不可用”并停止所有动作。 |
| 先检测运行中对话 | 宿主每次实时从 `ctx.agents` 读 `status === 'running'`。POST 时重算：当前每个运行中 id 都必须出现在客户端确认过的 `expectRunningIds` 里，否则 409 `stale`（确认后新出现的对话不会被漏掉；确认后刚好结束的对话不阻塞）；有运行中对话还必须 `acknowledgeRunning === true`。客户端同样强制勾选后才发请求。 |
| 重启需二次确认 | 第一次点击只进入确认态，说明窗口会关闭、未发送输入与进行中的回合会丢失；「确认重启」才发 POST。服务端独立校验 `confirm === "RESTART"`、运行中对话确认、同源 Origin 与 CSRF token。 |

## 宿主半区（lib/index.js）

- `GET /oneclick-restart/status` → `{ ok, plugin, version, mode, bootId, startedAt, now, pid, target{mode,pid,exe,workdir}, running[], runningCount, agentsOk, agentsError, accepted, launch, failure, lastResult, stateDir, logTail[], ttlMs }`
- `GET /oneclick-restart/token` → `{ ok, plugin, token, bootId }`（token 每进程随机生成，仅经同源可信读取下发）
- `POST /oneclick-restart/restart` → 请求体 `{ confirm:"RESTART", acknowledgeRunning?:boolean, expectRunningIds?:string[] }`
  - `202` `{ ok:true, replay?, accepted:{ id, at, bootId, scheduled:true, interrupted[] } }`
  - `400 running-sessions`（有运行中对话但未确认）/ `400 confirm|body` / `403 invalid-host|cross-origin|origin|csrf` / `405 method`
  - `409 stale`（出现未确认的新运行中对话）
  - `413 too-large` / `502 launch-failed`（附 `launch.steps`：create / run / cleanup 每一步的结果）
  - `503 agents-unavailable`（读不到 `ctx.agents`，拒绝冒险重启）

读取可信判定：Host 必须是 `localhost` / `127.0.0.1` / `[::1]`（可带端口）；`Sec-Fetch-Site: cross-site` 或 `Origin` / `Referer` 指向别处一律拒绝；普通浏览器的 `Sec-Fetch-Site: same-origin/none` 或同源 `Origin`/`Referer` 接受。DSH Desktop 经 `dsh-app://app` 转发的请求没有 `Origin`/`Sec-Fetch-Site`，此时必须由 DSH webserver 传入已认证的 owner Peer（`peer.principal.kind === "owner"`）；`Referer` 若存在只能是 `dsh-app://app`。写入：普通浏览器要求 `Origin` 精确等于当前 loopback Host；桌面转发要求 owner Peer、无非桌面 Referer、无 `Sec-Fetch-Site`，且随后必须通过 CSRF token 校验；任何路径都不接受显式的 `Origin: null` 或外来 Origin，即使带 owner Peer。

受理的生命周期（`reconcileAccepted`）：

1. 没有受理 → `accepted:null`。
2. 受理存在且 `last-result.json.requestId` 相同、`phase:"failed"` → 释放受理，`failure.code = "restarter-failed"`，界面显示“重启没有完成”并可重试。
3. 受理超过 45 秒仍未观察到新实例 → 释放，`failure.code = "accepted-expired"`。
4. 其余保持 `accepted`；等待期间重复 POST 回放同一受理。
5. 真正成功只由**客户端**看到新的 `bootId` 且 `accepted` 为空来确认；旧进程内的状态接口永远不会自己宣布“新实例已上线”。

## 重启通道（lib/restart-app.vbs → lib/restart-app.ps1）

本进程不能稳定地“自己重启自己”，因此沿用脱离宿主进程树的通道：宿主写 `target.json` → `schtasks /Create /TN DSHOneClickRestart … /TR "wscript.exe //B …restart-app.vbs"` → `schtasks /Run` → wscript 隐藏启动 `powershell.exe -File restart-app.ps1 -Config target.json`。

脚本是 **ASCII-only、无 BOM** 的 Windows PowerShell 5.1 兼容代码（中文只存在于本 README 与 vbs 注释里）。

流程：

1. 写结果 `running`，按 `delayMs`（1500 ms）给 HTTP 响应与 UI 留出时间。
2. 通过 `Get-Process -Id` 确认目标 pid 存活；通过 `.Path` 取完整可执行文件路径，与 `target.json.exe` 按 `OrdinalIgnoreCase` 精确比较。缺失 → `target-not-found`；读不到路径 → `identity-unknown`；不符 → `identity-mismatch`。以上全部**不杀任何进程**。
3. 有界礼貌尝试：`CloseMainWindow()`；若发送成功最多等 5 秒。在 DSH Desktop `0.3.0-rc.4` 中该消息被主窗口的 `close` 处理成“隐藏到托盘”，不会退出，所以这一步通常不会结束进程。
4. 重新取进程并复核同一可执行路径，防止 pid 复用/身份变化；`taskkill.exe /PID <pid> /T /F` 终止已验证的进程树；最多等 12 秒确认目标消失。仍在 → `target-survived`。
5. 若配置了 `expectName`（桌面模式为 `DeepSeek Harness`），确认没有同名旧进程残留 → 否则 `old-processes-remain`。
6. 等 700 ms，`Start-Process -FilePath cfg.exe -ArgumentList … -WorkingDirectory cfg.workdir -PassThru` 脱离启动新实例（参数按 Windows 命令行规则逐个加引号）。
7. 等 2.5 秒自检：新进程仍存活或同名新进程数 > 0。失败 → `postcheck-failed`。
8. `schtasks /Delete /TN DSHOneClickRestart /F` 清理任务，写 `done`，退出码 0。任何失败都写 `failed:<原因>: <细节>`，退出码 1。

`last-result.json` 结构：`{ requestId, phase: "running"|"done"|"failed", detail, ts, pid }`；先写 `.tmp` 再替换，避免读到半截 JSON。结果文件不可写等极端情况不会让重启器崩溃到无日志，但客户端仍会因 50 秒超时给出诊断。

### 已知限制（诚实说明）

- **不是优雅退出**：DSH Desktop `0.3.0-rc.4` 的 Electron 主进程把普通窗口关闭拦截为隐藏到托盘，且没有面向外部脚本的 quit/restart IPC、命名管道或本地管理 HTTP 入口；`CloseMainWindow()` 的 `WM_CLOSE` 不足以退出应用，等待 5 秒后仍需强制结束进程树。这意味着未保存的未发送输入、正在执行的回合会丢失；UI 在确认前明确提示。若未来 DSH 提供公开的受支持重启/退出 API，只需替换脚本第 3–4 步的终止方式，其余状态机与验证不变。
- 降级路径是强制终止，不是无损热重载；不要在运行重要任务时重启。
- 脚本依赖 Windows 自带 `wscript.exe`、`powershell.exe`、`schtasks.exe`、`taskkill.exe`；仅支持 Windows 桌面。
- 不修改 DSH 安装目录，不写系统计划任务以外的持久项；正常结束会删除临时计划任务。

## 客户端半区（lib/client.js）

纯 `React.createElement`，通过 `settings.section`（id `oneclick-restart`，order 260，label「重启」）挂载。

状态机：`loading → idle → confirm → sending → waiting → done`，任意失败进入 `error`（可重试检查）。

- `idle`：5 秒低频轮询状态；显示运行中对话汇总；“重启 DSH…”或“刷新状态”。
- `confirm`：说明后果；有运行中对话时必须勾选“我已知晓：重启会中断 N 个正在运行的对话”；期间继续轮询，运行中列表变化 → 自动取消勾选并提示重新确认。
- `sending`：先取 token 再 POST；按钮禁用防双击。`stale` / `running-sessions` 会清空勾选并静默刷新列表；`launch-failed` 显示服务端原因并停留在确认面板，不会假装已受理。
- `waiting`：750 ms 高频轮询；显示已等待秒数、进度条与三步（请求已受理 / 关闭旧实例 / 启动新实例）。轮询失败不报错，而是标记 `connectionLost`：文案改为“旧连接已断开，等待新实例上线”，runtime 行显示“正在切换到新实例 · 旧连接已断开”，后两步推进。
- 轮询恢复且 `bootId` 变了 → `done`：“重启完成，新实例已上线，用时 X”。旧 `accepted` 消失但 `bootId` 未变 → `error not-restarted`（本次未完成，可重试）。超过 50 秒 → `error timeout`，提示若窗口已重新打开请在新窗口继续；此后手动“重试检查”若发现新 bootId 也会转为 `done`。等待超过 12 秒出现“比预期略长”的温和提示。
- `error`：可读原因 + “重试检查”；首次加载失败（接口 503/断网/路由被占用）也走可见错误面板，不会只剩一张空卡片。
- 诊断（默认折叠）：目标、可执行文件、插件版本、实例 bootId、状态目录、服务错误、最近日志尾部。
- 样式全部带 `dsh-ocr-` 前缀并优先使用 DSH 主题 token（`--dsw-alias-*`），无 token 时有明暗回退色；支持深色主题、390 px 窄屏无横向溢出、`prefers-reduced-motion` 与 `:focus-visible`。

## 状态目录与文件

`%USERPROFILE%\.dsh\oneclick-restart\`（路径含空格时退回 `%TEMP%\dsh-oneclick-restart`）：

- `restart-app.ps1`、`restart-app.vbs`：插件每次加载从自身 `lib` 复制，保证与代码同版本。
- `target.json`：每次受理写入的目标与本次请求配置。
- `last-result.json`：重启器最近一次执行结果。
- `restart.log` / `restart.log.1`：宿主与重启器共用日志，超 256 KB 轮转。
- `launch.cmd`：v0.1 遗留文件，v0.2 不再读取或写入，可手动删除。

## 安装与生效

1. `~/.dsh/profiles/desktop/package.json` 已注册 `dependencies["dsh-oneclick-restart"] = "link:<你的用户目录>/.dsh/plugins/dsh-oneclick-restart"`，并在 `dsh.profile.bundles` 中包含 `dsh-oneclick-restart`；`node_modules/dsh-oneclick-restart` 为指向本目录的 junction。
2. 文件更新后需要让 DSH 重新加载一次：完整退出并启动 DSH Desktop，或从托盘退出后重开。运行中的进程仍持有旧版代码，不会热替换出卡片新界面。
3. 生效后打开 设置 → 重启，应看到新卡片；诊断区显示 `插件版本 v0.2.2`，且不再出现“拒绝跨站读取重启状态”。若仍显示旧版本号，说明宿主进程未重新加载（可在插件管理里禁用再启用该 bundle 触发宿主重载）。

## 验证记录（2026-12-19）

- `node --check lib/index.js`、`node --check lib/client.js` 通过；PowerShell 5.1 `Parser::ParseFile(restart-app.ps1)` 0 错误；ps1 全 ASCII。
- `node --test _work\oneclick-restart-v2\test\host.test.mjs` → **13/13**：严格 loopback 解析、可信读写来源、DSH Desktop 转发头形状（无 Origin/Sec-Fetch-Site、带 `dsh-app://app/` Referer）配合 owner Peer 的读取与重启受理、无 Peer/非 owner Peer/伪造 Referer/外来 Origin/cross-site 仍拒绝、写请求缺 token 拒绝；另有方法/来源/CSRF/请求体校验、运行中过滤、确认与 stale 覆盖、注册表故障 fail-closed、创建失败 502、触发失败清理、失败后重试、结果失败/TTL 释放、日志轮转与尾读、readBody 错误码。
- `node --test _work\oneclick-restart-v2\test\real-restarter.test.mjs` → **3/3**：用 3.5 KB 的 `fake-dsh-target.exe`（休眠 120 秒）走真实 `wscript → vbs → powershell.exe ps1` 链路：旧假目标被终止、新 pid 出现、结果 `done`、回放不重复触发；可执行文件身份不符时拒绝终止且假目标仍存活；目标不存在报 `target-not-found`。测试结束清理全部假进程，**全程未触碰真实 DSH 进程，也未注册真实计划任务**（`/Create`、`/Delete` 为运行时桩，`/Run` 由测试直接启动同一 vbs 模拟计划任务动作）。
- `node _work\oneclick-restart-v2\test\ui-e2e.mjs` → **37/37**：真实 React 18.3.1 + Chrome 挂载安装目录中的 `client.js`，脚本化宿主契约回放：空闲/确认/受理/连接断开/新 bootId 完成、运行中对话汇总与强制勾选、409 stale 重置勾选并刷新、注册表不可用禁用、502 展示原因并可取消、首次加载失败与重试恢复、深色 token 与 390 px 无溢出、reducer 超时/晚到成功/未重启/完成保持/签名变化/冲突/恢复。截图见 `_work\oneclick-restart-v2\test\shots\`。

复跑命令（在工作区 `<本地工作区>` 下）：

```powershell
node --test "<本地工作区>\_work\oneclick-restart-v2\test\host.test.mjs"
node --test "<本地工作区>\_work\oneclick-restart-v2\test\real-restarter.test.mjs"
node "<本地工作区>\_work\oneclick-restart-v2\test\ui-e2e.mjs"
```

## 回滚

- 仅回滚本次 v0.2：把 `<本地工作区>\_work\oneclick-restart-v2\backup\`（或插件目录内 `*.bak-20261213` 旧版）里的 `lib\index.js`、`lib\client.js`、`lib\restart-app.ps1`、`lib\restart-app.vbs`、`package.json`、`README.md` 复制回插件目录，然后重启 DSH 重新加载。
- 完全卸载：从 `~/.dsh/profiles/desktop/package.json` 移除 dependency 与 bundles 条目，删除 `node_modules/dsh-oneclick-restart` junction，重启一次。用户数据仅 `~/.dsh/oneclick-restart`，可一并删除。
