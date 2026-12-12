// Ask the existing bundler which modules each source file imports. Walking
// the graph works without WebGL or executing the browser entry point.
import {buildSync} from 'esbuild';

const {inputs} = buildSync({
  entryPoints: ['src/**/*.js'],
  bundle: true,
  format: 'esm',
  packages: 'external',
  metafile: true,
  outdir: '_site',
  write: false,
}).metafile;

const checked = new Set();
const stack = [];

function visit(file) {
  if (checked.has(file)) {
    return;
  }
  const start = stack.indexOf(file);
  if (start !== -1) {
    throw new Error('Circular import: ' + [...stack.slice(start), file].join(' -> '));
  }
  stack.push(file);
  for (const dep of inputs[file].imports) {
    if (!dep.external && dep.kind === 'import-statement') {
      visit(dep.path);
    }
  }
  stack.pop();
  checked.add(file);
}

for (const file of Object.keys(inputs)) {
  visit(file);
}
console.log(`imports ok (${checked.size} modules)`);
