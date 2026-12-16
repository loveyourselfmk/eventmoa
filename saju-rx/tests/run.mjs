// Node.js 테스트 실행기: node tests/run.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const files = ['js/manseryeok.js', 'js/prescriptions.js', 'tests/suite.js'];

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
for (const f of files) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
}
const res = sandbox.__TEST_RESULT__;
process.exit(res && res.failed ? 1 : 0);
