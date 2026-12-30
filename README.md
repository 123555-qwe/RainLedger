<div align="center">

<img src="docs/screenshots/cover.png" width="100%" alt="夜账 RainLedger · 雨夜终端，月度支出与预算总览">

### [下载 Android 安装包 · v1.0.5](https://github.com/123555-qwe/RainLedger/releases/download/v1.0.5/RainLedger-1.0.5.apk)

Android 6.0 及以上　·　[版本说明与校验值](https://github.com/123555-qwe/RainLedger/releases/tag/v1.0.5)　·　[运行网页版](#在电脑上运行)　·　[使用许可](LICENSE)

</div>

**夜账 RainLedger** 是一款无需注册的离线记账应用。记下早上的一杯咖啡，看看这个月还剩多少预算，再从消费日历和年度报告里回顾钱花在了哪里。

> **用过同包名调试版？** 正式版签名不同。请先把 JSON 备份导出到应用目录外并确认文件可读，再卸载调试版、安装正式版并恢复账本。卸载会清除应用内数据。

## 应用截图

| 月度总览 | 收支明细 | 分类统计 |
| :---: | :---: | :---: |
| [![首页显示本月收支和预算进度](docs/screenshots/overview.png)](docs/screenshots/overview.png) | [![按日期查看、搜索和筛选交易](docs/screenshots/details.png)](docs/screenshots/details.png) | [![支出占比环形图及分类排名](docs/screenshots/stats.png)](docs/screenshots/stats.png) |
| 查看结余与剩余预算 | 按分类、账户或备注筛选 | 找出花费最多的类别 |

<details>
<summary><b>查看快捷记账和账本管理</b></summary>

<p align="center">
<img src="docs/screenshots/add.png" width="38%" alt="快捷记账面板，输入金额与选择分类">
<img src="docs/screenshots/data.png" width="38%" alt="账本管理，分类、周期账单、备份恢复和其他设置">
</p>

</details>

截图来自应用的移动端网页界面，使用虚构账单。安装包不包含这些演示流水。

## 从第一笔开始

1. 点 **记账**，选支出、收入或转账，输入金额和分类。补录多笔时可选 **记完继续**。
2. 在 **总览** 设置月度预算。打开 **统计**，查看消费日历、月度趋势和年度报告。
3. 在 **账本 → 备份恢复** 导出 JSON。Android 用户还可以选择自动备份目录。换机前请保留一份独立备份。

## 在电脑上运行

安装 Node.js 和 npm。在项目根目录运行以下命令。

```sh
npm ci
npm run build
```

在本机打开生成的 `dist/index.html`。复制网页版时请将同目录的 river.png 一起带走。浏览器数据与本机浏览器配置和访问地址相关，清理站点数据或移动文件前先导出 JSON。

## Android 调试版

准备 JDK 17、Android SDK 35 和平台工具，设置 ANDROID_HOME。Windows 下在项目根目录运行 `npm run android:debug`。其他平台依次运行以下命令。

```sh
npm run build
npm run cap:sync
cd android
sh gradlew assembleDebug
```

输出位于 `android/app/build/outputs/apk/debug/app-debug.apk`。应用 ID 为 `app.rainledger.android`。调试包用于本地测试。它拥有独立的应用数据目录，旧版用户如需迁移，请先在旧版导出 JSON，再在新版的备份恢复中导入，核对笔数和余额后保留原备份。

## 检查与开发

- 主入口为 [账本新界面.html](账本新界面.html)，共享样式与组件位于 ui/，构建脚本位于 scripts/。
- `npm run ui` 执行静态检查。`npm run build` 会重建 dist/，不要在其中存放账单。
- 完整回归需 Python 3 和 Playwright。依次运行 `python -m pip install playwright`、`python -m playwright install chromium`、`npm run verify`。测试使用隔离浏览器与模拟数据。内部组件页和检查结果保存在 artifacts/，不随应用打包。
- Android 真机需另外验证系统文件选择、自动备份、字体缩放和无障碍操作。

## 数据与隐私

账单存放在当前浏览器或应用的本地存储中，无需注册。应用未对本地账单及 JSON、CSV 文件额外加密。选择云盘或同步目录时，存储服务可能同步导出的文件。Android 版关闭了清单中的系统自动备份选项，仍可在应用内选择备份目录。请勿在公开问题、提交或截图中附带个人账单。

## 非商业使用许可

本项目采用源码可见的[夜账 RainLedger 非商业使用许可 1.0](LICENSE)。个人和家庭可免费记账，也可为非商业目的学习、修改和免费分享许可覆盖的代码。分发时须附上许可全文并保留署名，修改版须注明变更。

**商业使用须事先获得相关权利人的单独书面许可。** 包括企业内部业务记账、收费应用、广告变现、商业托管和有偿客户交付。申请时请说明使用主体、产品、用途、分发方式及盈利模式。未获回复不代表获得许可。

第三方代码遵循各自的许可证。图片、图标、字体及商标不在上述授权范围内。完整条款以 LICENSE 为准。
