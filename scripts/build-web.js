const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

try {
  const source = fs.readFileSync(path.join(root, "账本新界面.html"), "utf8");
  const migration = fs.readFileSync(path.join(__dirname, "ledger-migration.js"), "utf8");
  if (!source.includes("</head>") || !migration.trim() || /<\/script/i.test(migration)) {
    throw new Error("无法生成带旧账迁移的入口");
  }
  if (fs.existsSync(dist) && fs.lstatSync(dist).isSymbolicLink()) {
    throw new Error("构建目录不能是链接");
  }
  const composed = source
    .replace('<script src="ui/reports.js"></script>', () => "<script>\n" + fs.readFileSync(path.join(root, "ui/reports.js"), "utf8") + "\n</script>")
    .replace('<link rel="stylesheet" href="ui/tokens.css">', () => "<style>\n" + fs.readFileSync(path.join(root, "ui/tokens.css"), "utf8") + "\n</style>")
    .replace('<script src="ui/components.js"></script>', () => "<script>\n" + fs.readFileSync(path.join(root, "ui/components.js"), "utf8") + "\n</script>");
  const themed = composed.replace('<link rel="stylesheet" href="ui/theme.css">', () => "<style>\n" + fs.readFileSync(path.join(root, "ui/theme.css"), "utf8") + "\n</style>");
  const entry = themed.replace("</head>", () => "<script>\n" + migration + "\n</script>\n</head>");
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist);
  fs.copyFileSync(path.join(root, "ui/river.png"), path.join(dist, "river.png"));
  fs.writeFileSync(path.join(dist, "index.html"), entry);
  if (process.argv.includes("--catalog")) {
    const preview = path.join(root, "artifacts", "catalog");
    fs.mkdirSync(preview, {recursive: true});
    fs.copyFileSync(path.join(dist, "river.png"), path.join(preview, "river.png"));
    const rules = JSON.parse(fs.readFileSync(path.join(root, "ui/rules.json"), "utf8"));
    let catalog = fs.readFileSync(path.join(root, "ui/catalog.html"), "utf8");
    catalog = catalog.replace('<link rel="stylesheet" href="tokens.css">', () => "<style>\n" + fs.readFileSync(path.join(root, "ui/tokens.css"), "utf8") + "\n</style>")
      .replace('<script src="components.js"></script>', () => "<script>\n" + fs.readFileSync(path.join(root, "ui/components.js"), "utf8") + "\n</script>")
      .replace('<link rel="stylesheet" href="theme.css">', () => "<style>\n" + fs.readFileSync(path.join(root, "ui/theme.css"), "utf8") + "\n</style>")
      .replace("<!--APP_STYLE-->", () => Array.from(source.matchAll(/<style>[\s\S]*?<\/style>/g), match => match[0]).join("\n"))
      .replace("/*RULE_DATA*/{}", () => JSON.stringify({ ...rules, acceptance: JSON.parse(fs.readFileSync(path.join(root, "ui/acceptance.json"), "utf8")) }).replace(/</g, "\\u003c"));
    fs.writeFileSync(path.join(preview, "components.html"), catalog);
  }
  console.log("[build-web] OK：Web 与 Android 共用新版账本入口");
} catch (error) {
  console.error("[build-web] FAIL：" + error.message);
  process.exitCode = 1;
}
