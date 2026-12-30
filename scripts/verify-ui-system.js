const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const rules = JSON.parse(fs.readFileSync(path.join(root, "ui/rules.json"), "utf8"));
const acceptancePath = path.join(root, "ui/acceptance.json");
const acceptance = JSON.parse(fs.readFileSync(acceptancePath, "utf8"));
const ids = new Set();
for (const rule of rules.rules) {
  if (ids.has(rule.id) || !/^android-[a-z0-9-]+$/.test(rule.id)) throw Error("Invalid rule ID " + rule.id);
  ids.add(rule.id);
  const sourceText = fs.readFileSync(path.join(root, rule.source.path), "utf8");
  if (!sourceText.includes("### " + rule.source.section + " ")) throw Error("Missing rule section " + rule.id);
  for (const file of [rule.source.path, ...rule.implementation, ...rule.tests]) {
    if (!fs.existsSync(path.join(root, file))) throw Error("Missing mapping " + file);
  }
  if (!acceptance.records.some(record => record.ruleId === rule.id)) throw Error("Missing acceptance " + rule.id);
}
if (new Set(acceptance.records.map(record => record.ruleId)).size !== acceptance.records.length ||
    acceptance.records.some(record => !ids.has(record.ruleId))) throw Error("Invalid acceptance rule mapping");
const commands = [
  [process.execPath, ["scripts/check-ui.js", "--strict"]],
  [process.execPath, ["scripts/build-web.js", "--catalog"]],
  ["python", ["-X", "utf8", "scripts/check-ui-runtime.py", "--states"]],
  ["python", ["-X", "utf8", "scripts/check-ui-runtime.py", "--font-scale", "2"]],
  ["python", ["-X", "utf8", "scripts/check-ledger-interactions.py"]],
  ["python", ["-X", "utf8", "scripts/check-quick-entry.py"]],
  ["python", ["-X", "utf8", "scripts/check-drawer.py"]],
  ["python", ["-X", "utf8", "scripts/check-ui-catalog.py"]],
  ["python", ["-X", "utf8", "scripts/check-theme.py"]],
  ["python", ["-X", "utf8", "scripts/check-trend.py"]],
  ["python", ["-X", "utf8", "scripts/check-reports.py"]],
  ["python", ["-X", "utf8", "scripts/check-layout.py"]],
  ["python", ["-X", "utf8", "scripts/check-detail-terminal.py"]],
];
fs.mkdirSync(path.join(root, "artifacts"), { recursive: true });
const results = [];
for (const [binary, args] of commands) {
  const started = Date.now();
  const result = spawnSync(binary, args, { cwd: root, stdio: "inherit", env: process.env });
  results.push({ command: [binary === process.execPath ? "node" : binary, ...args].join(" "), status: result.status === 0 ? "passed" : "failed", durationMs: Date.now() - started, at: new Date().toISOString() });
  if (result.error || result.status !== 0) {
    acceptance.lastRun = { status: "failed", checks: results };
    fs.writeFileSync(path.join(root, "artifacts", "acceptance.json"), JSON.stringify(acceptance, null, 2) + "\n");
    process.exit(result.status || 1);
  }
}
acceptance.lastRun = { status: "passed", checks: results };
for (const record of acceptance.records) {
  const rule = rules.rules.find(item => item.id === record.ruleId);
  record.status = "partial";
  record.evidence = results.filter(result => rule.tests.some(test => result.command.includes(test))).map(result => ({ command: result.command, at: result.at, status: result.status }));
}
fs.writeFileSync(path.join(root, "artifacts", "acceptance.json"), JSON.stringify(acceptance, null, 2) + "\n");
const finalBuild = spawnSync(process.execPath, ["scripts/build-web.js"], { cwd: root, stdio: "inherit" });
if (finalBuild.status !== 0) process.exit(finalBuild.status || 1);
console.log("Automated gate passed. Manual Android acceptance remains separately recorded.");
