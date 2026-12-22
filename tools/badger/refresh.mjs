import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';
import { readManual } from './manual.mjs';
import { makeRecords } from './records.mjs';

const root = resolve(process.argv[2] || process.env.BADGER_SOURCE || join(homedir(), 'Desktop/Codes/Hugo/Badger'));
const web = join(root, 'packages/web');
const output = fileURLToPath(new URL('../../projects/cq-workflow/', import.meta.url));
const requireBadger = createRequire(join(root, 'package.json'));
const load = path => import(pathToFileURL(join(root, 'packages', path)).href);
const { build } = await import(pathToFileURL(requireBadger.resolve('vite')).href);
const kernel = await load('kernel/dist/src/index.js');
const { httpOperation } = await load('kernel/dist/src/operations.js');
const { demoResponse } = await load('server/dist/src/demo/fixtures.js');
const { startTestService } = await load('server/dist/src/testing/index.js');
const manual = await readManual(requireBadger, process.argv[3]);
const records = await makeRecords(manual, kernel, demoResponse, startTestService);
for (const [path, record] of Object.entries(records)) {
  const operation = httpOperation('GET', '/api/v1' + path);
  assert.ok(operation, path);
  const checked = operation.output.safeParse(record);
  assert.ok(Buffer.byteLength(JSON.stringify(record)) < operation.outputBytes, 'Reply too large for ' + path);
  assert.ok(checked.success, path + ': ' + checked.error?.message.slice(0, 260));
}
const revision = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
const transport = await readFile(new URL('./transport.js', import.meta.url), 'utf8');
const banner = `description={<div className="cq-guide">
  <span>{preferences.language === "zh" ? "模拟配送数据" : "Sample parcel data"}</span>
  <Link to="/workflows/demo-workflow/versions/demo-version#mapping">{preferences.language === "zh" ? "工作流图" : "Workflow map"}</Link>
  <Link to="/questionnaire/questions/demo-question">{preferences.language === "zh" ? "审核问题" : "Review a question"}</Link>
  <Link to="/runs/demo-run">{preferences.language === "zh" ? "查看运行" : "Inspect a run"}</Link>
  <a href="../../index.html#badger">{preferences.language === "zh" ? "返回主页" : "Back to portfolio"}</a>
</div>}`;
const changes = {
  'main.tsx': [['import { StrictMode }', 'import "virtual:badger-transport";\nimport { StrictMode }']],
  'app/App.tsx': [
    ['BrowserRouter', 'HashRouter'],
    ['demoMode ? <NotFoundPage /> : <AdminPage />', '<AdminPage />']
  ],
  'shell/AppShell.tsx': [
    ['import { matchPath,', 'import { Link, matchPath,'],
    ['title={t("demo.title")}', 'title={<>CQ ' + manual.version + ' · {t("demo.title")}</>}'],
    ['description={t("demo.description")}', banner],
    ['href="#main-content"', 'href="#" onClick={event => {event.preventDefault(); document.getElementById("main-content")?.focus()}}']
  ],
  'shell/NavigationRail.tsx': [['const demoMode = useDemoMode();', 'const demoMode = false;']],
  'pages/AdminPage.tsx': [
    ['active === "prompt-templates" && administrator', 'active === "prompt-templates" && mayReadIntegrations'],
    ['tab.key !== "prompt-templates" || administrator', 'tab.key !== "prompt-templates" || mayReadIntegrations']
  ],
  'pages/admin/PromptTemplates.tsx': [
    ['<Button\n                        onClick={() => {\n                          setEditing(entry);', '<Button disabled\n                        onClick={() => {\n                          setEditing(entry);']
  ],
  'pages/workflows/WorkflowHostInstall.tsx': [
    ['t(installing ? "hosts.installInstructions" : "hosts.confirm")', 't("demo.title")'],
    ['value={text}', 'value={t("demo.description")}'],
    ['disabled={!text}', 'disabled']
  ],
  'pages/SettingsPage.tsx': [
    ['const demoMode = useDemoMode();', 'const demoMode = false;'],
    ['import { Button,', 'import { ConfigProvider, Button,'],
    ...['TokenSettings', 'NotificationSettings mode="events"', 'NotificationSettings mode="identity"',
      'GroupRobotSettings', 'PersonalRobotsSettings'].map(component => [
      '<' + component + ' />', '<fieldset disabled style={{border:0, padding:0, margin:0, minWidth:0}}><ConfigProvider componentDisabled><' + component + ' /></ConfigProvider></fieldset>'
    ])
  ],
  'styles/global.css': []
};
const pending = new Set(Object.keys(changes));
const policy = "default-src 'none'; connect-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; base-uri 'none'; form-action 'none'; object-src 'none'";
const plugin = {
  name: 'badger-static-demo',
  enforce: 'pre',
  resolveId(id) {
    if (id === 'virtual:badger-records' || id === 'virtual:badger-transport') return '\0' + id;
  },
  load(id) {
    if (id === '\0virtual:badger-transport') return transport;
    if (id === '\0virtual:badger-records') return 'export default JSON.parse(' + JSON.stringify(JSON.stringify(records)) + ')';
  },
  transform(source, path) {
    const file = path.replaceAll('\\', '/').split('/packages/web/src/')[1];
    if (file === 'preferences/portalLanguage.ts') {
      return 'export const readPortalLanguage = () => new URLSearchParams(location.search).get("lang") === "zh" ? "zh" : null; export const writePortalLanguage = () => {}; export const subscribePortalLanguage = () => () => {};';
    }
    if (!Object.hasOwn(changes, file)) return;
    if (file === 'styles/global.css') source += '\n.cq-guide {display:flex;flex-wrap:wrap;column-gap:16px;row-gap:4px}.cq-guide a {text-decoration:underline;text-underline-offset:3px}.demo-banner {text-wrap:balance}fieldset:disabled :disabled {cursor:not-allowed}';
    for (const [before, after] of changes[file]) {
      assert.ok(source.includes(before), 'Update demo integration for ' + file + ': ' + before);
      source = source.replaceAll(before, after);
    }
    pending.delete(file);
    return source;
  },
  transformIndexHtml(html) {
    return html.replace('<base href="/" />', '')
      .replace('<head>', '<head>\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '">\n    <meta name="badger-demo" content="true">\n    <meta name="badger-revision" content="' + revision + '">')
      .replace('<title>Badger</title>', '<title>Badger · CQ demo</title>')
      .replace('<div id="root">', '<noscript>This demo needs JavaScript.</noscript><div id="root">');
  }
};

const bundle = await build({
  root: web, configFile: false, envFile: false, publicDir: false,
  base: './', plugins: [plugin], logLevel: 'error',
  build: {write: false, sourcemap: false, modulePreload: false, license: {fileName: 'dependencies.md'},
    rollupOptions: {output: {format: 'iife'}}}
});
assert.equal(pending.size, 0, 'Missing dashboard sources: ' + [...pending].join(', '));
const files = new Map(bundle.output.map(item => [item.fileName, item.code ?? item.source]));
const html = files.get('index.html').replace('type="module" crossorigin', 'defer').replaceAll(' crossorigin', '').replace(/ +$/gm, '');
assert.ok(html.includes('name="badger-demo"') && html.includes(policy) && !html.includes('<base '));
files.set('index.html', html);
files.set('dependencies.md', Buffer.from(files.get('dependencies.md')).toString('utf8').replace(/[ \t]+$/gm, ''));
files.set('LICENSE.txt', await readFile(join(root, 'LICENSE')));
await mkdir(join(output, 'assets'), {recursive: true});
for (const [file, content] of files) await writeFile(join(output, file), content);
for (const file of await readdir(join(output, 'assets'))) {
  if (/^index-[\w-]+\.(css|js)$/.test(file) && !files.has('assets/' + file)) await rm(join(output, 'assets', file));
}
console.log('Built CQ ' + manual.version + ' from Badger ' + revision.slice(0, 10) + ' with ' + Object.keys(records).length + ' local responses.');
