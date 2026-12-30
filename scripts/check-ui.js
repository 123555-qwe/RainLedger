#!/usr/bin/env node
/**
 * UI 规范合规校验 · Android / Material Design
 *
 * 本项目交付物是 app-debug.apk（Capacitor + WebView）。
 * 因此基线取 Material Design，不是 Apple HIG。
 *   · 触摸目标 48×48 dp（Apple 的 44pt 更松，不适用）
 *   · 正文 16 sp，最小 11 sp
 *   · 屏幕边距 16 dp，基础栅格 4 dp
 * 单位换算：CSS px 在 Android WebView 默认缩放下 = dp。
 *
 * 用法：
 *   npm run ui              校验。存在「新增 P0」则退出码 1（拦截）
 *   npm run ui:baseline     把当前 P0 状态记为基线（存量豁免）
 *   npm run ui:strict       严格模式：连存量也拦（专项整改完成后切到这个）
 *
 * 基线机制（为什么需要）：
 *   项目已有 30+ 处存量违规（10px 小字等）。若直接硬拦，现有构建立刻失败、
 *   视觉迭代全停。基线让门禁「今天就能生效」：存量放行，新代码一行都不能违规。
 *
 * 比对方式：按「规则类别 + 文件」计数。
 *   不用消息内容做指纹——同一文件里所有「字号过小」归一后会撞成同一条，
 *   新增的 8px 会被误判成已存在的 10px，门禁等于失效。（踩过）
 *
 * 退出码：0 = 无新增 P0；1 = 存在新增 P0
 *
 * 局限：静态扫描只能抓字号/视口/触摸尺寸/动效这类硬指标。
 *       对比度、颜色语义、TalkBack 标签无法静态判定，列入人工检查项。
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASELINE_PATH = path.join(__dirname, 'ui-baseline.json');
const WRITE_BASELINE = process.argv.includes('--baseline');
const STRICT = process.argv.includes('--strict');

// 受管文件：项目内所有交付给用户看/用的前端产物
const TARGETS = [
  '账本新界面.html',
  'ui/tokens.css',
  'ui/theme.css',
  'ui/components.js',
  'ui/catalog.html',
];

// Material 硬阈值（依据见 docs/Android_Material_强制令.md）
const MD = {
  MIN_TEXT_SP: 11,      // 绝对下限 Label Small
  BODY_SP: 16,          // 正文 Body Large
  TOUCH_MIN: 48,        // 最小触摸目标 48x48 dp（Material 原文）
  TOUCH_VISUAL: 40,     // 按钮视觉高度可 40，但热区要补到 48
  INPUT_MIN_SP: 16,     // 输入框正文 16sp
  MARGIN: 16,           // 手机屏幕边距
};

// 规则类别（必须细化到可区分，否则基线计数会混淆）
const RULE = {
  FONT_SMALL: 'FONT-低于最小字号',
  FONT_INPUT: 'FONT-输入框低于16sp',
  FONT_NO_BODY: 'FONT-缺正文层级',
  FONT_STACK: 'FONT-字体栈无系统字体',
  TOUCH_FLOOR: 'TOUCH-低于48dp',
  TOUCH_VISUAL: 'TOUCH-视觉低于40dp',
  VIEW_NO_ZOOM: 'VIEW-禁用缩放',
  VIEW_FIT: 'VIEW-缺viewport-fit',
  SAFE_AREA: 'VIEW-缺安全区适配',
  MOTION: 'MOTION-缺动效降级',
  APPEARANCE: 'APPEARANCE-缺深色主题',
};

const p0 = [];
const p1 = [];
const passes = [];

const addP0 = (file, line, rule, msg) => p0.push({ file, line, rule, msg });
const addP1 = (file, line, rule, msg) => p1.push({ file, line, rule, msg });
const ok = msg => passes.push(msg);

const read = rel => {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
};

const lineOf = (text, i) => text.slice(0, i).split('\n').length;

// 选择器清洗：去注释、压空白，避免多行选择器污染输出
const cleanSel = s =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);

/* ---------- 1. 视口 ---------- */
function checkViewport(file, text) {
  if (!/\.html?$/i.test(file)) return;
  const re = /<meta[^>]+name=["']viewport["'][^>]*>/gi;
  let m;
  let found = false;
  while ((m = re.exec(text))) {
    found = true;
    const tag = m[0];
    const ln = lineOf(text, m.index);

    if (/user-scalable\s*=\s*(no|0)/i.test(tag)) {
      addP0(file, ln, RULE.VIEW_NO_ZOOM,
        '禁止 user-scalable=no。必须允许用户放大至 200%。');
    }
    const mx = /maximum-scale\s*=\s*([\d.]+)/i.exec(tag);
    if (mx && parseFloat(mx[1]) < 2) {
      addP0(file, ln, RULE.VIEW_NO_ZOOM,
        `maximum-scale=${mx[1]} 小于 2，要求至少支持放大 200%。`);
    }
    if (!/viewport-fit\s*=\s*cover/i.test(tag)) {
      addP1(file, ln, RULE.VIEW_FIT,
        '缺少 viewport-fit=cover，无法铺满状态栏/手势导航条区域。建议加上。');
    }
  }
  if (found) ok(`${file}：视口未禁用缩放`);
}

/* ---------- 2. 安全区 ---------- */
function resolvedStyles(file, text) {
  let styles = text;
  if (/\.html?$/i.test(file)) {
    for (const match of text.matchAll(/<link\b[^>]*href=["']([^"'?#]+\.css)(?:[?#][^"']*)?["'][^>]*>/gi)) {
      const linked = path.resolve(ROOT, path.dirname(file), match[1]);
      const relative = path.relative(ROOT, linked);
      if (!relative.startsWith('..') && !path.isAbsolute(relative) && fs.existsSync(linked)) {
        styles += fs.readFileSync(linked, 'utf8');
      }
    }
  }
  return styles;
}
function checkSafeArea(file, text) {
  if (!/\.(html?|css)$/i.test(file)) return;
  const cover = /viewport-fit\s*=\s*cover/i.test(text);
  const styles = resolvedStyles(file, text);
  const inset = /env\(\s*safe-area-inset/i.test(styles);
  if (cover && !inset) {
    addP1(file, 0, RULE.SAFE_AREA,
      '声明了 viewport-fit=cover 但未使用 env(safe-area-inset-*)，内容会顶到状态栏/手势导航条下。');
  }
  if (inset) ok(`${file}：已用 safe-area-inset 适配安全区`);
}

/* ---------- 3. 字号下限 ---------- */
function checkFontSizes(file, text) {
  const re = /font-size\s*:\s*([\d.]+)\s*(px|sp|rem)/gi;
  let m;
  let min = Infinity;
  let hasBody = false;
  while ((m = re.exec(text))) {
    let px = parseFloat(m[1]);
    if (/rem/i.test(m[2])) px = px * 16; // 1rem = 16px 基准
    if (px < min) min = px;
    if (px >= MD.BODY_SP) hasBody = true;
    if (px < MD.MIN_TEXT_SP) {
      addP0(file, lineOf(text, m.index), RULE.FONT_SMALL,
        `font-size: ${m[1]}${m[2]} 低于 Material 最小字号 ${MD.MIN_TEXT_SP}sp。`);
    }
  }
  if (!hasBody && min !== Infinity) {
    addP1(file, 0, RULE.FONT_NO_BODY,
      `无 >=${MD.BODY_SP}px 字号，正文层级缺失（Material 正文 Body Large = ${MD.BODY_SP}sp）。`);
  }
  if (min !== Infinity && min >= MD.MIN_TEXT_SP) {
    ok(`${file}：最小字号 ${min}px，未低于 ${MD.MIN_TEXT_SP}sp`);
  }
}

/* ---------- 4. 输入框字号 ---------- */
function checkInputFontSize(file, text) {
  if (!/\.(html?|css|js)$/i.test(file)) return;

  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let r;
  let hits = 0;
  while ((r = ruleRe.exec(text))) {
    const sel = r[1];
    if (!/(input|textarea|select)/i.test(sel)) continue;
    const fsMatch = /font-size\s*:\s*([\d.]+)\s*(px|sp|rem)/gi.exec(r[2]);
    if (!fsMatch) continue;
    hits++;
    let px = parseFloat(fsMatch[1]);
    if (/rem/i.test(fsMatch[2])) px = px * 16;
    if (px < MD.INPUT_MIN_SP) {
      addP0(file, lineOf(text, r.index), RULE.FONT_INPUT,
        `输入控件「${cleanSel(sel)}」字号 ${fsMatch[1]}${fsMatch[2]} < ${MD.INPUT_MIN_SP}sp，手机上打字吃力且易误触。`);
    }
  }
  if (hits) ok(`${file}：输入控件字号已声明 ${hits} 处`);
}

/* ---------- 5. 触控目标 ---------- */
function checkTouchTargets(file, text) {
  if (!/\.(css|html?)$/i.test(file)) return;

  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let r;
  let checked = 0;
  while ((r = ruleRe.exec(text))) {
    const sel = r[1];
    const body = r[2];
    // Non-interactive decorations do not define the parent control's hit area.
    if (/pointer-events\s*:\s*none\b/i.test(body) &&
        sel.split(',').every(part => /::(?:before|after)\s*$/i.test(part.trim()))) continue;
    if (!/(button|\ba\b|input|select|textarea|\.btn|\.tab|role=["']?button)/i.test(sel)) continue;

    const h = /(?:^|[;\s])(?:min-)?height\s*:\s*([\d.]+)\s*px/gi.exec(body);
    const w = /(?:^|[;\s])(?:min-)?width\s*:\s*([\d.]+)\s*px/gi.exec(body);
    if (!h && !w) continue;
    checked++;

    const ln = lineOf(text, r.index);
    const name = cleanSel(sel);
    const check = (val, dim) => {
      if (val === null) return;
      if (val < MD.TOUCH_VISUAL) {
        addP0(file, ln, RULE.TOUCH_FLOOR,
          `可点击元素「${name}」${dim} ${val}px 低于 Material 最低要求（视觉 ${MD.TOUCH_VISUAL}dp / 热区 ${MD.TOUCH_MIN}dp）。`);
      } else if (val < MD.TOUCH_MIN) {
        addP1(file, ln, RULE.TOUCH_VISUAL,
          `可点击元素「${name}」${dim} ${val}px < ${MD.TOUCH_MIN}dp，须用 padding 把热区补到 ${MD.TOUCH_MIN}。`);
      }
    };
    check(h ? parseFloat(h[1]) : null, '高度');
    check(w ? parseFloat(w[1]) : null, '宽度');
  }
  if (checked) ok(`${file}：已声明尺寸的可点击元素 ${checked} 处`);
}

/* ---------- 6. 动效降级 ---------- */
function checkReducedMotion(file, text) {
  if (!/@keyframes|animation\s*:|transition\s*:/i.test(text)) return;
  if (!/prefers-reduced-motion/i.test(text)) {
    addP0(file, 0, RULE.MOTION,
      '有动画/过渡但未提供 prefers-reduced-motion 降级。「移除动画」开启的用户会看到不该动的动效。');
  } else {
    ok(`${file}：已提供 prefers-reduced-motion 降级`);
  }
}

/* ---------- 7. 深色主题（E-1 已豁免，仅 P1 提示） ---------- */
function checkAppearance(file, text) {
  if (!/\.(css|html?)$/i.test(file)) return;
  if (!/prefers-color-scheme/i.test(text)) {
    addP1(file, 0, RULE.APPEARANCE,
      '未声明 prefers-color-scheme。Material 要求双主题，本项目按豁免 E-1 仅走暗色，此提示可忽略。');
  } else {
    ok(`${file}：已声明主题适配`);
  }
}

/* ---------- 8. 字体栈 ---------- */
function checkFontFamily(file, text) {
  text = resolvedStyles(file, text);
  if (!/\.(css|html?)$/i.test(file)) return;
  if (!/font-family/i.test(text)) return;
  // Android 基线：Roboto / Noto Sans / system-ui 都算合格
  if (!/Roboto|Noto Sans|system-ui|sans-serif/i.test(text)) {
    addP1(file, 0, RULE.FONT_STACK,
      '字体栈未含 Android 系统字体（Roboto / Noto Sans / system-ui）。');
  } else {
    ok(`${file}：字体栈已含 Android 可用字体`);
  }
}

/* ---------- 执行 ---------- */
const scanned = [];
for (const file of TARGETS) {
  const text = read(file);
  if (text === null) continue;
  scanned.push(file);
  checkViewport(file, text);
  checkSafeArea(file, text);
  checkFontSizes(file, text);
  checkInputFontSize(file, text);
  checkTouchTargets(file, text);
  checkReducedMotion(file, text);
  checkAppearance(file, text);
  checkFontFamily(file, text);
}

/* ---------- 颜色 ---------- */
const C = {
  red: s => `\x1b[31m${s}\x1b[0m`,
  yellow: s => `\x1b[33m${s}\x1b[0m`,
  green: s => `\x1b[32m${s}\x1b[0m`,
  gray: s => `\x1b[90m${s}\x1b[0m`,
  bold: s => `\x1b[1m${s}\x1b[0m`,
};

/* ---------- 按「规则+文件」计数 ---------- */
const tally = list => {
  const map = {};
  list.forEach(p => {
    const k = `${p.rule}||${p.file}`;
    map[k] = (map[k] || 0) + 1;
  });
  return map;
};
const current = tally(p0);

/* ---------- 写基线 ---------- */
if (WRITE_BASELINE) {
  const data = {
    _comment: 'UI 规范存量违规基线（Android / Material）。由 npm run ui:baseline 生成。按「规则+文件」计数比对，新增即拦截。',
    generatedAt: new Date().toISOString().slice(0, 10),
    total: p0.length,
    counts: current,
  };
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log('');
  console.log(C.green(C.bold(`已写入基线：${p0.length} 项 → scripts/ui-baseline.json`)));
  console.log('');
  process.exit(0);
}

/* ---------- 读基线 ---------- */
let base = null;
if (fs.existsSync(BASELINE_PATH)) {
  try {
    base = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  } catch (e) {
    console.log(C.yellow(`警告：基线无法解析（${e.message}），按无基线处理。`));
  }
}
const baseCounts = (base && base.counts) || {};

/* ---------- 计算存量 / 新增 ---------- */
// 对每个 (规则,文件) 组：超出基线的部分算新增，基线内算存量
const seen = {};
const fresh = [];
p0.forEach(p => {
  const k = `${p.rule}||${p.file}`;
  seen[k] = (seen[k] || 0) + 1;
  const allowed = STRICT ? 0 : (baseCounts[k] || 0);
  if (seen[k] > allowed) fresh.push(p);
});
const legacyCount = p0.length - fresh.length;
const fixedGroups = Object.entries(baseCounts).filter(
  ([k, n]) => n > (current[k] || 0)
);

/* ---------- 输出 ---------- */
console.log('');
console.log(C.bold('UI 规范合规校验 · Android / Material Design'));
console.log(C.gray(`扫描 ${scanned.length} 个文件：${scanned.join(', ')}`));
if (base && !STRICT) {
  console.log(C.gray(`基线：${base.total} 项存量（${base.generatedAt}）`));
}
if (STRICT) console.log(C.yellow('严格模式：存量违规同样拦截'));
console.log('');

if (fresh.length) {
  const label = STRICT ? 'P0 违规（严格模式，含存量）' : '新增 P0 违规 —— 不得提交';
  console.log(C.red(C.bold(`✗ ${label}：${fresh.length} 项`)));
  fresh.forEach(p => {
    const loc = p.line ? `${p.file}:${p.line}` : p.file;
    console.log(`  ${C.red('✗')} ${C.gray(`[${p.rule}]`)} ${loc}`);
    console.log(`    ${p.msg}`);
  });
  console.log('');
}

if (legacyCount > 0) {
  console.log(C.yellow(`△ 存量 P0 ${legacyCount} 项（已登记基线，不阻塞，待专项整改）`));
  const g = {};
  p0.slice(0).forEach(p => {
    const k = p.rule;
    g[k] = g[k] || new Set();
    g[k].add(p.file);
  });
  Object.entries(g).forEach(([rule, files]) => {
    const n = p0.filter(x => x.rule === rule).length;
    const inBase = Object.entries(baseCounts)
      .filter(([k]) => k.startsWith(rule + '||'))
      .reduce((s, [, v]) => s + v, 0);
    console.log(C.gray(`  · [${rule}] ${n} 处（基线 ${inBase}）— ${[...files].join(', ')}`));
  });
  console.log('');
}

if (fixedGroups.length) {
  console.log(C.green(C.bold('✓ 基线内已有修复，建议 npm run ui:baseline 收缩基线')));
  fixedGroups.forEach(([k, n]) => {
    const [rule, file] = k.split('||');
    console.log(C.gray(`  · [${rule}] ${file}：${baseCounts[k]} → ${current[k] || 0}`));
  });
  console.log('');
}

if (p1.length) {
  console.log(C.yellow(C.bold(`P1 建议 ${p1.length} 项（需书面豁免或修复，不阻塞）`)));
  p1.forEach(p => {
    const loc = p.line ? `${p.file}:${p.line}` : p.file;
    console.log(`  ${C.yellow('!')} ${C.gray(`[${p.rule}]`)} ${loc}`);
    console.log(`    ${p.msg}`);
  });
  console.log('');
}

console.log(C.green(C.bold(`通过项 ${passes.length}`)));
passes.forEach(s => console.log(`  ${C.green('✓')} ${C.gray(s)}`));
console.log('');

console.log(C.gray('无法静态校验、每次交付需人工过一遍：'));
console.log(C.gray('  · 对比度是否达 4.5:1（小字）/ 3:1（>=18pt 或加粗），图标与组件边界也要 3:1'));
console.log(C.gray('  · 状态是否仅靠颜色区分（收支不能只靠绿/红，须加图标或文字）'));
console.log(C.gray('  · 每个视图主行动按钮是否 <=1 个'));
console.log(C.gray('  · 破坏性操作是否与主按钮同权重'));
console.log(C.gray('  · TalkBack 是否有可读标签（contentDescription / aria-label）'));
console.log(C.gray('  · 文字是否随系统字号缩放（是否全写死 px、未用 rem）'));
console.log('');

if (fresh.length) {
  const msg = STRICT
    ? `结论：未通过。${fresh.length} 项 P0 必须修复。`
    : `结论：未通过。${fresh.length} 项新增 P0 必须修复。`;
  console.log(C.red(C.bold(msg)));
  process.exit(1);
} else {
  const tail = legacyCount ? C.yellow(`（存量 ${legacyCount} 项待整改）`) : '';
  console.log(C.green(C.bold('结论：通过。无新增违规。')) + tail);
  process.exit(0);
}
