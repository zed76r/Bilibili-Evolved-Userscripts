# Safari Userscripts 适配（实验性）

本 fork 针对 **Safari + Userscripts** 的隔离内容环境，基于
上游 `master`（首次适配验证基线 `9535fa6`），不代表上游承诺支持 Safari，也不提供完整 Tampermonkey 兼容层。

## 已处理

- lodash 的 `window._` 不可重新配置时，跳过可选的弃用提示 getter。
- 启动前预载 Userscripts 的异步 `GM.*` 存储，为核心提供同步内存读取与有序异步写入。
  写入前复制值，避免响应式对象在异步保存前被修改。读取失败时中止启动，避免用空配置覆盖已有数据。
- 组件沙箱的 `btoa` / `atob` 绑定真实 Window 接收者，避免 Safari 严格类型检查拒绝加载组件样式。
- 不提供菜单 API 的管理器跳过菜单注册，仍可通过网页侧边入口打开设置。
- 脚本名称加入 Userscripts 标识，并移除上游本体自动更新地址，避免适配版被覆盖。
- 修复下载视频组件通过 StreamSaver 写入 Safari Userscripts 跨隔离环境数据块时的类型错误。

## 兼容边界

`unsafeWindow` 在此适配中仅指向 **Userscripts 的 content-world window**。
它能够访问共享 DOM 和浏览器 DOM API，并通过下述白名单通道读取公共视频 ID、调用有限的播放器方法。
它不等于页面真实 window，不能读取任意页面对象（如 `UserStatus`、`__INITIAL_STATE__`），
也不能替换页面世界的 `fetch` 或播放器函数。完整组件兼容性需单独验证。

本 fork 不把特权 GM API 桥接给网页，不添加扩展菜单假实现，不关闭 Safari 安全保护。
配置写入是异步的；写入失败会在控制台报告。多个标签页没有实时配置同步，修改后应刷新其他标签页。

## GitHub Releases 发布

发布工作流位于 `.github/workflows/userscripts-release.yml`，在推送到 `main` 时自动触发，也可以在
**Actions → Publish Userscripts → Run workflow** 中选择 `main` 手动触发。发布前需要依次通过类型检查、lint、
Userscripts 测试、production Userscripts 构建和 release gate；任一步骤失败都不会部署。

验证构建通过后，工作流以通过验证的源码 SHA 创建唯一的 `userscripts-<UTC version>` tag，先创建 draft
Release 并上传以下资产，再发布为非 prerelease 并标记为 latest：

- `bilibili-evolved.user.js`
- `bilibili-evolved.meta.js`
- `custom-navbar-safari-autofill.js`：自定义顶栏的 Safari 搜索框修正插件
- `download-video.js`：Safari 修复版下载视频组件

历史 Release 保留，用于需要时手动回退到旧版本。

门禁命令为：

```sh
pnpm run type
pnpm run lint-check
node --import tsx --test dev-tools/userscripts/*.test.mjs
pnpm run build-userscripts
pnpm exec webpack --config ./registry/webpack/custom-navbar-safari-autofill.ts --bail
cp registry/dist/plugins/style/custom-navbar-safari-autofill.js dev-tools/userscripts/dist/custom-navbar-safari-autofill.js
pnpm exec webpack --config ./registry/webpack/download-video.ts --bail
cp registry/dist/components/video/download.js dev-tools/userscripts/dist/download-video.js
node dev-tools/userscripts/check-release.mjs
```

`pnpm run build-userscripts` 执行 production Userscripts 构建，生成制品到 `dev-tools/userscripts/dist/`：

- `bilibili-evolved.user.js`：完整安装脚本
- `bilibili-evolved.meta.js`：更新 metadata

单独构建的组件和插件复制到同一发布目录后，由 release gate 一并验证。

发布后固定使用以下地址：

- `https://github.com/zed76r/Bilibili-Evolved-Userscripts/releases/latest/download/bilibili-evolved.user.js`
- `https://github.com/zed76r/Bilibili-Evolved-Userscripts/releases/latest/download/bilibili-evolved.meta.js`
- `https://github.com/zed76r/Bilibili-Evolved-Userscripts/releases/latest/download/custom-navbar-safari-autofill.js`
- `https://github.com/zed76r/Bilibili-Evolved-Userscripts/releases/latest/download/download-video.js`

从 Bilibili Evolved 设置面板打开「功能库」，点击「链接添加」，粘贴所需组件或插件的地址并安装，刷新页面生效。
Safari 中使用「下载视频」时安装本 fork 的组件；默认在线仓库仍使用上游地址。

metadata 的 `name` 为 `Bilibili Evolved (Userscripts Preview)`，与当前安装保持一致。发布脚本的 `@version`
采用 UTC 构建时间，格式为 `YYYYMMDD.HHMMSS`；内部核心兼容版本仍以上游版本为准。Userscripts 支持通过 metadata
检查更新，但不能承诺管理器后台自动更新。

上述固定链接随成功发布更新；以 GitHub Actions 运行结果和 Release 附件为准。发布成功不等于所有 Safari 功能已经实测。

链接启用后，首次安装或迁移时按以下步骤操作：

1. 新安装直接使用 `.user.js` 地址，并停用同页的上游版本。
2. 如果本机已有 `Bilibili Evolved.user.js`，先备份原文件，再用发布脚本内容替换它，保留文件名 `Bilibili Evolved.user.js`。
3. 在 Userscripts 弹窗中重新读取替换后的文件，然后刷新 B 站页面。
4. 旧版本没有更新地址时，需要手动完成这一次迁移；迁移后 Userscripts 才能使用 `.meta.js` 地址检查更新。

## 本地构建与验证

```sh
pnpm install --frozen-lockfile
pnpm run type
pnpm run lint-check
node --import tsx --test dev-tools/userscripts/*.test.mjs
pnpm run build-userscripts
pnpm exec webpack --config ./registry/webpack/custom-navbar-safari-autofill.ts --bail
cp registry/dist/plugins/style/custom-navbar-safari-autofill.js dev-tools/userscripts/dist/custom-navbar-safari-autofill.js
pnpm exec webpack --config ./registry/webpack/download-video.ts --bail
cp registry/dist/components/video/download.js dev-tools/userscripts/dist/download-video.js
node dev-tools/userscripts/check-release.mjs
```

`pnpm run build-userscripts` 的输出位于 `dev-tools/userscripts/dist/`。在 Userscripts 中安装其中的
`bilibili-evolved.user.js` 完整文件，并停用同一页面上的上游版本，避免两个实例互相干扰。

如需交互式开发调试，再启动开发服务：

```sh
pnpm tsx dev-tools/dev-server/index.ts
```

开发服务生成 `dist/bilibili-evolved.dev.user.js`。修改文件后打开一次 Userscripts 弹窗，再刷新 B 站。
开发构建不会随源文件更改自动更新到已安装脚本，需重新安装构建产物。

完成后关闭开发服务：

```sh
pnpm tsx dev-tools/dev-server/command.ts shutdown
```

适配修改仅提交源码。`master` 基线继承的 `dist/` 和 `registry/dist/` 是上游发布产物，
不包含本 fork 适配；请按上述步骤生成并安装本地构建。GitHub Releases 发布源由 `main` 工作流维护。

## Safari 视频下载验证（2026-11-29）

本机 Safari + Userscripts 在普通视频 `BV1894y1F7As` 使用本地构建的下载视频组件和 StreamSaver 输出，MP4 和 M4A 分别保存成功。`ffprobe` 确认 MP4 包含 AV1 视频流、M4A 包含 AAC 音频流。

## 本次验证（2026-09-15）

环境：本机 Safari、Userscripts 4.8.6，B 站桌面首页。

- `pnpm run type`、`pnpm run lint-check` 和开发构建通过。
- 6 个回归测试通过，覆盖不可配置 lodash、原有 getter、存储快照/顺序/重载、读写失败与组件沙箱 Window 接收者。
- Safari 中设置入口显示，面板能够打开。
- 将面板从左侧改为右侧，刷新后仍为右侧；验证后恢复左侧。
- 在线仓库加载成功，官方“隐藏顶部横幅”组件安装并持久化；刷新后横幅实际隐藏。
- 首轮未测试视频/番剧/直播页面及播放器内部对象相关功能；后续视频页验证见下节，仍不承诺播放器内部 API 兼容。

验证组件已停用并刷新回读，顶部横幅恢复；开发服务已关闭。

### 视频页准备状态修复

Userscripts 中 `playerReady()` 使用 BPX 容器内的控件与媒体 DOM 判断挂载完成，
不再等待 content world 无法访问的 `UserStatus` / `onLoginInfoLoaded`。
这一步只解决 DOM 增强的启动等待；后续白名单播放器 API 适配见下节，仍不提供登录状态。
其他脚本管理器保持原有回调路径，嵌入播放器仍不初始化这些增强。

本机 Safari 桌面视频页已验证：视频正常播放，超过原轮询超时后没有再出现
`utils.playerReady 失败`。新增测试覆盖 DOM 就绪、未就绪、bwp-video 选择器、
Tampermonkey 回调与嵌入播放器分支；与原测试合计 11 项通过。


### 核心 API 统一适配

适配分为两层：`userscripts-runtime.ts` 保留隔离环境中的设置缓存及既有 GM 网络接口；
`userscripts-page.ts` 在页面环境安装固定的播放器端点，隔离脚本通过脱离文档的 DOM 节点同步通信。
通道不提供 GM 权限、任意代码执行或任意全局属性读取，也不绕过页面 CSP。

| API | 当前范围 |
| --- | --- |
| `GM_getValue/setValue/deleteValue` | 启动前预载、同步缓存、有序异步写入 |
| `GM_info` / `GM_xmlhttpRequest` | 将已经授权给核心和组件的接口补齐为隔离环境全局别名 |
| `aid/cid/bvid` | 实时读取公共 ID，统一字符串；过滤临时数组值 |
| `hasVideo` / `videoChange` | 复用现有核心逻辑，支持首次识别与切集通知 |
| `player` / `playerRaw` | 白名单：时间、音量、静音读取、跳转、播放/暂停、关灯、倍速、连播交接、上一/下一分 P；仅代理页面实际存在的方法 |
| `on/once/off` | 播放/暂停事件；支持移除和播放器实例更换后的迁移 |
| Window 方法 | 沙箱统一绑定原始 Window 接收者，保留构造函数语义 |
| GM 菜单 | 管理器不提供时仍使用页面内设置入口 |

本机 Safari + Userscripts 验证：公共 ID、`hasVideo`、时间读取、原位 seek、跨域读取公开 JSON、
播放/暂停事件，以及合集自动切换后的 `videoChange` 与 ID 更新均成功。
单元/隔离环境集成测试覆盖通道白名单、同步返回、事件解绑/迁移、CSP 拒绝和未初始化状态。

这不是完整的 `unsafeWindow` 实现：`__INITIAL_STATE__`、评论/React 私有对象、页面
`fetch/history` hook、登录回调与原始播放器日志不通过此通道暴露。关灯/音量/倍速方法虽已提供，
尚未逐项进行 Safari 操作验收；其他视频下载场景、番剧、直播、iOS 及第三方组件兼容仍需单独验证。


### master 基线迁移验证（2026-09-15）

3 个适配提交已重放到上游 `master` 的 `9535fa6`，不继续携带 `preview-fixes` 的开发分支差异。
类型检查、lint 与 18 项回归测试通过；Safari 在三小时纯音乐视频页实测通过
视频 ID、`hasVideo`、时间/音量读取、原位跳转、播放/暂停事件、跨域公开 JSON 请求和设置面板打开。
测试探针已移除，本机安装开发构建；该次迁移验证未发布自动更新产物。


### 上游 master 跟进候选（2026-09-27）

在本地隔离分支上，以 `fa06dcec0` 为基线顺序重放 8 个 fork 专有提交，未遇到 Git 冲突。
上游核心版本已升至 `2.11.4`，新增的连播交接逻辑依赖播放器的 `getHandoff` / `setHandoff` 和
`nano.HandoffKind`；Userscripts 页面通道已将这些接口限制在固定白名单中，并新增回归测试。

`pnpm install --frozen-lockfile`、类型检查、lint、19 项 Userscripts 测试、Userscripts 安装脚本和
Safari 顶栏插件构建，以及发布制品检查均通过。Safari 桌面视频页在静音状态下确认候选脚本源码
包含新桥接逻辑、设置界面已注入；页面的 `getHandoff` / `setHandoff` 与 `nano.HandoffKind`
均可用，连播状态切换后已恢复原值。尚未在 Safari 跨隔离环境执行连播组件或关灯联动，
因此页面 API 的成功不等于桥接调用完成实机验收。控制台观察到 `COLS iframe not found`
异常，尚未判定是否与本次迁移有关。测试后本机 Userscripts 文件已逐字恢复原版，候选未合并、
推送或发布。


### 上游 master 跟进候选（2026-10-26）

候选基于上游 `master` 的 `12319cb19`（核心版本 `2.11.5`），保留现有 Userscripts 适配、
Safari 顶栏插件与搜索历史存储失败修复。上游 README 与已有快照一致。

新增上一/下一分 P 的受限桥接：`getManifest()` 只返回 `hasPrev` / `hasNext` 两个严格布尔值，
`prev()` / `next()` 不向隔离环境传出播放器的返回对象，三个方法均不接受参数。
原始 manifest 的其他字段和任意播放器对象仍不开放。Userscripts 的公共视频 ID 由页面桥接实时读取，
因此跳过依赖完整 manifest 的旧版 v4 ID 补丁，避免播放器延迟挂载时读取缺失字段。

本节记录发布前的候选验证，不代表已安装到 Safari。播放器分 P 切换和弹幕三态、字幕偏好等
上游变更仍需在 Safari + Userscripts 的实际页面中验证；既有实机记录的日期与范围不变。


2026-10-26 Safari 页面 API 检查：桌面视频页 `BV1xx411c7mD` 的媒体已挂载，原生播放器提供
`getManifest` / `prev` / `next`；候选桥接成功创建，仅返回两个值为 `false` 的分 P 标记。
该页无可切换分 P，且这次探针在页面环境执行，未替换已安装的 Userscripts 脚本，
因此不能作为跨隔离环境或实际分 P 切换的验收。检查后已关闭任务标签页。


候选验证通过：`pnpm run type`、`pnpm run lint-check`、30 项 Userscripts 回归、开发本体 watcher、
快捷键和自定义弹幕切换组件单独编译、production Userscripts 构建、Safari 顶栏插件构建及 release gate。
开发服务已通过 `shutdown` 关闭。以上为发布前的本地验证记录；发布状态以 GitHub Actions 与 Release 为准，
发布成功仍不代表已安装到 Safari 或通过实际分 P 切换验收。


### 上游 master 跟进候选（2026-11-08）

候选基于上游 `master` 的 `bcfd11fc0`，较前次基线 `12319cb19` 新增 25 个提交，
核心版本仍为 `2.11.5`。现有 Userscripts 适配与 Safari 顶栏插件无冲突应用，
播放器桥接接口保持一致；上游 README 与已有快照一致。

本次包含夜间模式设置合并及旧设置迁移、快捷键跳过已不存在的动作、滚轮音量避开控制栏和浮层、
大会员权益期限显示修复、直播首页共享隐藏样式，以及 Motrix 2 链接协议适配。
原夜间模式的 `跟随系统` / `计划时段` 独立组件移入 deprecated，由主组件的 `模式` 选项接替；
多分段 Motrix 下载改为复制链接到剪贴板，供新建任务读取。

本地验证通过：类型检查、lint、30 项 Userscripts 回归、本体开发 watcher，
以及直播首页静音/暂停、自定义顶栏、夜间模式、快捷键、滚轮音量、Motrix 和 Safari 顶栏插件的定向编译。
依赖清单和 lockfile 未变化，复用主工作区的已安装依赖，以本机 pnpm 9.15.3 执行检查。
发布前追加验证通过：production Userscripts 构建、Safari 顶栏插件 production 构建及 release gate。
开发服务已通过 `shutdown` 关闭。未执行 Safari 安装与页面实测，既有实机验证记录保持原日期与范围。
本节为发布前本地验证记录，提交与发布状态以 Git 历史、GitHub Actions 及 Release 为准。
