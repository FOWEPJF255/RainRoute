'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const publicDir = path.join(root, 'public');
const docsDir = path.join(root, 'docs');

const normalize = text => text.replace(/\r\n/g, '\n');

function checkStaticSync(repoRoot = root) {
  const pub = path.join(repoRoot, 'public');
  const docs = path.join(repoRoot, 'docs');
  const { catalogue } = require(path.join(repoRoot, 'src', 'catalogue.cjs'));
  const plannerSource = fs.readFileSync(path.join(repoRoot, 'src', 'planner.cjs'), 'utf8');
  const exportLine = 'module.exports = { plan, travel, normalizeScenario };';
  if (!plannerSource.includes(exportLine)) {
    throw new Error('Planner export changed; static build must be reviewed.');
  }

  const diffs = [];
  for (const file of ['app.js', 'style.css', 'tokens.css']) {
    const pubPath = path.join(pub, file);
    const docsPath = path.join(docs, file);
    if (!fs.existsSync(docsPath)) {
      diffs.push(`missing docs/${file}`);
      continue;
    }
    const a = normalize(fs.readFileSync(pubPath, 'utf8'));
    const b = normalize(fs.readFileSync(docsPath, 'utf8'));
    if (a !== b) diffs.push(`drift in docs/${file} vs public/${file}`);
  }

  const expectedHtml = normalize(
    fs.readFileSync(path.join(pub, 'index.html'), 'utf8')
      .replaceAll('href="/tokens.css"', 'href="./tokens.css"')
      .replaceAll('href="/style.css"', 'href="./style.css"')
      .replaceAll('src="/app.js"', 'src="./static-engine.js" defer></script>\n  <script src="./app.js"')
      .replace('href="/" aria-label', 'href="./" aria-label')
  );
  const actualHtml = fs.existsSync(path.join(docs, 'index.html'))
    ? normalize(fs.readFileSync(path.join(docs, 'index.html'), 'utf8'))
    : null;
  if (actualHtml !== expectedHtml) diffs.push('drift in docs/index.html');

  const expectedEngine = normalize(`// Generated from src/planner.cjs. All catalogue facts are synthetic.
(() => {
  'use strict';
  const catalogue = ${JSON.stringify(catalogue)};
  ${plannerSource.replace(exportLine, '')}
  window.RainRouteStatic = Object.freeze({
    catalogue,
    runPlan(scenario) {
      const result = plan(scenario, catalogue);
      return {
        ...result,
        explanation: result.status === 'no-solution'
          ? '当前硬约束下没有三站可行路线，请调整条件后重试。'
          : \`找到 \${result.feasibleCount} 条满足所有硬约束的合成路线，展示前 \${result.routes.length} 条。\`,
        trace: ['resolve:synthetic-theme', 'discover:synthetic-catalogue',
          'verify:synthetic-demo-only', 'replan:hard-constraints', 'explain:source-bound'],
        agentFramework: 'Static planner preview'
      };
    }
  });
})();
`);
  const actualEngine = fs.existsSync(path.join(docs, 'static-engine.js'))
    ? normalize(fs.readFileSync(path.join(docs, 'static-engine.js'), 'utf8'))
    : null;
  if (actualEngine !== expectedEngine) diffs.push('drift in docs/static-engine.js');

  return { ok: diffs.length === 0, diffs };
}

if (require.main === module) {
  const result = checkStaticSync();
  if (!result.ok) {
    process.stderr.write(`Static bundle out of sync:\n- ${result.diffs.join('\n- ')}\nRun: npm run build:static\n`);
    process.exit(1);
  }
  process.stdout.write('Static bundle in docs/ matches public/ and src/planner.cjs.\n');
}

module.exports = { checkStaticSync };
