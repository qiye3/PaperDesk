const {execFileSync} = require('node:child_process');
const {readdirSync} = require('node:fs');
const path = require('node:path');

// 本机包使用临时签名，显式配置证书时交给 electron-builder 处理。
/**
 * 从打包上下文定位成品，按由内到外的顺序签署 Electron 组件和主应用。
 * 不修改安装目录。任何签名或完整性检查失败都会终止出包。
 */
module.exports = function signLocalMac({electronPlatformName, appOutDir, packager}) {
    if (electronPlatformName !== 'darwin' || packager.platformSpecificBuildOptions.identity !== null) {
        return;
    }
    const bundle = path.join(appOutDir, packager.appInfo.productFilename + '.app');
    const frameworks = path.join(bundle, 'Contents', 'Frameworks');
    const targets = [];
    // Framework 内的别名会指回 Versions 下的文件，不沿符号链接重复签署。
    const directories = [frameworks];
    while (directories.length) {
        const directory = directories.pop();
        for (const entry of readdirSync(directory, {withFileTypes: true})) {
            const file = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                directories.push(file);
            }
            const nestedBundle = entry.isDirectory() && /\.(app|framework)$/.test(entry.name);
            const executable = entry.isFile() && (
                entry.name.endsWith('.dylib') || entry.name === 'chrome_crashpad_handler' || entry.name === 'ShipIt'
            );
            if (nestedBundle || executable) {
                targets.push(file);
            }
        }
    }
    // 修改嵌套组件会使外层资源封印失效，因此最后才签主应用。
    targets.sort((left, right) => right.split(path.sep).length - left.split(path.sep).length);
    for (const target of [...targets, bundle]) {
        execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', target]);
    }
    execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle]);
};
