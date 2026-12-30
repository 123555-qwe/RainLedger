# 夜账 RainLedger

一款面向 Android 和浏览器的本地记账应用。雨夜终端提供快捷记账、收支明细、月度统计、预算、周期账单和备份恢复。金额以分存储，界面使用原生 JavaScript 和 CSS，Android 端由 Capacitor 6 承载。

## 在电脑上运行

安装 Node.js 和 npm。在项目根目录运行以下命令。

```sh
npm ci
npm run build
```

打开 [网页版](dist/index.html)。复制网页版时请将同目录的 river.png 一起带走。浏览器数据与本机浏览器配置和访问地址相关，清理站点数据或移动文件前先导出 JSON。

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

## 发布状态

当前为本地候选版本。公开前需核实素材授权、补齐第三方声明并公布商业授权联系方式。
