// 麦船与分麦同用谷仓窗口，切换时保留尚未开工的谷仓配方。
function skiffEntry(now) {
    const ready = skiffReady(now);
    const tag = ready ? '取货' : skiffBusy() ? '等货' : '卖麦、磨面、喂鸡';
    return `<button class="packing-link" data-op="skiff/open" data-ready="${ready}">${ico(1)}
        阿栗的麦船<span>${tag} ›</span></button>`;
}

function skiffPaper(quote, now) {
    const {clear, reserve, free, amount, offer, send, ticket, choice} = quote;
    const toggle = (op, text, on) => `<button data-op="skiff/${op}" aria-pressed="${on}">${on ? '✓ ' : ''}${text}</button>`;
    const hold = clear ? toggle('hold', '留南岸 ' + clear, choice.hold !== false) : '';
    const order = offer ? toggle('order', offer.name + ' ' + inv(offer.goods) + ' 换 ' + money(offer.base), !!send) : '';
    const ride = send && availableTickets() ? toggle('ticket', '用票 +' + rideBonus(offer.base), ticket) : '';
    const adjust = (op, text, aria, disabled) =>
        `<button data-op="skiff/${op}" aria-label="${aria}" ${disabled ? 'disabled' : ''}>${text}</button>`;
    const kept = reserve ? ' · 留 ' + reserve : '';
    const harvest = granary.harvest.amount && amount ? btn('skiff/gather', '收麦 ' + granary.harvest.amount + ' 份') : '';
    return `<div class="skiff-table">
        <div class="skiff-stock"><strong>小麦 ${farm.stock[1]} 份${kept}</strong>
            <small>单价 ${money(price(1, now))}</small>${harvest}${hold}</div>
        <div class="skiff-deal">${adjust('less','−','少装一份',amount <= 1)}
            <b>装船 ${amount} 份</b>${adjust('more','＋','多装一份',amount >= free)}
            ${order}${ride}</div>
    </div>`;
}

function skiffOptions(quote, now) {
    const {routes, picked, amount, gap} = quote;
    if (!amount || !picked) {
        if (!amount && granary.harvest.amount) {
            return `<div class="grain-note skiff-welcome">${ico(1)} 田里的小麦熟了
                ${btn('skiff/gather', '收麦 ' + granary.harvest.amount + ' 份入仓', 'positive')}</div>`;
        }
        const missing = gap || Math.max(0, quote.send - amount);
        const label = missing && gap ? '还差 ' + missing + ' 份小麦' :
            missing ? '再装 ' + missing + ' 份就能送单' : '还有小麦可装船';
        const next = !granary.harvest.amount && gap ? grainRefill(granary.harvest, now) : '';
        return `<div class="grain-note">${label}${next}</div>`;
    }
    const strip = routes.map((route, i) => {
        const time = !route ? '暂不可用' : !i ? '现在' : timeOfDay(route.end, now);
        const sale = route ? money(route.total) : '';
        const label = !i && quote.send ? route.raw ? '送单卖余麦' : '只送单' : skiffRoutes[i];
        return `<button data-op="skiff/route/${i}" aria-pressed="${picked.mode === i}" ${!route?'disabled':''}>
            <b>${label}</b><small>${time} ${sale}</small></button>`;
    }).join('');
    const {raw, cash, plan, kept, sell, later} = picked;
    const goods = [
        quote.send && '送 ' + quote.send, raw && '卖 ' + raw, plan.bags && '磨 ' + plan.bags * millCost,
        plan.feeding && '喂 ' + (plan.wheat - plan.bags * millCost),
    ].filter(Boolean).join(' · ');
    const outbound = '<span>' + goods + '　现收 ' + money(cash) + '</span>';
    const collect = plan.collect ? '<span>先收蛋 ' + plan.collect + ' 枚</span>' : '';
    const market = sell.length ? '<span>' + inv(sell) + ' 取货再卖 ' + money(later) + '</span>' : '';
    const store = kept.length ? '<span>留仓 ' + inv(kept) + '</span>' : '';
    return `<div class="skiff-routes">${strip}</div>
        <div class="grain-note skiff-breakdown">${outbound}${collect}${market}${store}</div>`;
}

function skiffLesson(quote, load, now) {
    const incoming = grainReturn();
    if (incoming) {
        return {row: grainMail(incoming)};
    }
    if (load) {
        if (load.goods.length) {
            return {};
        }
        const ship = grainDemand(now).ship;
        for (const [kind, minutes] of [['calc', desk.calcMinutes], ['rush', desk.rushMinutes]]) {
            const result = grainLesson(load, now, minutes, ship);
            if (result && suggestStudy(kind, now)) {
                const progress = result.flour ? '面粉 ' + result.flour + ' 袋' : '鸡蛋 ' + result.eggs + ' 枚';
                const grade = kind === 'rush' && desk.autoGrade ? ' · AI 批改' : '';
                return {row: `<div class="grain-lessons">${btn('desk/' + kind,
                    '<b>' + parcels[kind][1] + ' · ' + minutes + ' 分钟' + grade + '</b><span>预计出 ' + progress + '</span>')}</div>`};
            }
        }
        return {};
    }
    const {gap, offer, send} = quote;
    const kind = gap && gap <= 2 && !granary.harvest.amount ? 'practice' : quote.ok && send && !availableTickets() ? 'rush' : null;
    if (!kind) {
        return {};
    }
    const letter = readPost().find((key) => key.endsWith('/' + kind));
    if (letter) {
        return {row: grainMail(letter)};
    }
    if (!suggestStudy(kind, now)) {
        return {};
    }
    const rush = '限时抢分 ' + desk.rushMinutes + ' 分' + (desk.autoGrade ? ' · AI 批改' : '') +
        ' · 用票多得 ' + money(rideBonus(offer?.base ?? 0));
    return {button: btn('desk/' + kind, kind === 'practice' ? '做道新题 · 小麦 +2' : rush, 'skiff-train')};
}

function skiffLater(load, now) {
    const {flour, ready, flock, eggs, sell, kept, cash} = load;
    const wait = (name, qty, unit, at) => {
        if (!qty) {
            return '';
        }
        const label = at ? timeOfDay(at, now) : '可取';
        return `<span><b>${label}</b> ${name} ${qty} ${unit}</span>`;
    };
    const next = flour.slice(ready);
    const flourRows = [...new Set(next)].map((at) =>
        wait('面粉', next.filter((t) => at === t).length, '袋', at)).join('');
    const hens = flock && !eggs ? wait('鸡蛋', flock.eggs, '枚', flock.done) : '';
    const price = sell.length ? '<span>可卖 ' + inv(sell) + ' 换 ' + money(cash) + '</span>' : '';
    const saved = kept.length ? '<span>留仓 ' + inv(kept) + '</span>' : '';
    const note = price || saved ? `<div class="grain-note">${price}${saved}</div>` : '';
    return `<div class="skiff-hours">${wait('面粉', ready, '袋')}${wait('鸡蛋', eggs, '枚')}${flourRows}${hens}</div>${note}`;
}

function renderSkiff(now, notice) {
    const load = skiffBusy() ? skiffLoad(now) : null;
    const quote = load ? null : skiffQuote(granary.skiff, now);
    const picked = quote?.picked;
    granary.quote = quote;
    granary.load = load;
    granary.harvest = skiffHarvest(now);
    if (quote) {
        granary.skiff.mode = picked?.mode ?? 0;
    }
    let cargo;
    const receipt = granary.receipt;
    if (receipt) {
        cargo = receipt.goods;
    } else if (load) {
        const waiting = [[8, load.flour.length], [6, load.flock?.eggs ?? 0]].filter(([, n]) => n);
        cargo = load.goods.length ? load.goods : waiting;
    } else {
        const raw = (picked?.raw ?? 0) + quote.send;
        cargo = picked ? (raw ? [[1, raw]] : []).concat(picked.goods) : [];
    }
    const title = notice || (receipt ? '已交货' : load ? load.goods.length ? '靠岸了' : '等货' : '按今日价估算');
    const body = receipt ? receipt.summary : load ? skiffLater(load, now) : skiffPaper(quote, now) + skiffOptions(quote, now);
    const lesson = receipt ? {} : skiffLesson(quote, load, now);
    const tools = btn('skiff/back', '谷仓') + btn('grain/pack', '配货桌') + (!farm.level ? btn('skiff/shore', '南岸') : '');
    let main = '';
    if (receipt) {
        main = btn('skiff/again', '再装一船', 'positive');
    } else if (load) {
        if (load.goods.length) {
            main = btn('skiff/store', '全收进仓', load.sell.length ? '' : 'positive') +
                (load.sell.length ? btn('skiff/sell', '取货卖余量 ' + money(load.cash), 'positive') : '');
        }
    } else if (quote.ok) {
        const label = picked.mode ? (picked.cash ? '卖出并开工' : '开工') : quote.send ? '交货' : '卖麦';
        main = btn('skiff/send', label + ' ' + (picked.cash ? money(picked.cash) : inv(picked.plan.used)), 'positive');
    }
    return `<div class="cart-head"><strong>阿栗的麦船</strong><time>${clockText(now)}</time>${money(farm.coins)}
        <span role="status">${title}</span><button data-op="grain/close" aria-label="关闭">×</button></div>
        ${skiffPicture(now, cargo, Boolean(load?.goods.length || notice || receipt))}${body}
        ${lesson.row || ''}
        <div class="cart-actions">${tools}<b></b>${lesson.button || ''}${main}</div>`;
}

function skiffReceipt(goods, cash, kept) {
    const sold = cash ? '<span>卖出 ' + inv(goods) + '　收到 ' + money(cash) + '</span>' : '';
    const store = kept.length ? '<span>入仓 ' + inv(kept) + '</span>' : '';
    const summary = `<div class="skiff-receipt"><div class="grain-note">${sold}${store}</div></div>`;
    return {goods: goods.length ? goods : kept, summary};
}

function skiffAction(op, now) {
    const [, action, value] = op.split('/');
    const {skiff, quote, load} = granary;
    const flags = farm.skiffFlags?.length ?? 0;
    let notice = '';
    if (action === 'open') {
        granary.skiff = {};
    } else if (!skiff) {
        return;
    } else if (action === 'flag') {
        const index = Number(value);
        if (dressSkiff(index)) {
            notice = skiffCloth[farm.skiffColor].name + ' · 换好船篷了';
            paintAll();
        }
    } else if (action === 'again') {
        granary.receipt = null;
    } else if (action === 'back') {
        granary.receipt = null;
        granary.skiff = null;
        granary.running = skiffBusy() || granary.running;
    } else if (action === 'shore') {
        $('#granary').close();
        handleAction('shore/open');
        return;
    } else if (action === 'gather' && quote) {
        if (collectSkiffWheat(granary.harvest, now)) {
            notice = '收麦 +' + granary.harvest.amount;
            delete skiff.amount;
            paintAll(true);
        } else {
            notice = '收成已变，请再确认';
        }
    } else if (action === 'send' && quote) {
        if (sendSkiff(quote, now)) {
            notice = quote.picked.cash ? '已收 ' + quote.picked.cash + ' 枚金币' : '已开工';
            granary.skiff = {};
            if (!skiffBusy()) {
                granary.receipt = skiffReceipt([[1, quote.amount]], quote.picked.cash, []);
            }
            paintAll();
        } else {
            notice = '行情有变，请再确认';
        }
    } else if (action === 'store' || action === 'sell') {
        if (unloadSkiff(load, action === 'sell', now)) {
            const sell = action === 'sell';
            notice = sell ? '已收 ' + load.cash + ' 枚金币' : '已入仓';
            if (!skiffBusy()) {
                granary.receipt = sell ? skiffReceipt(load.sell, load.cash, load.kept) : skiffReceipt([], 0, load.goods);
            }
            paintAll();
        } else {
            notice = '货物已变，请再确认';
        }
    } else if (quote) {
        if (action === 'hold') {
            skiff.hold = skiff.hold === false;
            delete skiff.amount;
        } else if (action === 'route') {
            skiff.mode = Number(value);
        } else if (action === 'order') {
            skiff.order = !quote.send;
            skiff.ticket = false;
        } else if (action === 'ticket') {
            skiff.ticket = !quote.ticket;
        } else if (action === 'more' || action === 'less') {
            skiff.amount = quote.amount + (action === 'less' ? -1 : 1);
        }
    }
    const stitched = farm.skiffFlags?.slice(flags).map((i) => skiffCloth[i].name).join('、');
    if (stitched) {
        notice += ' · 新挂' + stitched;
    }
    renderGranary(now, notice);
}
