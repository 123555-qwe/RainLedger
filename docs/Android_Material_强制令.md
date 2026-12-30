# Android / Material Design 强制令

> **本文件是项目级强制约束，适用范围：整个项目。**
> 与 `docs/` 下任何设计说明、与我的任何口头建议冲突时，**以本文件为准**。
> 唯一可违反方式：在本文「豁免清单」登记条款编号并写清理由。未登记的违反，一律视为缺陷。

- 生效日期：2026-11-16
- 适用平台：**Android**（本项目交付物是 `app-debug.apk`）
- 依据：Android 移动端设计指南 + Material Design 3（含 Accessibility），**2026-11-16 全量通读 22 页官方页面后核对**
- 自动校验：`npm run ui`（有新增 P0 即退出码 1）
- 项目记忆入口：根目录 `CODEBUDDY.md`（每次对话自动加载）

> **本文件是规则正文，CODEBUDDY.md 仅作入口和工作流导航。**
> ui/rules.json 为稳定规则 ID、实现和测试索引；ui/acceptance.json 为证据记录；dist/components.html 为共享组件状态展示。它们引用本文件，不另立平台规则。
> 2026-11-16 已清理：OPPO 规范归纳、Android 链接清单、UI 违规清单、M3 通读对照四处已删除，有效内容并入本文件。
> **禁止再新建同类规范文档**，要补条款就改本文件。文档一旦超过两份就会互相矛盾、需要人工核对哪份是准的。

---

## 0. 一句话

**这个 App 是装在 Android 手机上的 APK，不是浏览器网页。**所有尺寸按 `dp`、字号按 `sp` 来定，不按「在电脑宽屏上看着还行」来定。

### 单位换算（WebView 里的实际含义）

本项目是 Capacitor + WebView，在设备宽度 viewport 和默认页面缩放下，CSS px 可近似用作 dp 的布局基准。以下是 CSS 起始值，最终以 Android 设备上的有效布局和实际命中为准。

| 规范单位 | 写进 CSS |
|---|---|
| 48 dp | `48px` |
| 16 dp | `16px` |
| 16 sp | `16px`（再用 `textZoom` / 相对单位支持系统字体缩放） |

**注意 dp 与 sp 的区别：**dp 是布局尺寸（不随用户字号变），sp 是文字尺寸（随系统字号变）。CSS 里没有原生 sp，文字必须靠 `rem` 或 WebView 的 `textZoom` 来响应系统字号设置，不能一律写死 `px` 就完事。

---

## 1. 强制条款

### 1.1 触摸目标（P0）

| 项 | 值 | 依据 |
|---|---|---|
| 最小触摸目标 | **48 × 48 dp** | Material Accessibility 原文 |
| 相邻目标间距 | **≥ 8 dp** | Material Accessibility 原文 |
| 推荐物理尺寸 | 7–10 mm | Material Accessibility 原文 |

> 官方原文：「Touch targets should be at least 48 x 48 dp. A touch target of this size results in a physical size of about 9mm, regardless of screen size.」
> 「In most cases, touch targets should be separated by 8dp of space or more.」

- 视觉尺寸可以小于 48，但**可点击区域**必须补到 48。用 `padding` 或 `::before` 扩热区。
- 项目按 48 × 48 dp 验收。扩大热区后，逐个点按边缘与相邻控件之间的位置，确认命中正确且热区互不重叠。8 dp 是项目采用的间距基准。

### 1.2 字号（P0）

| 项 | 值 |
|---|---|
| 正文（Body Large） | **16 sp** / 行高 24 sp |
| 次级正文（Body Medium） | **14 sp** / 行高 20 sp |
| 最小正文字号（Body Small） | **12 sp** / 行高 16 sp |
| 绝对下限（Label Small） | **11 sp** / 行高 16 sp |
| 输入框 | **≥ 16 sp**，项目可读性阈值 |

- Android 验收覆盖系统默认与最大字体设置。录入标签、金额、错误提示和操作按钮应完整可读，允许换行或滚动。浏览器 200% 根字号回归用于提前发现布局问题，Android 验收记录单独留档。

**MD3 字体阶梯（15 级，可直接取用）：**

| 级别 | 样式 | 字号 | 行高 | 字距 | 字重 |
|---|---|---|---|---|---|
| Display | Large | 57 | 64 | -0.25 | 400 |
| Display | Medium | 45 | 52 | 0 | 400 |
| Display | Small | 36 | 44 | 0 | 400 |
| Headline | Large | 32 | 40 | 0 | 400 |
| Headline | Medium | 28 | 36 | 0 | 400 |
| Headline | Small | 24 | 32 | 0 | 400 |
| Title | Large | 22 | 28 | 0 | 400 |
| Title | Medium | 16 | 24 | 0.15 | 500 |
| Title | Small | 14 | 20 | 0.1 | 500 |
| Body | Large | 16 | 24 | 0.5 | 400 |
| Body | Medium | 14 | 20 | 0.25 | 400 |
| Body | Small | 12 | 16 | 0.4 | 400 |
| Label | Large | 14 | 20 | 0.1 | 500 |
| Label | Medium | 12 | 16 | 0.5 | 500 |
| Label | Small | 11 | 16 | 0.5 | 500 |

- 字重只用 **400（Regular）/ 500（Medium）**，强调可用 700，但不属默认 token。
- 系统字体：Android 上是 **Roboto**；中文回退 **Noto Sans SC / 思源黑体**。本项目字体栈 `"Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui` 符合要求，**不要加 `-apple-system`**（那是 iOS 的）。

### 1.3 对比度（P0）

| 文字条件 | 最小对比度 |
|---|---|
| 普通文字（未达到下列大号条件） | **4.5 : 1** |
| 大号（≥ 24 CSS px，或 ≥ 18.67 CSS px 加粗，按默认字号判断） | **3 : 1** |
| 理解信息或识别控件及其状态所必需的图标、图形和边界 | **3 : 1** |
| 焦点指示器 | **3 : 1** |
| 禁用态 | 规范明确豁免 |

- 达标要求：**必须满足 WCAG AA**，上表即其标准。
- **禁止仅靠颜色传达状态。**色盲用户分不清红绿/蓝橙，必须同时给图标、文字或下划线。**支出/收入不能只靠绿/红区分。**
- 项目焦点指示器宽度 **3 dp**。
- 状态层不透明度：hover 8% / focus 10% / pressed 10% / dragged 16%。

### 1.4 布局与间距（P0）

| 项 | 值 |
|---|---|
| **主栅格** | **8 dp**——布局、组件尺寸、间距 |
| **子栅格** | **4 dp**——只给「较小元素」（图标内空隙、文字与图标间） |
| 手机屏幕边距 | **16 dp**（官方原文「紧凑型尺寸的标准外边距值为 16 dp」） |
| 栏间距 | **16 dp** |
| 手机列数 | 4 列 |
| 区块垂直间距 | 24 dp（常用） |
| 最小可读行宽 | 40 字符；理想 60–75 字符 |

> 官方原文：「**Android 界面使用 8 dp 网格进行布局、组件和间距设置。**这个网格有助于确保一致性和视觉节奏。**较小元素最好与 4 dp 网格对齐**，以保持对齐。」

**⚠️ 2026-11-16 修正**：本条原写「基础栅格 4 dp（8 dp 为主节奏）」，把主次写反了。
**8dp 是主网格，4dp 只是子网格。**间距和组件尺寸必须落在 8 的倍数上，4 的倍数只用于微调图标内部。

- 背景可延伸至系统栏下方。文字、触摸目标和关键操作须避开状态栏、导航栏和挖孔，录入时同时避开软键盘。
- APK 当前目标为 SDK 35，Android 15 起按 edge-to-edge 场景验收。当前原生容器通过 WindowInsets 处理系统栏、挖孔与 IME。原生容器已应用的边距，Web 层应避免重复计算。浏览器交付入口按实际 viewport 与安全区处理。
- 验收覆盖手势导航、三键导航及软键盘开关，确认底栏、金额输入框和保存按钮可见且可操作。[Android edge-to-edge](https://developer.android.com/develop/ui/views/layout/edge-to-edge)
- **禁止在系统手势边衬区下放可点击目标或拖动手柄**（官方原文：「避免在系统边衬区下添加点按手势或拖动目标」）。会和系统返回/上滑手势抢触摸。
- 尺寸变化只改**可见功能数量**，不改**功能本身**。
- 最重要的内容放顶部靠前；用对齐表达关联，用缩进表达从属。
- **禁止锁定竖屏方向。**

### 1.5 底部导航栏（P0）

| 项 | 值 | 依据 |
|---|---|---|
| 高度 | **64 dp**（现行 flexible nav bar） | M3 2026-11-16 实读 |
| 图标 | **24 dp** | 同上 |
| 图标与文字间距 | 4 dp | 同上 |
| 项目数 | **3–5 个** | 官方原文 |

**⚠️ 2026-11-16 修正**：本条原写 **80 dp，那是已弃用值。**

| 版本 | 高度 | 官方状态 |
|---|---|---|
| Flexible nav bar（现行） | **64 dp** | 推荐使用 |
| Baseline nav bar（旧） | 80 dp | 官方标注 **"Not recommended. Use flexible navigation bar."** |

**用法硬条款（官方原文）**：
- 「Navigation bars provide access to **three to five** destinations.」
- 「Don't remove the labels from navigation items.」——**不许只留图标**
- 「Don't use a navigation bar for fewer than three destinations. Instead, use tabs.」
- 「Navigation bar destinations have fixed positions. Don't scroll them or modify their positions.」——**不许滚动**
- 「Use vertical items in compact windows, like mobile」——手机上图标在上、文字在下
- 「Use a **filled** icon for the active destination and **outlined** icons for inactive destinations.」
- 「Active and inactive icons must have a **minimum 3:1** contrast ratio with the container.」

- **只用于顶层导航，不用于操作。**
- **不得停用或隐藏标签**，空就写文案解释。
- 每个标签必须有图标 + 文字，不能只有图标。

### 1.6 按钮（P0）

| 组件 | 高度 | 圆角 | 最小宽度 |
|---|---|---|---|
| 通用按钮（Filled / Tonal / Outlined / Text / Elevated） | **40 dp** | 20 dp（全圆角） | 58 dp |
| FAB（Regular） | 56 dp | 16 dp | — |
| Icon Button | 40 dp | 20 dp | — |

- 按钮**视觉高 40 dp，但触摸目标必须 48 dp**（靠外边距补足）。
- 每个视图**最多 1 个**主行动按钮（FAB 或 Filled）。
- **破坏性操作配色要用 error 色**，且不得与主按钮同级视觉权重。
- 按钮**必须有按下态**（ripple / state layer），否则用户以为没响应。

### 1.7 动效（P0）

| 时长类型 | 时长 | 对应 M3 token |
|---|---|---|
| 微交互（ripple / 按下态） | 50–100 ms | short1–2 |
| 简单 | 100–200 ms | short2–4 |
| 展开/收起 | 200–300 ms | short4–medium1 |
| 复杂 | 300–500 ms | medium2–long2 |

**官方现状（2026-11-16 核对）**：

> 「In the expressive update, components and motion now use the **motion physics system, which uses springs**. Products should migrate to the new system. The easing and duration system is still used for transitions and can be used by teams that haven't yet updated to GM3 Expressive, **but is no longer maintained**.」

- **M3 的 easing/duration token 已停止维护，改用 spring 物理动画。**
- 本项目**不追 spring**，CSS `transition` 够用。上表数值落在旧 token 的 short/medium 档，仍然合理。
- 若将来有人拿 M3 文档质疑，引上面这段即可：这套已非现行体系。

**缓动曲线（如需精确对齐，直接用）**：

| 名称 | CSS |
|---|---|
| Standard | `cubic-bezier(0.2, 0, 0, 1)` |
| Standard decelerate | `cubic-bezier(0, 0, 0, 1)` |
| Standard accelerate | `cubic-bezier(0.3, 0, 1, 1)` |
| Emphasized decelerate | `cubic-bezier(0.05, 0.7, 0.1, 1)` |
| Emphasized accelerate | `cubic-bezier(0.3, 0, 0.8, 0.15)` |

- 有 `animation` / `transition` / `@keyframes` 就必须提供 `prefers-reduced-motion: reduce` 降级。
- 降级时：动画时长归零、闪烁与位移停止、**内容默认可见**。
- **禁止用 `opacity: 0` 作为动画起始态。**
- 闪烁内容一秒内不超过 3 次。

### 1.8 深色主题（P1，本项目按 E-1 豁免）

- 标准要求：必须支持深色主题；用 `prefers-color-scheme` 或主题 token；深色下重新验证对比度。
- 本项目只做暗色（雨夜/赛博朋克主题），见 E-1。

### 1.9 组件规格（P0，2026-11-16 通读后新增）

> 全部数值来自 M3 官方 token 表，浏览器渲染后实读。**本项目多数组件按 E-4 豁免形态，但尺寸与热区不豁免。**

#### 输入框（Text fields）

| 属性 | Filled | Outlined |
|---|---|---|
| 容器高度 | **56 dp** | **56 dp** |
| 目标尺寸 | **56 dp** | **56 dp** |
| 左右内边距（无图标） | **16 dp** | **16 dp** |
| 左右内边距（有图标） | 12 dp | 12 dp |
| 图标与文字间距 | 16 dp | 16 dp |
| 上下内边距 | 8 dp | — |
| 辅助文字上边距 | 4 dp | 4 dp |

- **输入框容器高必须是 56dp**，不是随意的高度。`styles.css` 里那条 14px 违规，高度也没到 56dp，两件事一起改。

#### 按钮（Buttons）

五种颜色样式：`elevated / filled（默认）/ tonal / outlined / text`

| 尺寸 | 圆角（Round） | 圆角（Square） | 按下态圆角 |
|---|---|---|---|
| XS | Full | 12 dp | 8 dp |
| S | Full | 12 dp | 8 dp |
| M | Full | 16 dp | 12 dp |
| L | Full | 28 dp | 16 dp |
| XL | Full | 28 dp | 16 dp |

- 「Extra small and small icon buttons must have a **target size of 48×48dp** or larger to be accessible.」
- 小按钮内边距：现行 **16 dp**（旧的 24dp 已标 Not recommended）。
- 对比度底线：「container and text have a **3:1** contrast ratio」。

#### 对话框（Dialogs）

| 属性 | 值 |
|---|---|
| 容器圆角 | **28 dp** |
| 宽度 | **最小 280 dp / 最大 560 dp** |
| 内边距（上下左右） | **24 dp** |
| 图标尺寸 | 24 dp |
| 分隔线高度 | 1 dp |
| 按钮间距 | 8 dp |
| 标题与正文间距 | 16 dp |
| 图标与标题间距 | 16 dp |
| 正文与操作区间距 | 24 dp |

全屏对话框：圆角 0dp、头部高 56dp、底部操作栏高 56dp、内边距 24dp、元素间距 8dp。

#### 状态图层（State layers）

> 「The size of state layers is **40dp** while the interactive target size is **48dp**.」

| 状态 | 不透明度 |
|---|---|
| Hovered | **8%** |
| Focused | **10%** |
| Pressed | **10%** |
| Dragged | **16%** |
| Disabled | **38%** |

- 颜色取**内容色**（on 色），不是容器色。同一时刻只能叠一层。
- `disabled: .38` 这个值可直接用，比随手写 `opacity: .5` 规范。

#### 圆角阶梯（Shape scale，十级）

| 级别 | 值 |
|---|---|
| None | 0 dp |
| Extra small | 4 dp |
| Small | 8 dp |
| Medium | 12 dp |
| Large | 16 dp |
| Large increased | 20 dp |
| Extra large | 28 dp |
| Extra large increased | 32 dp |
| Extra extra large | 48 dp |
| Full | 全圆（用 `full`，不再按尺寸 50% 算） |

**两条可直接用的规则**：

1. **光学圆角（嵌套必用）**：「Outer radius − padding = inner radius」（例：48dp − 14dp = 34dp）。
   「Avoid using the same corner radius value for nested objects.」——嵌套两层用同样圆角会看着别扭。
2. **信息密集组件不许大圆角**：「Be careful not to apply large or full corners to information-dense components, such as cards.」

**形状不表意（对项目有利，官方立场）**：

> 「**Shape is versatile, not semantic.** Avoid making shapes literal or assigning a specific function or meaning to a single shape.」
> 「using sharp shapes, thereby adding tension, creates more dynamic design, one that's more memorable and expressive.」

→ 本项目 hero 区的切角方角、圆角与方角混用，**不但不违规，是官方明确鼓励的表达手法**。

#### 颜色角色（26 个，本项目仅借两条）

六组：`primary / secondary / tertiary / error / surface / outline`

| 前缀 | 官方语义 |
|---|---|
| `Surface` | 「backgrounds and large, low-emphasis areas」 |
| `Container` | 「fill color for foreground elements like buttons. **They should not be used for text or icons.**」 |
| `On` | 「a color for text or icons **on top of** its paired parent color」 |
| `Variant` | 「a lower emphasis alternative to its non-variant pair」 |

**只借这两条（与主题无关、纯可读性规则）：**

1. **`Container` 不许承载文字。**容器色只能当填充，文字必须用对应的 `On` 色。
2. **`outline` 管边界，`outline variant` 只用于分隔线。**
   「Don't use the outline color for dividers since they have different contrast requirements.」
   「Don't use the outline variant color to create visual hierarchy or define the visual boundary of targets.」
   → 对应项目的「1px 湿面高光边」用 outline 强度，「细分割线」用 variant 强度。

**明确不引入**：26 色体系整体、动态取色、light/dark 自动反转、elevation tint。这些是 Material 的视觉语言，套进赛博朋克主题会把主题洗掉——与 E-1/E-4 冲突。

### 1.10 必做的自检（P0）

- 弹窗打开后，将焦点移到弹窗标题或合适的首个控件，背景退出焦点顺序。删除或覆盖确认优先聚焦取消。关闭后焦点回触发点，触发点已移除时回到邻近的有效控件。用 TalkBack 检查弹窗标题、操作名称、错误提示和焦点回归，并用系统返回验证可取消弹窗能关闭且保留表单草稿。

任何前端改动交付前，**必须**：

1. 跑 `npm run ui`，**新增 P0 必须为 0**。
2. 人工过五项脚本判不了的：对比度实测、状态是否只靠颜色、主按钮是否 ≤1、破坏性操作权重、TalkBack 标签。
3. 在 Android 手机视口（360×800 或 412×915）下用 `file://` 打开看一遍。

**门禁的边界：**静态扫描只能抓字号、视口、触摸尺寸、动效降级这类可量化的东西。**对比度、颜色语义、按钮层级、TalkBack 标签它一个都判不了。脚本通过 ≠ 合规。**

---

### 1.11 账本操作与反馈（P0）

- **输入与校验。** 金额、类别、日期、备注和搜索控件均有常驻标签。占位文字用于示例或说明输入范围。校验失败时在字段附近说明原因和改法，将说明与控件关联，保留输入。输入中就地反馈，提交失败后将焦点移至首个错误字段。长备注可换行和滚动，有业务长度限制时显示剩余字数。
- **保存、删除、覆盖与恢复。** 按钮用明确的动词短语，如「保存账目」「覆盖本机账本」。删除或覆盖确认列出影响范围和后果，弹窗焦点与返回按 1.10。支持撤销的操作提供可访问的撤销入口。失败信息留在相关区域，给出重试或适用的恢复方式。
- **轻提示、警示条与徽章。** 「已保存」等短反馈可自动消失。需要处理的消息持续可见，位置避开输入焦点、键盘和主要操作。用「待备份」「备份失败」等具体文字配合状态色。同类提示沿用一致结构，同一问题合并，多条警示按严重程度排列。关键结果通过适当的实时区域供 TalkBack 播报。
- **空状态与搜索。** 区分无账目、无匹配和读取失败，分别提供「记一笔」「清除筛选」「重试」等动作。搜索框说明范围并提供可读的清空入口，结果就地更新，输入期间保持焦点。空状态在相应内容区呈现。
- **页面切换与返回。** 四个顶层页面分别保留筛选、滚动位置和适用的表单草稿。详情返回后恢复原列表位置，条件允许时恢复到原条目。用顶层导航、页面返回和安卓系统返回分别验证。顶层目的地提供程序可读的当前状态。
- **任务进度与加载。** 备份、导入、恢复和导出有可靠进度时显示实际百分比或处理数量，进度未知时给出当前动作。每个任务只显示一种进度反馈，结束时及时报告成功、失败或取消。骨架与真实内容结构、尺寸尽量一致，装饰占位对辅助技术隐藏。长时间等待提供文字状态，减弱动效时使用静态反馈。
- **账目列表、卡片与数据表。** 同类列表和卡片固定标题、摘要、金额与操作位置，详情箭头用于可进入详情的行。金额列右对齐，优先使用等宽数字。长说明可换行。窄屏优先重排卡片或纵向堆叠，保留金额、日期、类别等字段名及其无障碍关联。需要逐行编辑的内容使用独立表单。
- **即时反馈、键盘与读屏。** 按下时立即显示反馈，视觉过渡按 1.7。按钮的主次通过样式和语义表达，同组保持尺寸节奏。图标按钮提供可读名称，外接键盘可完成录入、筛选及弹窗操作，焦点始终可见。动态结果按需播报，装饰图标可从无障碍树隐藏。颜色角色在各页面保持一致，操作依靠文字、图标或其他可辨识线索。[Android 无障碍设计指南](https://developer.android.com/design/ui/mobile/guides/foundations/accessibility)

### 1.12 条件适用的组件行为

组件进入项目时，按本条与 1.1–1.10 一并验收。

| 组件 | 项目规则 |
|---|---|
| 开关 | 用于即时生效的二元设置。标签和开关组成一个整行可点的目标，读屏可获取名称和状态。批量提交场景明确何时应用，并提供对应操作。 |
| 复选框、单选按钮 | 复选框表达独立多选，单选按钮表达组内互斥。标签整行可点且可换行。单选组提供组名，选项顺序稳定。支持符合控件语义的键盘操作。 |
| 分段控件 | 用于少量同级视图或即时筛选。组内尺寸一致，选中态清楚且可读。按实际控件语义提供方向键等操作。 |
| 选择器、日期选择 | 常驻标签写清用途。长类别列表优先考虑搜索。日期优先采用平台选择体验与地区格式，清楚标出记账日期、区间起止。需要统一提交时说明应用时机。 |
| 滑块、步进器 | 显示当前值、范围和步长。要求精确输入时提供直接录入。步进器到达上下限时禁用对应按钮并保留位置。 |
| 工具栏、菜单 | 常用操作直接可见，次要操作进入「更多」。按用途分组，危险操作单独标识。菜单就近展开，关闭后恢复焦点，键盘能定位并执行菜单项。 |
| 工具提示、气泡 | 重要说明在触屏上可直接取得。气泡靠近触发控件，空间不足时调整方向，避免裁切。有交互内容时管理焦点，关闭后回到触发点。需要用户确认的决策使用弹窗。 |
| 可移除标签 | 提供可见移除入口。读屏名称说明移除哪项，支持键盘执行，删除后焦点停在合理位置。 |
| 面包屑、头像 | 有深层导航时，面包屑用于定位并支持窄屏折叠，当前页可被识别。头像承载身份时提供可读名称，身份和等级以文字说明。 |

WebView 自定义组件的键盘、焦点与语义实现可参照 [WAI-ARIA 组件交互模式](https://www.w3.org/WAI/ARIA/apg/patterns/)。

### 1.13 新增交互的验收场景

| 场景 | 验收动作 |
|---|---|
| 记账录入 | 用空值或无效值提交后修正，确认错误说明可读、金额和备注保留、焦点可定位。 |
| 删除与数据恢复 | 检查删除和覆盖影响提示、取消、支持时的撤销，以及操作失败后的重试路径。 |
| 搜索与返回 | 制造无匹配并恢复筛选。打开详情再返回及切换顶层页面，检查滚动位置、筛选与适用草稿。 |
| 数据任务 | 验证已知与未知进度、成功和失败反馈，以及存在取消入口时的取消结果。 |
| 可访问性 | 用 TalkBack、外接键盘、系统最大字体和减弱动效逐项检查适用场景。验证窄屏数据字段、即时按下态、可读状态与焦点回归。 |

---

## 2. 豁免清单

**规则：想违反上面任何一条，先在这里加一行。没登记的违反＝缺陷，不算风格选择。**

| 编号 | 豁免条款 | 范围 | 理由 | 日期 |
|---|---|---|---|---|
| **E-1** | 1.8 深色主题 | 全项目 | 本 App 是「雨夜/赛博朋克」单主题暗色界面，视觉方向由用户 2026-11-13 定稿，不做浅色版。**但 1.3 的对比度门槛不豁免。** | 2026-11-16 |
| **E-2** | 1.2 字体阶梯 | hero 超大金额 | hero 区超大金额属品牌表达，不套 MD3 阶梯。**但 11sp 下限与输入框 16sp 不豁免。** | 2026-11-16 |
| **E-3** | 1.5 导航栏 | 四 Tab | 四页结构是既定信息架构。**但「仅顶层导航」「不停用标签」「每项图标+文字」不豁免。** | 2026-11-16 |
| **E-4** | 1.1/1.6 标准组件形态 | 终端式 UI（2026-11-18 收窄） | 原豁免：刻意不用 Material 标准组件，改终端文本形态（2026-11-16）。**2026-11-18 用户裁决收窄**：允许圆角卡片（12–16px）与低透明度描边、微阴影，文本指令按钮保留；仍不引入 Material 26 色体系、spring 动效、elevation 体系与 FAB/ripple。**48dp 触摸目标与按下态反馈不豁免。** | 2026-11-18 修订 |

> 豁免只豁免**该条**，不豁免整节。任何新增豁免必须写理由和日期，**不接受口头豁免**。

---

## 3. 存量整改与验收状态

2026-11-29：旧版 styles.css 的 7 项字体阻断问题已修复，基线归零，npm run ui 默认启用严格模式。scripts/check-ui-runtime.py 检查有数据的三档宽度、表单名称、字号、控件尺寸与溢出，已覆盖统计子页、管理展开区和弹窗。浏览器键盘筛选及大字体弹窗已有专项验证。Android 实际 TalkBack、字号与系统栏仍待设备验收，上次 ADB 检查无连接设备。普通记账按钮放在页面操作区，底栏仅保留四个页面目的地。

### 2026-12-03 规范系统组织

- 入口为 CODEBUDDY.md，正文为本文件，历史记忆不覆盖规则。
- ui/rules.json 包含稳定的 android-* ID。既有 ID 不改名、不复用，拆分规则时新增 ID 并保留上级映射。
- ui/tokens.css、ui/components.js 为实际应用与状态页共享资源。构建时内联，dist/index.html 仍是离线单文件。
- dist/components.html 展示按钮、筛选、错误输入、流水、空状态和弹窗，并附规则与验收索引。使用模拟数据。
- npm run build 顺序执行严格静态检查、映射校验、页面构建、交互状态回归、大字体回归、账本交互回归和组件状态页测试。任何步骤失败会阻断。
- ui/acceptance.json 记录实际命令和结果。脚本通过仅证明其断言范围，规则总体保留 partial，真机证据按设备与场景单独记录。
- 真机记录至少包含设备型号、Android 版本、字体与导航设置、场景、实际结果、证据位置、测试时间和测试人。没有设备时记录 pending，不填写虚构结果。

### 2026-11-29 验收证据与待验证项

| 条款 | 当前证据 | 尚待验证 |
| --- | --- | --- |
| 1.1 热区与间距 | 三档宽度运行时检查覆盖可见按钮、表单、统计子页和展开区，同父控件间隔检查已加入 | 非同父容器的相邻目标间隔、真机触摸 |
| 1.2 字号 | 静态严格检查、普通及 200% 根字号浏览器回归通过 | Android 系统实际字体缩放与 TalkBack |
| 1.3 文字与非文字对比度 | 主页面及管理区文字专项检查、图片上层品牌与金额最亮底图上限检查 | 图形边界与全部动态错误状态对比度；运行时脚本 --states 已覆盖可见控件普通、悬停、焦点及按下状态 |
| 1.4 布局与安全区 | 三档宽度无横向溢出，横屏弹窗专项检查，Android inset 实现已编译 | 真机刘海、手势导航、软键盘及完整间距栅格逐项核验 |
| 1.5 底部导航 | 四目的地、图标与标签、64px 移动导航回归通过 | 图标填充选中态在真实屏幕的可辨识性 |
| 1.6 按钮 | 管理页主操作数量、危险操作确认、按下态代码已核对 | 全部视图和弹层的状态层视觉复核 |
| 1.7 动效 | 已实现减少动效，移除菜单透明起始态，动画下内容默认可见 | 全部动态效果的时长与闪烁频率复核 |
| 1.8 主题 | 按现有 E-1 单暗色主题豁免执行 | 不豁免对比度和输入框可读性 |
| 1.9 组件 | 输入框 56px、可滚动弹窗、错误描述关联及焦点恢复已有浏览器检查 | Android 实际读屏顺序、播报、系统返回键 |
| 1.10 自检 | npm run ui 默认严格模式，scripts/check-ui-runtime.py 为可重复运行的浏览器检查 | Android 无障碍扫描及人工真机验收 |

测试数据为隔离浏览器中的模拟流水。可通过 python scripts/check-ui-runtime.py --states 复跑控件状态检查，--font-scale 2 用于浏览器根字号放大检查。浏览器根字号放大不等同于 Android 非线性字体缩放。上表仍有待验证项目，当前状态不能宣称全面合规。

以下保留整改前的历史记录供追溯。

### 2026-11-16 历史存量

`npm run ui` 实测：**P0 共 7 项，全部在 `styles.css`**。已全部登记为基线（`scripts/ui-baseline.json`），不阻塞现有流程。

| 违规 | 数量 | 位置 |
|---|---|---|
| 字号低于最小字号 | 6 处 | `styles.css`（10px 类） |
| 输入框低于 16sp | 1 处 | `styles.css:897` — `[data-theme="cyber"] .input` / `.textarea` 为 **14px** |

**⚠️ 上一版此处写「P0 33 项」，已过时。** 原型 `账本新界面.html` 里那 26 项已在 2026-11-16 20:53 被整改完毕。删掉的四份文档（UI 违规清单等）已把 33 项的分层结论并到这里，不要再去翻旧账。

**唯一那处输入框违规为什么最要紧：**

| 影响 | 说明 |
|---|---|
| 输入字号 | 历史检查曾记录输入聚焦缩放风险，当前按项目字号阈值与 Android 设备上的实际行为验收 |
| 高度不足 | 容器高度也没到官方的 56dp |

**处理原则：**

- **不阻塞原型迭代。**门禁只拦新增，存量留到专项整改统一处理。
- `styles.css` / `app.js` / `index.html` 是正式源码，**按既有约定在用户确认前不动**。
- `10px` 那批多是等宽小字标签（状态栏、刻度、日志前缀）。整改时正确做法是**提到 12px（Label Small 类的则 11px）并重新分配间距**，不是简单替换数值——直接改会让布局挤在一起。改完跑 `npm run ui:baseline` 收缩基线。

---

## 4. 与既有项目约定的关系

本文件**不覆盖**以下既有约定，两者并行：

- 视觉方向（雨夜/黑客/赛博朋克）与三个反例目录 —— 见 `.workbuddy/memory/MEMORY.md`
- 中文不套全局等宽（只给数字列加等宽类）
- 零外部请求 / 零外部字体图片、`file://` 双击可开
- `visual_ledger_v1` 数据 key 与「分」单位不动
- 迭代就地覆盖 `账本新界面.html`，不新建文件

**冲突时怎么办：**

- **技术可行性以本文件为准**（48dp 就是 48dp，对比度 4.5:1 就是 4.5:1）。
- **视觉表达以既有约定为准**（霓虹绿就是霓虹绿，不能因为 Material 推荐 token 色就换掉）。

一句话：**本文件管「能不能用」，既有约定管「好不好看」。两边不许越界改对方。**

---

## 5. 快速对照

| 要求 | 本项目 | 状态 |
|---|---|---|
| 触摸目标 48×48dp | `.icon-button` 40px | 待修（E-4 只豁免形态，不豁免尺寸） |
| 文字 ≥11sp | `styles.css` 有 6 处 10px | 待修 |
| 输入框 ≥16sp | cyber 主题 14px | **待修，优先级最高** |
| 对比度 4.5:1 | 未实测 | 待测 |
| 不只靠颜色区分状态 | 收入/支出用绿/红 | **违规，优先修** |
| 动效降级 | `prefers-reduced-motion` 已提供 ✓ | 合规 |
| 安全区 | `env(safe-area-inset-bottom)` 已用 ✓ | 合规 |
| 底部导航 3–5 项 | 4 项 ✓ | 合规 |
| 支持系统字号缩放 | 全部写死 px，未用 rem | **待改，结构性欠账** |

---

## 6. 官方出处（要核数值就点这里，别再凭记忆）

**Android 移动端设计指南（中文镜像）**

> ⚠️ `developer.android.com` 在本机连不通（curl 返回 000），**一律用 `.google.cn` 镜像**，内容一致且带中文。

| 主题 | 链接 |
|---|---|
| 移动端总览 | `https://developer.android.google.cn/design/ui/mobile` |
| 布局基础 | `https://developer.android.google.cn/design/ui/mobile/guides/layout-and-content/layout-basics` |
| 栅格与单位（8dp 原文） | `https://developer.android.google.cn/design/ui/mobile/guides/layout-and-content/grids-and-units` |
| 应用解剖（三层结构） | `https://developer.android.google.cn/design/ui/mobile/guides/layout-and-content/app-anatomy` |
| 系统栏 | `https://developer.android.google.cn/design/ui/mobile/guides/foundations/system-bars` |
| 边到边 / 边衬区 | `https://developer.android.google.cn/design/ui/mobile/guides/foundations/edge-to-edge` |
| 沉浸式内容 | `https://developer.android.google.cn/design/ui/mobile/guides/layout-and-content/immersive-content` |
| **无障碍（48dp/12sp/4.5:1 原文）** | `https://developer.android.google.cn/design/ui/mobile/guides/foundations/accessibility` |
| 术语库（dp/sp 定义） | `https://developer.android.google.cn/design/ui/mobile/guides/foundations/glossary` |
| 组件总览 | `https://developer.android.google.cn/design/ui/mobile/guides/components/material-overview` |

**Material Design 3（`m3.material.io`）**

> ⚠️ **M3 全站是 SPA，`WebFetch` 只返回页面标题（内容为空），必须用浏览器渲染后读 `innerText`。**
> ⚠️ **token 表默认折叠**，不点 `expand_all` 只能抓到空壳（如导航栏页 6674 → 8038 字符）。

| 主题 | 链接 |
|---|---|
| 字号阶梯（15 级） | `https://m3.material.io/styles/typography/type-scale-tokens` |
| 圆角阶梯（10 级） | `https://m3.material.io/styles/shape/corner-radius-scale` |
| 颜色角色（26 个） | `https://m3.material.io/styles/color/roles` |
| 动效（已停维护） | `https://m3.material.io/styles/motion/easing-and-duration/tokens-specs` |
| 状态图层 | `https://m3.material.io/foundations/interaction/states/state-layers` |
| 导航栏规格 | `https://m3.material.io/components/navigation-bar/specs` |
| 导航栏指南 | `https://m3.material.io/components/navigation-bar/guidelines` |
| 按钮规格 | `https://m3.material.io/components/buttons/specs` |
| 输入框规格 | `https://m3.material.io/components/text-fields/specs` |
| 对话框规格 | `https://m3.material.io/components/dialogs/specs` |
| 断点 | `https://m3.material.io/foundations/layout/breakpoints` |

**规则：本文件里每一个数值，都必须能在上面某一页里点到原文。点不到就别写进强制令，标「待核」。**

---

## 7. 本项目与 Material 的真实关系（重要，别搞错目标）

**这个项目拿不到，也不需要 Material 全合规。**

交付物是刻意不做 Material 组件的赛博朋克终端风：没有填充按钮、没有 FAB、没有 ripple、四 Tab 自定义、卡片改成横线分节。E-1 与 E-4 已经把这条写清楚了。

所以 Material 规范对本项目**只剩一个作用**：

> **提供可读性与可达性的底线** —— 48dp、12sp、4.5:1、3:1、16dp 边距、16px 输入框。
> 这些跟主题无关，是任何界面都必须成立的。

其余部分（26 色体系、组件形态、spring 动画、elevation、动态取色）**套进来只会把赛博朋克洗成 Google 风格**。历史上前三版被否就是这个死法。

**一句话**：本项目的 Material 合规度天然约 30%，剩下 70% 是有意偏离。**不要拿 100% 去要求它。**

---

*本文件的位置决定其效力：项目根目录 + `CODEBUDDY.md` 引用，随每次对话生效。改动需告知用户。*