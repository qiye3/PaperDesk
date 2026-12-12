/* 浏览器侧只使用本地 bundle，运行时不联网加载编辑器。 */
const path = require('node:path');
const esbuild = require('esbuild');

esbuild.buildSync({
    entryPoints: [path.join(__dirname, '../src/renderer/code-editor.js')],
    outfile: path.join(__dirname, '../src/renderer/vendor/code-editor.js'),
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'chrome140',
    legalComments: 'eof',
});
