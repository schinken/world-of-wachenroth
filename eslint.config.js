import globals from 'globals';

export default [
  {
    files: ['**/*.js'],
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}],
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-redeclare': 'error',
      'no-func-assign': 'error',
      'no-import-assign': 'error',
      'no-const-assign': 'error',
      'no-dupe-args': 'error',
      'no-duplicate-case': 'error',
      'no-self-assign': 'error',
    },
  },
  {files: ['src/**/*.js', 'tests/browser/*.js', 'tools/*.js'], languageOptions: {globals: globals.browser}},
  {files: ['tools/*.js', 'tests/unit/*.js', 'tests/integration/*.js'], languageOptions: {globals: globals.nodeBuiltin}},
  {files: ['tests/integration/*.js'], languageOptions: {globals: {...globals.browser, wow: 'readonly'}}},
  {files: ['tests/integration/mp-check.js'], languageOptions: {globals: {__out: 'readonly', __in: 'readonly'}}},
  {
    files: ['tests/browser/*-test.js', 'tools/zfight.js'],
    languageOptions: {globals: {wow: 'readonly', world: 'readonly'}},
    // These scripts are async function bodies evaluated in a game page.
    processor: {
      preprocess(source) {
        return [`(async () => {\n${source}\n})();`];
      },
      postprocess([messages]) {
        return messages.map(m => ({...m, line: m.line - 1, ...(m.endLine && {endLine: m.endLine - 1})}));
      },
    },
  },
];
