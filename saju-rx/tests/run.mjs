// Node.js 테스트 실행기: node tests/run.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const files = ['js/manseryeok.js', 'js/prescriptions.js', 'js/year2027.js', 'js/canvas.js', 'tests/suite.js'];

const sandbox = {
  console,
  Math,
  Date,
  JSON,
  String,
  Number,
  Array,
  Object,
  RegExp,
  Error,
  Intl,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
// 결과 화면·PNG 소스에 대한 정적 검증용 (테두리·스탬프·개인정보 문구)
const sources = {};
for (const f of ['index.html', 'css/style.css', 'js/app.js', 'js/canvas.js', 'js/prescriptions.js', 'js/year2027.js']) {
  sources[f] = fs.readFileSync(path.join(root, f), 'utf8');
}
vm.runInContext('var __SOURCES__ = ' + JSON.stringify(sources) + ';', sandbox);
for (const f of files) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
}
const res = sandbox.__TEST_RESULT__;
process.exit(res && res.failed ? 1 : 0);
