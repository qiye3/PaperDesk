window.MathJax = {
    loader: {
        load: ['[tex]/boldsymbol'],
        // 扩展随应用离线提供，不依赖 CDN 或导入时改写公式。
        source: {'[tex]/boldsymbol': '[mathjax]/mathjax-boldsymbol.js'},
    },
    tex: {
        inlineMath: [['\\(', '\\)']],
        displayMath: [['\\[', '\\]']],
        packages: {'[+]': ['ams', 'boldsymbol', 'noerrors', 'noundefined']},
    },
    svg: {fontCache: 'local'},
    startup: {typeset: false},
    options: {enableMenu: false},
};
