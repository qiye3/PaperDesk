/* 学习日、日期和钟面统一使用北京时间（UTC+8）。计算时长仍使用原始时间戳。 */
(function (root) {
    const offset = 8 * 60 * 60 * 1000;
    const day = 24 * 60 * 60 * 1000;

    function calendar(value) {
        const stamp = typeof value === 'string' ? Date.parse(value) : Number(value);
        return new Date(stamp + offset);
    }

    function date(value = Date.now()) {
        const shifted = calendar(value);
        return Number.isFinite(shifted.getTime()) ? shifted.toISOString().slice(0, 10) : '';
    }

    function dateTime(value) {
        // 原样保留导入的纯日期、备注和缺失时区的旧标签。
        if (typeof value !== 'string' || !/T.*(?:Z|[+-]\d\d:?\d\d)$/i.test(value)) {
            return value;
        }
        const shifted = calendar(value);
        if (!Number.isFinite(shifted.getTime())) {
            return value;
        }
        return shifted.toISOString().slice(0, 19).replace('T', ' ');
    }

    function midnight(ymd) {
        return Date.parse(ymd + 'T00:00:00+08:00');
    }

    function addDays(ymd, days) {
        return date(midnight(ymd) + days * day);
    }

    function parts(now = Date.now()) {
        const value = calendar(now);
        return {
            date: value.toISOString().slice(0, 10),
            month: value.getUTCMonth(),
            day: value.getUTCDate(),
            weekday: value.getUTCDay(),
            hour: value.getUTCHours(),
            minute: value.getUTCMinutes(),
        };
    }

    const api = {date, dateTime, midnight, addDays, parts};
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PaperdeskTime = api;
    }
})(globalThis);
