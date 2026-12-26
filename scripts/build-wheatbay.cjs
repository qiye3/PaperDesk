// 无同源权限的本地 iframe 不能二次读取 file: 子资源。按模板顺序内联，CSP 只放行打包代码。
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {deflateRawSync} = require('node:zlib');
const {packHarborFiles} = require('./harbor-pack.cjs');

const directory = path.join(__dirname, '../extensions/wheatbay');
const read = name => fs.readFileSync(path.join(directory, name), 'utf8');
const output = path.join(__dirname, '../src/renderer/vendor/wheatbay.html');
const allowed = [];

function inlineScript(_, name) {
    const license = name === 'three.min.js' ? '/*' + read('THREE_LICENSE.txt') + '*/\n' : '';
    let source = read(name);
    let payload = '';
    if (name === 'harbor-data.js') {
        const slot = /\/\*INLINE_HARBOR\*\/\s*\{\}/;
        if (!slot.test(source)) throw Error('模型资源入口缺失');
        const {index, bytes} = packHarborFiles(directory);
        const data = deflateRawSync(bytes, {level: 7}).toString('base64');
        source = source.replace(slot, JSON.stringify(index));
        payload = '<script type="application/octet-stream" id="harborData">' + data + '</script>';
    }
    const code = license + source.replaceAll('</script', '<\\/script').replaceAll('\r\n', '\n');
    allowed.push("'sha256-" + createHash('sha256').update(code).digest('base64') + "'");
    return payload + '<script>' + code + '</script>';
}

const page = read('islands.html')
    .replace(/<link rel="stylesheet" href="([^"]+)"\s*\/?>/g, (_, name) => '<style>' + read(name) + '</style>')
    .replace(/(?:production|meadow)_icons\.png/g, name => 'data:image/png;base64,' +
        fs.readFileSync(path.join(directory, name)).toString('base64'))
    .replace(/<script src="([^"]+)"><\/script>/g, inlineScript)
    .replace("script-src 'self'", 'script-src ' + allowed.join(' '));
if (!allowed.length || page.includes('<script src=') || page.includes('<link rel="stylesheet"')) {
    throw Error('农场资源打包不完整');
}
fs.writeFileSync(output, page);
