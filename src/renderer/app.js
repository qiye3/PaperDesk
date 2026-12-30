(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const R=String.raw;
const icons={book:'<path d="M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zm0 0a2 2 0 0 1 2-2h14M8 7h8m-8 4h6"/>',home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',library:'<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="m16 5 4-1 4 15-4 1z"/>',paper:'<path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7m-7 4h7"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3 3 2 2-1 3 3 3 3-1 2 3 3-2 3 1 3-3-1-3 2-2-3-3-3-1-1-3z"/>',folder:'<path d="M3 6h7l2 2h9v12H3z"/>',folderopen:'<path d="M3 6h7l2 2h9v4M3 20l3-8h16l-3 8z"/>',chev:'<path d="m9 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',star:'<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>',download:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',edit:'<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>',play:'<path d="m8 5 12 7-12 7z"/>',check:'<path d="m5 12 5 5L20 7"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8-1"/>',monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',expand:'<path d="M8 3H3v5m13-5h5v5m0 8v5h-5M3 16v5h5"/>',image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',flag:'<path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',arrowleft:'<path d="m12 5-7 7 7 7M5 12h15"/>',arrowright:'<path d="m12 5 7 7-7 7M19 12H4"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v12h14V9m-10 4h6"/>',tag:'<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.5"/>',history:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m2-4v5l4 2"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'};
icons.sprout = '<path d="M12 21v-7C12 5 18 4 22 4c0 7-3 10-10 10Zm0 3C5 17 2 14 2 8c6 0 10 3 10 9ZM6 21h12"/>';
icons.analytics = '<path d="M4 3v17h17M8 16v-5m5 5V5m5 11V8"/>';
icons.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>';
icons.moon = '<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"/>';
icons.filter = '<path d="M4 6h16M7 12h10m-7 6h4"/>';
icons.wrapText = '<path d="M3 5h18M3 11h14a3.5 3.5 0 0 1 0 7h-5m3-3-3 3 3 3M3 18h5"/>';
icons.pause = '<path d="M8 5v14M16 5v14"/>';
// 公有领域素材 Crosstick.svg（PECCO）；保留勾叉形状，改为随主题着色。
icons.partial = '<path fill="currentColor" stroke="none" transform="translate(1.2 1.8) scale(.0354)" d="M586.352 41.131c28.6-36.8-43.301-52-101.35-27.62-30.507 12.795-70.435 55.229-110.811 107.933-42.252-32.027-80.429-58.073-98.409-68.591l-42.991 66.733c30.607 19.085 63.521 41.174 95.99 64.861-10.604 15.515-20.997 31.243-31.002 46.811-45.472 70.751-82.954 138.159-96.077 166.892-43.7 11.5-89.8-73.699-89.84-73.699l-103.63 69.1s115.199 129.699 138.199 182.68h99c24.164-73.771 88.91-207.107 166.071-326.561 44.201 38.003 82.003 76.822 104.195 111.77 25.809 24.051 44.625-24.794 31.34-68.185-8.147-26.659-46.522-66.731-92.471-106.808C497.842 126.42 543.216 74.211 586.352 41.131z"/>';
const ic=(n,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.paper}</svg>`;const btn=(s,icon,action,cls='')=>`<button class="btn ${cls}" data-a="${action}">${icon?ic(icon):''}${s}</button>`;const ib=(n,a,title='',on=false)=>`<button class="ib ${on?'on':''}" data-a="${a}" title="${esc(title)}" aria-label="${esc(title)}">${ic(n)}</button>`;
const seedQuestions=[
{id:'STAT-001',title:'指数分布的参数估计',folder:'数学/数理统计',type:'解答题',level:3,tags:['参数估计','极大似然'],score:15,minutes:20,fav:true,status:'未掌握',source:'自编示例',stem:R`设 $X_1,\ldots,X_n$ 独立同分布于参数为 $\lambda>0$ 的指数分布，且 $n\ge 2$。其概率密度函数为

$$
f(x;\lambda)=\lambda e^{-\lambda x},\qquad x>0.
$$

记 $S_n=\sum_{i=1}^{n}X_i$。

### 问题

1. 推导参数 $\lambda$ 的极大似然估计量，并判断估计量是否存在偏差。（5 分）
2. 构造 $\lambda$ 的无偏估计量，说明你的推导依据。（5 分）
3. 推导极大似然估计量的渐近分布，并说明其渐近有效性。（5 分）

> 要求：写出完整推导过程，可以引用已知分布的性质。`,solution:R`### 参考答案

$$\widehat\lambda_{\mathrm{MLE}}=\frac{n}{S_n},\qquad \widehat\lambda_U=\frac{n-1}{S_n}.$$

由于 $S_n\sim\operatorname{Gamma}(n,\lambda)$（率参数），$\mathbb E[1/S_n]=\lambda/(n-1)$，所以 MLE 有正偏差，无偏估计为 $(n-1)/S_n$。

$$\sqrt n(\widehat\lambda_{\mathrm{MLE}}-\lambda)\xrightarrow{d}N(0,\lambda^2).$$

每个观测的 Fisher 信息为 $1/\lambda^2$，因此 MLE 达到渐近信息下界。`,explain:R`对数似然为 $\ell(\lambda)=n\log\lambda-\lambda S_n$。

令一阶导数为零，得到 $n/\lambda-S_n=0$。二阶导数为 $-n/\lambda^2<0$，确定唯一极大值。

利用 Gamma 分布的负一阶矩可求偏差。渐近分布可由中心极限定理和 Delta 方法得到。`,note:''},
{id:'PROB-002',title:'随机游走的首次到达时间',folder:'数学/概率论与随机过程',type:'解答题',level:4,tags:['随机游走','停止时间'],score:20,minutes:30,fav:true,status:'未练习',source:'自编示例',stem:R`设 $S_0=0$，$S_{t+1}=S_t+\xi_{t+1}$，其中 $\xi_t$ 独立且以相同概率取 $\pm1$。令 $\tau$ 为首次到达 $-a$ 或 $b$ 的时间，$a,b$ 为正整数。

1. 求 $\mathbb P(S_\tau=b)$。
2. 推导 $\mathbb E[\tau]$。
3. 说明使用可选停止定理时需要的条件。`,solution:R`退出概率为 $a/(a+b)$，期望退出时间为 $ab$。可通过有限区间内的差分方程证明。`,explain:'',note:''},
{id:'STAT-003',title:'带相关性的样本均值检验',folder:'数学/数理统计',type:'解答题',level:4,tags:['时间序列','统计检验'],score:15,minutes:25,fav:false,status:'未练习',source:'自编示例',stem:R`设平稳序列 $X_t$ 的均值为 $\mu$，自协方差为 $\gamma_k=\sigma^2\rho^{|k|}$，其中 $|\rho|<1$。

1. 推导有限样本均值的方差。
2. 求 $n\operatorname{Var}(\bar X_n)$ 的极限。
3. 讨论忽略自相关会如何影响均值检验。`,solution:R`极限为 $\sigma^2(1+\rho)/(1-\rho)$。`,explain:'',note:''},
{id:'MATH-004',title:'矩阵求导与岭回归',folder:'数学/线性代数与优化',type:'解答题',level:2,tags:['矩阵求导','正则化'],score:10,minutes:15,fav:false,status:'已掌握',source:'自编示例',stem:R`给定 $X\in\mathbb R^{n\times p}$，$y\in\mathbb R^n$，考虑目标

$$L(w)=\|y-Xw\|_2^2+\lambda\|w\|_2^2,\quad \lambda>0.$$

推导最优解，并证明其唯一性。`,solution:R`$w^*=(X^\top X+\lambda I)^{-1}X^\top y$。`,explain:'',note:''},
{id:'ML-005',title:'条件期望与最优预测器',folder:'机器学习/统计学习',type:'解答题',level:3,tags:['条件期望','损失函数'],score:15,minutes:20,fav:false,status:'部分掌握',source:'自编示例',stem:R`令 $(X,Y)$ 为随机向量且 $\mathbb E[Y^2]<\infty$。在平方损失下，证明最优预测器为 $f^*(X)=\mathbb E[Y\mid X]$，并推导风险分解。`,solution:R`利用条件期望的正交性，$\mathbb E[(Y-f(X))^2]=\mathbb E[(Y-f^*(X))^2]+\mathbb E[(f^*(X)-f(X))^2]$。`,explain:'',note:''},
{id:'QR-006',title:'订单簿不平衡与价格预测',folder:'量化研究/市场微观结构',type:'解答题',level:4,tags:['订单流','研究设计'],score:20,minutes:30,fav:true,status:'未练习',source:'自编示例',stem:R`你发现盘口不平衡因子 $I_t=(V^b_t-V^a_t)/(V^b_t+V^a_t)$ 对未来 1 分钟收益有预测能力。

1. 提出两种不同的市场机制解释。
2. 设计实验排除买卖价反弹和时间对齐错误。
3. 说明如何验证信号扣除成本后是否仍可交易。`,solution:'开放研究题：重点考察机制、可证伪假设、可交易价格、延迟、费用以及样本外检验。',explain:'',note:''},
{id:'ML-007',title:'模型泛化与数据泄露辨析',folder:'机器学习/深度学习',type:'多选题',level:2,tags:['泛化','数据泄露'],score:5,minutes:5,fav:false,status:'未练习',source:'自编示例',stem:'下列哪些处理方式可能导致金融时间序列预测中的未来信息泄露？',options:['使用全样本均值与标准差标准化特征','以训练集统计量标准化验证集','随机划分存在标签重叠的时间序列样本','利用预测时点之后发布的财务数据'],solution:'A、C、D。',explain:'',note:''},
{id:'PROB-008',title:'高斯变量的条件分布',folder:'数学/概率论与随机过程',type:'填空题',level:3,tags:['多元正态','条件分布'],score:5,minutes:8,fav:false,status:'未练习',source:'自编示例',stem:R`若 $(X,Y)$ 为联合标准正态变量，相关系数为 $\rho$，请写出 $Y\mid X=x$ 的均值和方差。`,solution:R`$\rho x$；$1-\rho^2$。`,explain:'',note:''},
{id:'QR-009',title:'高频因子样本外失效的归因',folder:'量化研究/研究方法',type:'解答题',level:5,tags:['因子研究','实验设计'],score:20,minutes:30,fav:false,status:'未练习',source:'自编示例',stem:'某高频因子训练期稳定有效，最近三个月收益下降，IC 基本保持不变。给出至少三个可区分的解释，并设计一组优先级明确的诊断实验。',solution:'开放研究题，关注信号与交易之间的损耗、成本、组合构造、市场状态和可证伪实验。',explain:'',note:''}];
const seedPapers=[{id:'P-001',title:'QR 综合能力测评 · Week 01',desc:'概率统计、数学推导与量化研究',ids:['PROB-002','STAT-003','MATH-004','ML-005','QR-006','PROB-008'],minutes:120,sealed:true,strict:true,created:'2026-11-27'},{id:'P-002',title:'概率统计专项练习',desc:'数学基本功 · 进阶',ids:['STAT-001','PROB-002','PROB-008'],minutes:60,sealed:false,strict:false,created:'2026-11-27'}];
const defaults={questions:seedQuestions,papers:seedPapers,attempts:[],folders:['数学/概率论与随机过程','数学/数理统计','数学/线性代数与优化','机器学习/统计学习','机器学习/深度学习','量化研究/市场微观结构','量化研究/研究方法','待整理'],settings:{dark:false,strict:true,uploadMinutes:5},active:null};
let paperView = null;
let reviewView = null;
let correctionEditors = null;
let tagView = null;
let mistakeView = null;
let dailyView = null;
let codeView = null;
let selectedTags = [];
let tagMode = 'all';
const native = window.paperdesk;
let db;
let freshWorkspace;

function initialWorkspace() {
    if (!native?.preview) {
        return native ? native.load() : JSON.parse(localStorage.getItem('paperdesk-v1'));
    }
    return hydrateWorkspace(native.preview());
}

function hydrateWorkspace(preview) {
    if (!preview?.snapshot || !Array.isArray(preview.fields)) {
        return preview;
    }
    // 访问时还原成普通字符串，编辑、克隆和导出仍然得到原始内容。
    for (const {path, token} of preview.fields) {
        const key = path.pop();
        const parent = path.reduce((value, part) => value[part], preview.snapshot);
        function replace(value) {
            Object.defineProperty(parent, key, {value, writable: true, configurable: true, enumerable: true});
            return value;
        }
        Object.defineProperty(parent, key, {
            configurable: true, enumerable: true,
            get: () => replace(native.resolveField(token)),
            set: replace,
        });
    }
    return preview.snapshot;
}

try {
    db = initialWorkspace();
    freshWorkspace = !db;
    db ||= structuredClone(defaults);
}catch(e){document.querySelector('#app').textContent='工作区加载失败：'+e.message+'。请保留数据目录并检查数据库。';return}db.settings={...defaults.settings,...db.settings};document.body.classList.toggle('desktop',!!native);
let draftView=false,examWidth=Number(localStorage.getItem('paperdesk-exam-width')||db.settings.examWidth)||40,focusExam=false,listPage=0;let libraryIndex=new Map();let batchMode=false,checkedQuestions=new Set();let page='home',folder='all',query='',level='all',type='all',status='all',selected=db.questions[0]?.id,tab='题目',listWidth=Number(db.settings.listWidth)||365,historyId=null,exam=null,editorSerial=0,editors=new Map(),lastTick=Date.now(),lastExamIndex=0,wasBlur=false,toastTimer,modalCleanup=null,examFull=false,collapsed=new Set(),sort='default';
const uid=p=>p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,5);const qget=id=>db.questions.find(q=>q.id===id);const pget=id=>db.papers.find(p=>p.id===id);const paperQuestions=p=>p.questions||p.ids.map(qget).filter(Boolean);db.papers.forEach(p=>{if(!p.questions)p.questions=structuredClone(p.ids.map(qget).filter(Boolean))});PaperdeskPapers.initialize(db);const today=()=>PaperdeskTime.date();const fmtTime=s=>{s=Math.max(0,Math.floor(s));return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,'0')).join(':')};const mins=s=>Math.floor(s/60)+'分'+String(Math.floor(s%60)).padStart(2,'0')+'秒';
// The renderer only edits drafts; the desktop service owns deadlines and finalization.
let clockAnchor=null;function examNow(){return clockAnchor?clockAnchor.wall+Math.max(0,performance.now()-clockAnchor.mono):Date.now()}
let persistedActive=null,transport=null,transportId=null,transitionBusy=false,recovery=null;
let uploadAttemptId = null;
let uploadQuestionIndex = null;
try{recovery=JSON.parse(localStorage.getItem('paperdesk-recovery-v3')||'null')}catch{}
function saveStatus(status){const el=$('#savedText');if(el){el.textContent={saved:'已保存',pending:'正在保存…',error:'保存失败 · 请重试'}[status];el.classList.toggle('save-error',status==='error');el.classList.toggle('save-pending',status==='pending')}const b=$('#saveRecovery');if(b)b.classList.toggle('hidden',status!=='error'&&!recovery);const e=$('#exportRecoveryExam');if(e)e.classList.toggle('hidden',!recovery)}
function retainRecovery(snapshot,error){recovery={attemptId:snapshot.id,stage:snapshot.stage,recordedAt:new Date().toISOString(),reason:String(error),snapshot};try{localStorage.setItem('paperdesk-recovery-v3',JSON.stringify(recovery))}catch{}saveStatus('error');toast('保存未确认：可导出恢复稿，不会将其计入正式成绩。')}
function ensureTransport(){if(!native?.saveActive||!exam)return null;if(transportId===exam.id)return transport;const id=exam.id;transportId=id;transport=PaperdeskExamSave.create({send:native.saveActive,onStatus:status=>{if(exam?.id===id)saveStatus(status)},onError:({snapshot,error})=>retainRecovery(snapshot,error),onRejected:(state,snapshot)=>{retainRecovery(snapshot,'考试状态已经变化');if(state&&exam?.id===id&&exam.stage===snapshot.stage&&exam.sectionIndex===snapshot.sectionIndex)acceptState(state)}});transport.reset(exam.revision||0);return transport}
function acceptState(state){if(!state)return;const previous=exam;db=hydrateWorkspace(state);db.settings={...defaults.settings,...db.settings};exam=db.active;persistedActive=exam?.id||null;lastTick=examNow();libraryIndex.clear();if(previous&&!exam){page='history';historyId=previous.id;closeModal();}else if(previous&&(exam?.stage!==previous.stage||exam?.sectionIndex!==previous.sectionIndex||exam?.pausedAt!==previous.pausedAt)){closeModal();draftView=false;}if(previous?.stage==='exam'&&exam?.stage!=='exam'&&document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});if(exam)ensureTransport();render();}
function savePreferences() {
    return save({preferences: true});
}

function mutateSettings(change) {
    const next = {...db, settings: structuredClone(db.settings)};
    change(next);
    return commitWorkspaceState(next, {preferences: true});
}

function save(options = {}) {
    if (native && exam && PaperdeskTiming.isPaused(exam)) {
        return true;
    }
    const form = modalSession?.committing ? modalSession : null;
    const draftKey = options.draftKey || form?.draftKey;
    const folderChange = options.folderChange;
    let draftKeys = [];
    if (draftKey) {
        draftKeys = Array.isArray(draftKey) ? draftKey : [draftKey];
    }
    const snapshot = draftKey ? {...db, formDrafts: {...db.formDrafts}} : db;
    for (const key of draftKeys) {
        delete snapshot.formDrafts[key];
    }
    try {
        if (native) {
            if (exam && persistedActive === exam.id && native.saveActive) {
                const {id, stage, answers, modes, marks, times, index, drafts, attachments, sectionIndex, codeAnswers} = exam;
                const delta = stage === 'upload' ? {id, stage, attachments} : {id, stage, answers, modes, marks, times, index, drafts, sectionIndex};
                if (codeAnswers && stage === 'exam') {
                    delta.codeAnswers = codeAnswers;
                }
                ensureTransport().push(delta);
                return true;
            }
            if (options.preferences && !exam && !draftKey && !folderChange && native.savePreferences && !freshWorkspace) {
                return native.savePreferences(db.settings, db.mcpEpoch, options.daily ? db.dailyQuestions : undefined);
            }
            const result = options.start && native.startExam && !freshWorkspace && !draftKey && !folderChange
                ? native.startExam(exam, db.settings, exam.dailyDate ? db.dailyQuestions : undefined, db.mcpEpoch)
                : native.save(snapshot, draftKey, folderChange);
            if (result?.accepted) {
                freshWorkspace = false;
            }
            if (result?.state) {
                if (result.accepted && exam && result.state.active?.id === exam.id) {
                    Object.assign(exam, result.state.active);
                    db.active = exam;
                    persistedActive = exam.id;
                    ensureTransport();
                } else {
                    queueMicrotask(() => acceptState(result.state));
                    return false;
                }
            }
        } else {
            if (folderChange) {
                snapshot.formDrafts = PaperdeskFormDrafts.remapFolders(snapshot.formDrafts, folderChange);
            }
            localStorage.setItem('paperdesk-v1', JSON.stringify(snapshot));
        }
        if (folderChange) {
            const updatedDrafts = PaperdeskFormDrafts.remapFolders(unsavedDrafts, folderChange);
            if (updatedDrafts !== unsavedDrafts) {
                unsavedDrafts = updatedDrafts;
                persistRecoveryDrafts();
            }
        }
        if (draftKey) {
            db.formDrafts = snapshot.formDrafts;
            for (const key of draftKeys) {
                forgetRecoveryDraft(key);
            }
            if (draftKeys.includes(form?.draftKey)) {
                form.saved = true;
                clearTimeout(form.draftTimer);
            }
        }
        if (!exam) {
            libraryIndex.clear();
            paperView?.invalidate();
        }
        return true;
    } catch (error) {
        if (!options.quiet) {
            toast('保存失败：' + error.message + '，请重试。');
        }
        saveStatus('error');
        return false;
    }
}

async function transitionExam(stage,section=false){if(!exam||exam.stage!==stage||transitionBusy)return;const id=exam.id,sectionIndex=exam.sectionIndex;transitionBusy=true;const body=$('.exam-shell');if(body)body.inert=true;try{const t=ensureTransport();save();if(t&&!await t.flush()){if(exam?.id===id)toast('仍有未保存的作答，请重试保存或导出恢复稿。');return}if(exam?.id!==id||exam.stage!==stage||exam.sectionIndex!==sectionIndex)return;const state=section?await native.advanceSection(id,sectionIndex):await native.transition(id,stage);if(exam?.id===id)acceptState(state)}catch(err){if(transport?.latest)retainRecovery(transport.latest,err.message);else toast('提交失败：'+err.message)}finally{transitionBusy=false;if(body?.isConnected)body.inert=false}}
function sectionAllowed(i){return PaperdeskSections.allowed(exam,i)}
function nextSection(auto=false){if(!exam||exam.stage!=='exam'||PaperdeskTiming.isPaused(exam)||!PaperdeskSections.active(exam))return;if(native){if(!auto)transitionExam('exam',true);return}const at=auto?exam.sectionDeadline:examNow();closeModal();draftView=false;if(!PaperdeskSections.advance(exam,at,auto?'timeout':'manual')){finishExam(auto);return}lastTick=examNow();save();render()}
function recoveryHTML(){return recovery?`<div class="recovery-notice"><strong>有未确认的作答恢复稿</strong><span>不属于正式答案；建议导出备份。</span>${btn('导出恢复稿','download','exportRecovery','small')}${btn('清除提示',null,'dismissRecovery','small')}</div>`:''}
function toast(s){const e=$('#toast');e.textContent=s;e.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.add('hidden'),3200)}
const {mdHTML,htmlMD,formula,mathTypeset}=PaperdeskMarkdown.create(esc);
const {editorHTML,initEditor,captureSelection,restoreSelection}=PaperdeskEditorUI.create({$, $$,esc,ic,mdHTML,htmlMD,formula,mathTypeset,editors,getExam:()=>exam,getSettings:()=>db.settings,toast,readData,pickFile,openModal,closeModal,setModalCleanup:fn=>{modalCleanup=fn}});
let modalSession = null;
const tutorView = PaperdeskTutorUI.create({
    getState: () => db, esc, mdHTML, mathTypeset, toast,
    flush: async () => save() && await ensureTransport()?.flush(),
});

correctionEditors = PaperdeskCorrectionEditor.create({
    getState: () => db,
    saveCorrection(metadata, content, completed) {
        if (!native?.saveCorrection || freshWorkspace) {
            return mutateWorkspace(next => PaperdeskCorrections.save(next, metadata, content, completed),
                {draftKey: metadata.id, quiet: true});
        }
        try {
            const updatedAt = native.saveCorrection(metadata, content, completed, db.mcpEpoch);
            PaperdeskCorrections.save(db, metadata, content, completed, updatedAt);
            if (db.formDrafts) {
                delete db.formDrafts[metadata.id];
            }
            libraryIndex.clear();
            return true;
        } catch {
            return false;
        }
    },
    esc, editorHTML, initEditor, readFormDraft, persistFormDraft, forgetRecoveryDraft,
    disposeEditor: id => editors.delete(id),
    onSaved: () => {
        paperView?.invalidate();
        reviewView?.refreshCorrections();
        mistakeView?.refresh();
    },
});

paperView = PaperdeskPapersUI.create({
    getState: () => db,
    getPage: () => page,
    mutate: mutateWorkspace,
    render, openModal, closeModal, toast, esc, ic, btn, uid, normalizeQuestion,
    viewPaper: id => paperDetail(pget(id)),
    viewAttempt: id => {
        closeModal();
        reviewView.prepare(id);
        page = 'history';
        historyId = id;
        render();
    },
});

const variantView = PaperdeskVariantsUI.create({
    getState: () => db,
    visible: () => page === 'variants' && !exam,
    navigate: () => {
        closeModal();
        page = 'variants';
        render();
    },
    saveSets: variantSets => {
        // 只更新元数据，避免序列化历史手写附件。
        if (native.savePreferences(db.settings, db.mcpEpoch, undefined, variantSets)) {
            db.variantSets = variantSets;
            return true;
        }
        return false;
    },
    collect: (set, question) => {
        const item = {...question, source: 'AI 变式 · ' + set.origin.title};
        let added;
        if (mutateWorkspace(next => {
            added = PaperdeskPapers.collectAttemptQuestion(next, {questions: [item]}, 0, normalizeQuestion, uid);
        })) {
            toast(added ? '已加入题库 / 待整理' : '此题已在题库中');
        }
    },
    beginExam, render, openModal, toast, header, esc, btn, $,
});

reviewView = PaperdeskAttemptsUI.create({
    getState: () => db,
    getAttemptId: () => historyId,
    mutate: mutateWorkspace,
    render, header, recoveryHTML, esc, ic, btn, mdHTML, mathTypeset, fmtTime, mins, openModal, toast,
    setModalCleanup: cleanup => { modalCleanup = cleanup; },
    readFormDraft, persistFormDraft, forgetRecoveryDraft, correctionEditors, native,
    tagStrip: (attempt, question) => tagView.stripHTML({kind: 'attempt', attemptId: attempt.id, questionId: question.id}),
    mistakeStrip: (attempt, question) => mistakeView.attemptStripHTML(attempt, question) + variantView.entry(question, attempt),
});

tagView = PaperdeskTagsUI.create({
    getState: () => db,
    getFilter: () => ({tags: selectedTags, tagMode}),
    scopeQuestions: () => PaperdeskLibrary.filter(db.questions, {...currentFilter(), tags: []}, db.attempts),
    setFilter: (tags, mode) => {
        selectedTags = tags;
        tagMode = mode;
        listPage = 0;
        if (page !== 'library') {
            page = 'library';
            historyId = null;
            render();
        } else {
            showLibraryResults();
            fillList();
        }
    },
    mutate: mutateWorkspace,
    changed: () => {
        if (page === 'library') {
            fillList();
        } else {
            tagView.refresh();
        }
    },
    openModal, toast, esc, ic,
});

mistakeView = PaperdeskMistakesUI.create({
    variantEntry: variantView.entry,
    mutateSettings, mdHTML,
    getState: () => db,
    getPage: () => page,
    mutate: mutateWorkspace,
    render, header, openModal, closeModal, toast, esc, ic, uid,
    viewAttempt: (id, index) => {
        reviewView.prepare(id, index, 'correction');
        page = 'history';
        historyId = id;
        render();
    },
    viewManual: (questionId, correctionId) => {
        if (!qget(questionId)) {
            toast('题目已移至回收站，恢复后可继续订正');
            return;
        }
        page = 'library';
        folder = 'all';
        query = '';
        level = type = status = 'all';
        selectedTags = [];
        selected = questionId;
        listPage = Math.floor(db.questions.findIndex(question => question.id === questionId) / 100);
        tab = '笔记';
        showLibraryResults();
        render();
        const editor = $$('.correction-editor').find(root => root.dataset.correctionId === correctionId);
        if (editor) {
            const details = editor.closest('details');
            details.open = true;
            correctionEditors.mount(details);
            stopReadingRestoration();
            requestAnimationFrame(() => editor.scrollIntoView({block: 'start'}));
        }
    },
    viewQuestionHistory: questionId => {
        selected = questionId;
        tab = '历史';
        fillDetail();
    },
});

dailyView = PaperdeskDailyUI.create({
    getState: () => db,
    commit: commitWorkspaceState,
    mutate: mutateWorkspace,
    render, openModal, closeModal, toast, esc, ic, mdHTML, folderPickerHTML, bindFolderPicker,
    start: (question, date) => {
        if (exam) {
            setExamPaused(false);
            return;
        }
        beginExam([question], '每日一题 · ' + date + ' · ' + question.title, 0, true, false, null, false, date);
    },
    resume: () => setExamPaused(false),
    viewAttempt: id => {
        reviewView.prepare(id, 0, 'grading');
        page = 'history';
        historyId = id;
        render();
    },
});

codeView = PaperdeskCodingUI.create({
    getAttempt: () => exam,
    getState: () => db,
    update: codeAnswerChanged,
    flush: async () => {
        if (!save()) {
            return false;
        }
        return transport ? transport.flush() : true;
    },
    mutate: mutateWorkspace,
    esc, ic, toast, native,
});

const unsavedDraftStorageKey = 'paperdesk-unsaved-drafts-v1';
let unsavedDrafts = JSON.parse(localStorage.getItem(unsavedDraftStorageKey) || '{}');
let recoveryStored = true;
const draftWriteErrors = new Map();

function persistRecoveryDrafts() {
    // 主工作区写入失败时，恢复稿使用独立的界面存储；两个通道都失败则明确标注仅在内存中暂存。
    try {
        if (Object.keys(unsavedDrafts).length) {
            localStorage.setItem(unsavedDraftStorageKey, JSON.stringify(unsavedDrafts));
        } else {
            localStorage.removeItem(unsavedDraftStorageKey);
        }
        recoveryStored = true;
    } catch (error) {
        recoveryStored = false;
    }
}

function forgetRecoveryDraft(key) {
    delete unsavedDrafts[key];
    draftWriteErrors.delete(key);
    persistRecoveryDrafts();
}

function recoveryDraftSnapshot() {
    return structuredClone(unsavedDrafts);
}

function workspaceSnapshotWithRecovery() {
    const snapshot = native ? native.load() : db;
    return {...snapshot, formDrafts: {...snapshot.formDrafts, ...recoveryDraftSnapshot()}};
}

function readFormDraft(key) {
    if (Object.hasOwn(unsavedDrafts, key)) {
        return unsavedDrafts[key];
    }
    if (native?.loadFormDraft) {
        return native.loadFormDraft(key);
    }
    return db.formDrafts?.[key] || null;
}

function persistFormDraft(key, draft) {
    try {
        if (native?.saveFormDraft) {
            native.saveFormDraft(key, draft);
        } else {
            const drafts = {...db.formDrafts, [key]: draft};
            localStorage.setItem('paperdesk-v1', JSON.stringify({...db, formDrafts: drafts}));
            db.formDrafts = drafts;
        }
        forgetRecoveryDraft(key);
        return true;
    } catch (error) {
        unsavedDrafts[key] = structuredClone(draft);
        draftWriteErrors.set(key, error.message);
        persistRecoveryDrafts();
        return false;
    }
}

function updateFormDraftStatus(session) {
    const failed = Object.hasOwn(unsavedDrafts, session.draftKey);
    session.draftStatus.classList.toggle('hidden', !failed);
    session.draftStatus.querySelector('span').textContent = recoveryStored ? '草稿未保存 · 已保留恢复稿' : '草稿未保存 · 暂存于当前窗口';
    session.draftStatus.title = draftWriteErrors.get(session.draftKey) || '';
}

function noteDraftKey(id) {
    return 'note:' + id;
}

function noteValue(question) {
    return readFormDraft(noteDraftKey(question.id))?.editors.noteEditor.value ?? question.note ?? '';
}

function updateNoteSaveStatus(id) {
    if (selected !== id || !$('#noteEditor')) {
        return;
    }
    let bar = $('#noteEditor .note-save-status');
    if (!bar) {
        bar = document.createElement('div');
        bar.className = 'note-save-status hidden';
        bar.setAttribute('role', 'status');
        bar.innerHTML = '<span></span><button class="btn small" data-note-retry>重试保存</button><button class="btn small" data-note-export>导出恢复稿</button>';
        $('#noteEditor').prepend(bar);
        bar.querySelector('[data-note-retry]').onclick = () => saveLibraryNote(id, noteValue(qget(id)));
        bar.querySelector('[data-note-export]').onclick = () => download(id + '-笔记恢复稿.md', noteValue(qget(id)));
    }
    const pending = readFormDraft(noteDraftKey(id));
    bar.classList.toggle('hidden', !pending);
    bar.querySelector('span').textContent = recoveryStored ? '笔记未保存 · 已保留恢复稿' : '笔记未保存 · 暂存于当前窗口';
    bar.title = draftWriteErrors.get(noteDraftKey(id)) || '';
}

function saveLibraryNote(id, value) {
    const key = noteDraftKey(id);
    const draft = {fields: {}, editors: {noteEditor: {value, mode: editors.get('noteEditor')?.mode || 'rich'}}};
    persistFormDraft(key, draft);
    const accepted = mutateWorkspace(next => {
        next.questions.find(question => question.id === id).note = value;
    }, {draftKey: key, quiet: true});
    if (accepted) {
        forgetRecoveryDraft(key);
        if (libraryNote?.question.id === id) {
            libraryNote.question = qget(id);
        }
    }
    updateNoteSaveStatus(id);
    return accepted;
}


function captureFormDraft(session) {
    const fields = {};
    for (const field of session.root.querySelectorAll('.modalbody input, .modalbody select, .modalbody textarea')) {
        if (field.closest('.editor')) {
            continue;
        }
        let selector = field.id ? '#' + field.id : null;
        if (field.dataset.part !== undefined) {
            selector = `[data-part="${field.dataset.part}"][data-key="${field.dataset.key}"]`;
        }
        if (selector) {
            fields[selector] = {value: field.value, checked: field.checked};
        }
    }
    const editorValues = {};
    for (const [id, editor] of editors) {
        if (session.root.contains(editor.root)) {
            editorValues[id] = {value: editor.value, mode: editor.mode};
        }
    }
    return {fields, editors: editorValues, state: session.draftState?.()};
}

function saveFormDraft(session) {
    if (!session?.draftKey || session.closed || session.saved || session.restoring) {
        return true;
    }
    clearTimeout(session.draftTimer);
    const draft = captureFormDraft(session);
    const serialized = JSON.stringify(draft);
    if (serialized === session.lastDraft && !Object.hasOwn(unsavedDrafts, session.draftKey)) {
        return true;
    }
    const accepted = persistFormDraft(session.draftKey, draft);
    if (accepted) {
        session.lastDraft = serialized;
    }
    session.discardButton?.classList.remove('hidden');
    if (session.draftStatus) {
        updateFormDraftStatus(session);
    }
    return accepted;
}

function queueFormDraft(session) {
    if (session.closed || session.saved || session.restoring) {
        return;
    }
    clearTimeout(session.draftTimer);
    session.draftTimer = setTimeout(() => saveFormDraft(session), 250);
}

function clearFormDraft(session) {
    if (!session.draftKey || session.saved) {
        return true;
    }
    try {
        if (native?.deleteFormDraft) {
            native.deleteFormDraft(session.draftKey);
        } else {
            const drafts = {...db.formDrafts};
            delete drafts[session.draftKey];
            localStorage.setItem('paperdesk-v1', JSON.stringify({...db, formDrafts: drafts}));
            db.formDrafts = drafts;
        }
        forgetRecoveryDraft(session.draftKey);
        session.saved = true;
        return true;
    } catch (error) {
        toast('草稿清理失败：' + error.message);
        return false;
    }
}

function attachFormDraft(key, draft, getState) {
    const session = modalSession;
    session.draftKey = key;
    session.draftState = getState;
    session.restoring = true;
    if (draft) {
        for (const [selector, field] of Object.entries(draft.fields)) {
            const input = session.root.querySelector(selector);
            if (input) {
                input.value = field.value;
                if (input.type === 'checkbox') {
                    input.checked = field.checked;
                }
                input.dispatchEvent(new Event('change', {bubbles: true}));
                if (input.dataset.part !== undefined) {
                    input.dispatchEvent(new Event('input', {bubbles: true}));
                }
            }
        }
        for (const [id, savedEditor] of Object.entries(draft.editors)) {
            const editor = editors.get(id);
            editor.root.querySelector('[data-mode="source"]').click();
            editor.source.value = savedEditor.value;
            editor.source.dispatchEvent(new Event('input', {bubbles: true}));
            editor.root.querySelector('[data-mode="' + savedEditor.mode + '"]').click();
        }
    }
    session.restoring = false;
    session.lastDraft = JSON.stringify(captureFormDraft(session));
    for (const eventName of ['input', 'compositionend', 'change', 'click']) {
        session.root.addEventListener(eventName, () => queueFormDraft(session));
    }
    $('#modalCancel').textContent = '关闭';
    const discardButton = document.createElement('button');
    discardButton.className = 'btn small' + (draft ? '' : ' hidden');
    discardButton.textContent = '丢弃草稿';
    discardButton.style.marginRight = 'auto';
    discardButton.onclick = () => {
        if (clearFormDraft(session)) {
            closeModal();
        }
    };
    session.discardButton = discardButton;
    const draftStatus = document.createElement('div');
    draftStatus.className = 'form-draft-status hidden';
    draftStatus.setAttribute('role', 'status');
    draftStatus.innerHTML = '<span></span><button class="btn small">重试保存</button>';
    draftStatus.querySelector('button').onclick = () => saveFormDraft(session);
    session.draftStatus = draftStatus;
    session.root.querySelector('.modalfoot').prepend(discardButton, draftStatus);
    updateFormDraftStatus(session);
}

function focusModal(session) {
    const field = session.root.querySelector('.modalbody input:not([type="hidden"]), .modalbody textarea, .modalbody select');
    const target = field || session.root.querySelector('#modalCancel');
    target.focus();
}

function openModal(title, body, onOK, label = '保存', wide = false) {
    saveFormDraft(modalSession);
    const parent = modalSession && !modalSession.root.isConnected ? modalSession : null;
    if (modalSession && !parent) {
        modalSession.closed = true;
        clearTimeout(modalSession.draftTimer);
    }
    const opener = document.activeElement;
    const overlay = $('#overlay');
    overlay.innerHTML = `<div class="modalback"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modalhead"><h2 id="modalTitle">${esc(title)}</h2><button class="ib" id="modalX" title="关闭">${ic('close')}</button></div><div class="modalbody">${body}</div><div class="modalfoot"><button class="btn" id="modalCancel">取消</button>${onOK ? `<button class="btn primary" id="modalOK">${esc(label)}</button>` : ''}</div></div></div>`;
    const session = {root: overlay.firstElementChild, opener, parent};
    modalSession = session;
    $('#app').inert = true;
    $('#modalX').onclick = $('#modalCancel').onclick = closeModal;
    if (onOK) {
        $('#modalOK').onclick = async () => {
            if (session.committing) {
                return;
            }
            session.committing = true;
            try {
                const result = await onOK();
                if (result !== false) {
                    if (!clearFormDraft(session)) {
                        return;
                    }
                    if (overlay.firstElementChild === session.root) {
                        closeModal();
                    }
                }
            } catch (error) {
                toast('操作失败：' + error.message);
            } finally {
                session.committing = false;
            }
        };
    }
    requestAnimationFrame(() => {
        if (modalSession === session) {
            focusModal(session);
        }
    });
    mathTypeset(overlay);
}

function closeModal() {
    const session = modalSession;
    saveFormDraft(session);
    if (session) {
        session.closed = true;
        clearTimeout(session.draftTimer);
    }
    const restore = modalCleanup;
    modalCleanup = null;
    $('#overlay').innerHTML = '';
    restore?.();
    modalSession = session?.parent?.root.isConnected ? session.parent : null;
    $('#app').inert = Boolean(modalSession);
    if (modalSession) {
        focusModal(modalSession);
    } else if (session?.opener.isConnected) {
        session.opener.focus();
    }
}

window.addEventListener('beforeunload', () => saveFormDraft(modalSession));
document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.defaultPrevented || !modalSession) {
        return;
    }
    const controls = [...modalSession.root.querySelectorAll('button, input, textarea, select, [contenteditable="true"], [tabindex="0"]')]
        .filter(control => !control.disabled && control.getClientRects().length > 0);
    const first = controls[0];
    const last = controls.at(-1);
    const outside = !modalSession.root.contains(document.activeElement);
    if (outside || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
});

function pickFile(accept,multiple){return new Promise(resolve=>{let f=document.createElement('input');f.type='file';f.accept=accept;f.multiple=multiple;f.onchange=()=>resolve(multiple?Array.from(f.files):f.files[0]);f.oncancel=()=>resolve(multiple?[]:null);f.click()})}function readData(file){return new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)})}function download(name,text,type='text/plain'){let url=URL.createObjectURL(new Blob([text],{type}));let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function header(title, subtitle, actions = '') {
    return `<div class="pagehead ${subtitle ? 'has-subtitle' : ''}"><div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
}
const shortcutFolders = new Set(['all', 'fav', 'unpracticed', 'redo']);

function knowledgeFolderPaths() {
    return PaperdeskFolderOrder.paths(db);
}

function preferredQuestionFolder() {
    if (!shortcutFolders.has(folder)) {
        return folder;
    }
    const recent = db.settings.lastQuestionFolder;
    return knowledgeFolderPaths().includes(recent) ? recent : '待整理';
}

function normalizeFolderPath(value) {
    const path = value.split('/').map(part => part.trim()).filter(Boolean).join('/');
    if (!path || shortcutFolders.has(path) || path.split('/').some(part => part === '.' || part === '..')) {
        throw Error('请输入有效目录名称');
    }
    return path;
}

function commitWorkspaceState(nextState, options = {}) {
    const previous = db;
    db = nextState;
    if (!save(options)) {
        db = previous;
        return false;
    }
    const currentNote = libraryNote && qget(libraryNote.question.id);
    if (currentNote && noteValue(currentNote) === libraryNote.editor.value) {
        libraryNote.question = currentNote;
    }
    return true;
}

function mutateWorkspace(change, options = {}) {
    const nextState = structuredClone(db);
    change(nextState);
    return commitWorkspaceState(nextState, options);
}

function restoredWorkspaceView() {
    unsavedDrafts = {};
    draftWriteErrors.clear();
    persistRecoveryDrafts();
    page = 'library';
    folder = 'all';
    query = '';
    level = type = status = 'all';
    sort = 'default';
    selectedTags = [];
    tagMode = 'all';
    selected = db.questions[0]?.id;
    tab = '题目';
    listPage = 0;
    batchMode = false;
    checkedQuestions.clear();
    collapsed.clear();
    readingFocus = false;
    readingView = null;
    savedReadingView = null;
    libraryNote = null;
    stopReadingRestoration();
    localStorage.removeItem(readingStorageKey);
    db.settings.listCollapsed = false;
    db.settings.detailCollapsed = false;
    libraryIndex.clear();
    paperView.reset();
    render();
}

function initializeBrowserDrafts() {
    if (Object.hasOwn(db, 'formDrafts')) {
        return;
    }
    db.formDrafts = {};
    const prefix = 'paperdesk-form-draft:';
    for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key.startsWith(prefix)) {
            db.formDrafts[key.slice(prefix.length)] = JSON.parse(localStorage.getItem(key));
        }
    }
}

function createKnowledgeFolder(value) {
    const path = normalizeFolderPath(value);
    if (knowledgeFolderPaths().includes(path)) {
        throw Error('这个目录已存在，可直接选择');
    }
    const nextState = {...db, folders: [...db.folders, path]};
    return commitWorkspaceState(nextState) ? path : null;
}

function moveKnowledgeFolder(original, destination, relative = null) {
    const path = normalizeFolderPath(destination);
    if (original === '待整理') {
        throw Error('待整理是系统收集目录，请新建自己的目录');
    }
    if (path === original) {
        return path;
    }
    if (path.startsWith(original + '/')) {
        throw Error('不能将目录移入自己的子目录');
    }
    if (knowledgeFolderPaths().includes(path)) {
        throw Error('目标目录已存在，请选择其他名称');
    }
    const remap = value => value === original || value.startsWith(original + '/') ? path + value.slice(original.length) : value;
    const nextState = structuredClone(db);
    nextState.folders = [...new Set([...nextState.folders.map(remap), path])];
    PaperdeskFolderOrder.remap(nextState, original, path);
    for (const question of nextState.questions) {
        question.folder = remap(question.folder);
    }
    for (const preset of nextState.settings.savedFilters || []) {
        preset.folder = remap(preset.folder);
    }
    if (nextState.settings.lastQuestionFolder) {
        nextState.settings.lastQuestionFolder = remap(nextState.settings.lastQuestionFolder);
    }
    if (nextState.settings.dailyQuestion) {
        nextState.settings.dailyQuestion.folder = remap(nextState.settings.dailyQuestion.folder);
    }
    if (relative) {
        PaperdeskFolderOrder.place(nextState, path, relative.target, relative.position);
    }
    if (!commitWorkspaceState(nextState, {folderChange: {from: original, to: path}})) {
        return null;
    }
    collapsed = new Set([...collapsed].map(remap));
    return path;
}

function revealKnowledgeFolder(path) {
    const parts = path.split('/');
    for (let depth = 1; depth < parts.length; depth++) {
        collapsed.delete(parts.slice(0, depth).join('/'));
    }
    readingFocus = false;
    applyFilter({folder: path});
}

function folderPickerHTML(id, value, {allowRoot = false, canCreate = true, rootLabel = '顶层目录'} = {}) {
    return `<div class="folder-picker" data-picker="${id}" data-allow-root="${allowRoot}" data-root-label="${esc(rootLabel)}">
        <input type="hidden" id="${id}" value="${esc(value)}">
        <button type="button" class="btn folder-picker-trigger" data-picker-open aria-label="选择目录" aria-haspopup="listbox" aria-expanded="false">${ic('folder')}<span data-picker-label>${esc(value || rootLabel)}</span>${ic('down')}</button>
        <div class="folder-picker-panel hidden">
            <input type="search" class="folder-picker-search" data-picker-search aria-label="搜索目录" placeholder="搜索目录名称或完整路径…" autocomplete="off">
            <div class="folder-picker-options" role="listbox" aria-label="知识目录"></div>
            ${canCreate ? `<div class="folder-picker-create"><label class="field"><span>新建目录（可填完整路径）</span><input data-picker-new aria-label="新目录路径" placeholder="例如：数学/测度论"></label><button type="button" class="btn small" data-picker-create>新建并选中</button></div>` : ''}
        </div>
    </div>`;
}

function bindFolderPicker(id) {
    const input = document.getElementById(id);
    const root = input.closest('.folder-picker');
    const trigger = root.querySelector('[data-picker-open]');
    const panel = root.querySelector('.folder-picker-panel');
    const search = root.querySelector('[data-picker-search]');
    const options = root.querySelector('.folder-picker-options');
    const rootLabel = root.dataset.rootLabel;
    input.onchange = () => {
        root.querySelector('[data-picker-label]').textContent = input.value || rootLabel;
    };
    function choose(path) {
        input.value = path;
        input.dispatchEvent(new Event('change', {bubbles: true}));
        panel.classList.add('hidden');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.focus();
    }
    function paint() {
        const query = search.value.trim().toLocaleLowerCase();
        const paths = knowledgeFolderPaths();
        if (root.dataset.allowRoot === 'true') {
            paths.unshift('');
        }
        const matches = paths.filter(path => (path || rootLabel).toLocaleLowerCase().includes(query));
        options.innerHTML = matches.map(path => `<button type="button" class="folder-picker-option" role="option" aria-selected="${path === input.value}" data-picker-path="${esc(path)}" style="padding-left:${10 + (query ? 0 : Math.max(0, path.split('/').length - 1) * 12)}px">${ic('folder')}<span><strong>${esc(path.split('/').at(-1) || rootLabel)}</strong>${path.includes('/') ? `<small>${esc(path)}</small>` : ''}</span></button>`).join('') || '<div class="empty">没有匹配目录，请换个关键词。</div>';
    }
    trigger.onclick = () => {
        const opening = panel.classList.contains('hidden');
        panel.classList.toggle('hidden', !opening);
        trigger.setAttribute('aria-expanded', String(opening));
        if (opening) {
            search.value = '';
            paint();
            search.focus();
        }
    };
    search.oninput = paint;
    options.onclick = event => {
        const option = event.target.closest('[data-picker-path]');
        if (option) {
            choose(option.dataset.pickerPath);
        }
    };
    const createButton = root.querySelector('[data-picker-create]');
    if (createButton) {
        createButton.onclick = () => {
            try {
                const path = createKnowledgeFolder(root.querySelector('[data-picker-new]').value);
                if (path) {
                    choose(path);
                    toast('目录已创建，录题内容已保留');
                }
            } catch (error) {
                toast(error.message);
            }
        };
    }
    root.onkeydown = event => {
        if (panel.classList.contains('hidden')) {
            return;
        }
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            choose(input.value);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            const buttons = [...options.querySelectorAll('[data-picker-path]')];
            const index = buttons.indexOf(document.activeElement);
            const next = Math.max(0, Math.min(buttons.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
            event.preventDefault();
            buttons[next]?.focus();
        } else if (event.key === 'Enter' && event.target.matches('[data-picker-new]')) {
            event.preventDefault();
            createButton.click();
        }
    };
}

function openFolderDeletion(path) {
    openModal('删除知识目录', `<p>删除「${esc(path)}」及其子目录？其中的题目会移至「待整理」，题目内容和历史作答会保留。</p>`, () => {
        const matches = value => value === path || value.startsWith(path + '/');
        const nextState = structuredClone(db);
        nextState.folders = nextState.folders.filter(value => !matches(value));
        PaperdeskFolderOrder.remap(nextState, path, '待整理', true);
        if (!nextState.folders.includes('待整理')) {
            nextState.folders.push('待整理');
        }
        for (const question of nextState.questions) {
            if (matches(question.folder)) {
                question.folder = '待整理';
            }
        }
        for (const preset of nextState.settings.savedFilters || []) {
            if (matches(preset.folder)) {
                preset.folder = '待整理';
            }
        }
        if (nextState.settings.lastQuestionFolder && matches(nextState.settings.lastQuestionFolder)) {
            nextState.settings.lastQuestionFolder = '待整理';
        }
        if (nextState.settings.dailyQuestion && matches(nextState.settings.dailyQuestion.folder)) {
            nextState.settings.dailyQuestion.folder = '待整理';
        }
        if (!commitWorkspaceState(nextState, {folderChange: {from: path, to: '待整理', deleted: true}})) {
            return false;
        }
        revealKnowledgeFolder('待整理');
        return true;
    }, '删除目录并保留题目');
}


const folderDragType = 'application/x-paperdesk-folder';
const questionDragType = 'application/x-paperdesk-question';
let draggedKnowledgeFolder = null;

function closeDirectoryMenu() {
    $('.directory-context-menu')?.remove();
    $$('.folder-tree-row.context-target').forEach(row => row.classList.remove('context-target'));
}

function renderCollectionSidebar() {
    const scroll = $('.sidebar-scroll');
    const scrollTop = scroll.scrollTop;
    $('.directory-tree').innerHTML = knowledgeTreeHTML();
    bindDirectoryTree();
    scroll.scrollTop = scrollTop;
}

function beginDirectoryName(parent, original = null) {
    closeDirectoryMenu();
    if (original === '待整理') {
        return;
    }
    if (!original) {
        collapsed.delete(parent);
        renderCollectionSidebar();
    }
    const rows = $$('.folder-tree-row');
    const existingRow = rows.find(row => row.dataset.folderNode === original);
    const row = existingRow || document.createElement('div');
    const folderButton = existingRow?.querySelector('[data-folder]');
    folderButton?.classList.add('hidden');
    row.draggable = false;
    row.classList.add('folder-editing');
    const editor = document.createElement('div');
    editor.className = 'folder-inline-editor';
    const depth = original ? original.split('/').length - 1 : parent.split('/').filter(Boolean).length;
    editor.style.paddingLeft = (7 + depth * 14) + 'px';
    editor.innerHTML = `${ic('folder')}<input class="folder-inline-input" aria-label="目录名称" spellcheck="false">`;
    row.append(editor);
    if (!existingRow) {
        const descendants = rows.filter(item => parent && (item.dataset.folderNode === parent || item.dataset.folderNode.startsWith(parent + '/')));
        const lastChild = descendants.at(-1);
        if (lastChild) {
            lastChild.after(row);
        } else {
            $('.directory-tree').append(row);
        }
    }
    const input = editor.querySelector('input');
    let proposedName = '新目录';
    let suffix = 2;
    const paths = knowledgeFolderPaths();
    while (paths.includes(parent ? parent + '/' + proposedName : proposedName)) {
        proposedName = '新目录 ' + suffix++;
    }
    input.value = original ? original.split('/').at(-1) : proposedName;
    let finished = false;
    function cancel() {
        finished = true;
        if (folderButton) {
            editor.remove();
            folderButton.classList.remove('hidden');
            row.classList.remove('folder-editing');
            row.draggable = true;
            folderButton.focus();
        } else {
            row.remove();
        }
    }
    function commit(fromBlur = false) {
        if (finished) {
            return;
        }
        const name = input.value.trim();
        if (!name) {
            cancel();
            return;
        }
        try {
            if (name.includes('/')) {
                throw Error('目录名称不能包含 /；调整层级可直接拖动');
            }
            const destination = parent ? parent + '/' + name : name;
            const result = original ? moveKnowledgeFolder(original, destination) : createKnowledgeFolder(destination);
            if (!result) {
                return;
            }
            finished = true;
            revealKnowledgeFolder(result);
            $$('.sidebar [data-folder]').find(button => button.dataset.folder === result)?.focus();
        } catch (error) {
            toast(error.message);
            if (fromBlur) {
                cancel();
            } else {
                input.focus();
                input.select();
            }
        }
    }
    input.onkeydown = event => {
        if (event.isComposing || event.keyCode === 229) {
            return;
        }
        if (event.key === 'Enter' || event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Enter') {
                commit();
            } else {
                cancel();
            }
        }
    };
    input.onblur = () => commit(true);
    input.onclick = event => event.stopPropagation();
    input.focus();
    input.select();
    row.scrollIntoView({block: 'nearest'});
}

function openDirectoryMenu(path, clientX, clientY) {
    closeDirectoryMenu();
    const menu = document.createElement('div');
    menu.className = 'directory-context-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', path ? '目录操作' : '题库操作');
    const actions = [{action: 'create', label: path ? '新建子目录' : '新建目录'}];
    if (path && path !== '待整理') {
        actions.push({action: 'rename', label: '重命名', shortcut: 'F2'});
        if (path.includes('/')) {
            actions.push({action: 'root', label: '移至顶层'});
        }
        actions.push({action: 'delete', label: '删除目录…'});
    }
    menu.innerHTML = actions.map(item => `<button role="menuitem" aria-label="${item.label}" data-tree-action="${item.action}">${item.label}<span>${item.shortcut || ''}</span></button>`).join('');
    menu.style.left = clientX + 'px';
    menu.style.top = clientY + 'px';
    document.body.append(menu);
    const bounds = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(clientX, innerWidth - bounds.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(clientY, innerHeight - bounds.height - 8)) + 'px';
    $$('.folder-tree-row').find(row => row.dataset.folderNode === path)?.classList.add('context-target');
    menu.onclick = event => {
        const button = event.target.closest('[data-tree-action]');
        if (!button) {
            return;
        }
        closeDirectoryMenu();
        if (button.dataset.treeAction === 'create') {
            beginDirectoryName(path);
        } else if (button.dataset.treeAction === 'rename') {
            beginDirectoryName(path.split('/').slice(0, -1).join('/'), path);
        } else if (button.dataset.treeAction === 'delete') {
            openFolderDeletion(path);
        } else if (button.dataset.treeAction === 'root') {
            try {
                const result = moveKnowledgeFolder(path, path.split('/').at(-1));
                if (result) {
                    revealKnowledgeFolder(result);
                }
            } catch (error) {
                toast(error.message);
            }
        }
    };
    menu.onkeydown = event => {
        const buttons = [...menu.querySelectorAll('button')];
        const index = buttons.indexOf(document.activeElement);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const direction = event.key === 'ArrowDown' ? 1 : -1;
            buttons[(index + direction + buttons.length) % buttons.length].focus();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            closeDirectoryMenu();
        }
    };
    menu.querySelector('button').focus();
}

function folderDropDestination(source, parent) {
    if (!source || source === '待整理' || parent === source || parent.startsWith(source + '/')) {
        return null;
    }
    const destination = parent ? parent + '/' + source.split('/').at(-1) : source.split('/').at(-1);
    if (destination === source || knowledgeFolderPaths().includes(destination)) {
        return null;
    }
    return destination;
}

function clearDirectoryDrag() {
    draggedKnowledgeFolder = null;
    clearDirectoryDropIndicators();
    $$('.sidebar .drag-source').forEach(row => row.classList.remove('drag-source'));
}

function clearDirectoryDropIndicators() {
    for (const row of $$('.sidebar .drop-target, .sidebar .folder-drop-before, .sidebar .folder-drop-after')) {
        row.classList.remove('drop-target', 'folder-drop-before', 'folder-drop-after');
        row.style.removeProperty('--folder-drop-left');
    }
}

function directoryDropPosition(target, event) {
    if (!target.dataset.folderNode) {
        return 'inside';
    }
    const bounds = target.getBoundingClientRect();
    const edge = Math.min(8, bounds.height / 3);
    if (event.clientY < bounds.top + edge) {
        return 'before';
    }
    return event.clientY > bounds.bottom - edge ? 'after' : 'inside';
}

function directoryDropPlan(source, target, position) {
    if (!source || !knowledgeFolderPaths().includes(source)) {
        return null;
    }
    if (position === 'inside') {
        const destination = folderDropDestination(source, target);
        return destination ? {destination, parent: target, relative: null} : null;
    }
    const parent = PaperdeskFolderOrder.parent(target);
    if (source === target || parent === source || parent.startsWith(source + '/') || source === '待整理' && parent) {
        return null;
    }
    const destination = parent ? parent + '/' + source.split('/').at(-1) : source.split('/').at(-1);
    if (destination !== source && knowledgeFolderPaths().includes(destination)) {
        return null;
    }
    return {destination, parent, relative: {target, position}};
}

function markDirectoryDrop(target, position) {
    clearDirectoryDropIndicators();
    if (position === 'inside') {
        target.classList.add('drop-target');
        return;
    }
    let marker = target;
    if (position === 'after') {
        const descendants = $$('.sidebar [data-folder-node]').filter(row => row.dataset.folderNode.startsWith(target.dataset.folderNode + '/'));
        marker = descendants.at(-1) || target;
    }
    const depth = target.dataset.folderNode.split('/').length - 1;
    marker.style.setProperty('--folder-drop-left', (8 + depth * 14) + 'px');
    marker.classList.add('folder-drop-' + position);
}

function bindDirectoryDrop(target, parent) {
    target.ondragover = event => {
        const movingFolder = event.dataTransfer.types.includes(folderDragType);
        const movingQuestion = event.dataTransfer.types.includes(questionDragType);
        const position = movingFolder ? directoryDropPosition(target, event) : 'inside';
        const valid = movingFolder ? Boolean(directoryDropPlan(draggedKnowledgeFolder, parent, position)) : movingQuestion;
        if (!valid) {
            event.dataTransfer.dropEffect = 'none';
            clearDirectoryDropIndicators();
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        markDirectoryDrop(target, position);
        const scroll = $('.sidebar-scroll');
        const bounds = scroll.getBoundingClientRect();
        if (event.clientY < bounds.top + 28) {
            scroll.scrollTop -= 16;
        } else if (event.clientY > bounds.bottom - 28) {
            scroll.scrollTop += 16;
        }
    };
    target.ondragleave = event => {
        if (!target.contains(event.relatedTarget)) {
            clearDirectoryDropIndicators();
        }
    };
    target.ondrop = event => {
        event.preventDefault();
        event.stopPropagation();
        const source = event.dataTransfer.getData(folderDragType);
        const questionId = event.dataTransfer.getData(questionDragType);
        const position = directoryDropPosition(target, event);
        clearDirectoryDrag();
        try {
            if (source) {
                const plan = directoryDropPlan(source, parent, position);
                if (plan?.destination === source) {
                    if (mutateWorkspace(next => PaperdeskFolderOrder.place(next, source, parent, position))) {
                        renderCollectionSidebar();
                    }
                } else if (plan) {
                    const result = moveKnowledgeFolder(source, plan.destination, plan.relative);
                    if (result) {
                        revealKnowledgeFolder(result);
                        toast('已移动至 ' + (plan.parent || '顶层目录'));
                    }
                }
            } else if (questionId) {
                const destination = parent || '待整理';
                if (mutateWorkspace(next => {
                    next.questions.find(question => question.id === questionId).folder = destination;
                })) {
                    render();
                    toast('题目已移至 ' + destination);
                }
            }
        } catch (error) {
            toast(error.message);
        }
    };
}

function bindDirectoryTree() {
    const sidebar = $('.sidebar');
    const root = sidebar.querySelector('.collection-root');
    bindDirectoryDrop(root, '');
    sidebar.oncontextmenu = event => {
        if (event.target.closest('.folder-inline-input')) {
            return;
        }
        const row = event.target.closest('[data-folder-node]');
        if (row || event.target.closest('.directory-tree, .collection-root') || event.target.classList.contains('sidebar-scroll')) {
            event.preventDefault();
            openDirectoryMenu(row?.dataset.folderNode || '', event.clientX, event.clientY);
        }
    };
    sidebar.querySelector('.directory-tree').onclick = event => {
        const toggle = event.target.closest('[data-collapse]');
        if (toggle) {
            event.stopPropagation();
            const path = toggle.dataset.collapse;
            if (collapsed.has(path)) {
                collapsed.delete(path);
            } else {
                collapsed.add(path);
            }
            renderCollectionSidebar();
        }
    };
    for (const row of sidebar.querySelectorAll('[data-folder-node]')) {
        const path = row.dataset.folderNode;
        bindDirectoryDrop(row, path);
        row.ondragstart = event => {
            if (event.target.closest('input')) {
                event.preventDefault();
                return;
            }
            closeDirectoryMenu();
            draggedKnowledgeFolder = path;
            event.dataTransfer.setData(folderDragType, path);
            event.dataTransfer.effectAllowed = 'move';
            row.classList.add('drag-source');
        };
        row.ondragend = clearDirectoryDrag;
        row.onkeydown = event => {
            if (event.target.closest('input')) {
                return;
            }
            if (event.key === 'F2') {
                event.preventDefault();
                beginDirectoryName(path.split('/').slice(0, -1).join('/'), path);
            } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                event.preventDefault();
                const bounds = row.getBoundingClientRect();
                openDirectoryMenu(path, bounds.left + 16, bounds.bottom);
            }
        };
    }
}

document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.directory-context-menu')) {
        closeDirectoryMenu();
    }
});
window.addEventListener('blur', closeDirectoryMenu);

function knowledgeTreeHTML() {
    const paths = knowledgeFolderPaths();
    function tree(parent = '', depth = 0) {
        const children = paths.filter(path => path.split('/').slice(0, -1).join('/') === parent);
        return children.map(path => {
            const hasChildren = paths.some(child => child.startsWith(path + '/'));
            const questionCount = db.questions.filter(question => question.folder === path || question.folder.startsWith(path + '/')).length;
            return `<div class="folder-tree-row" data-folder-node="${esc(path)}" draggable="true">
                <button class="folder ${folder === path && page === 'library' ? 'active' : ''}" style="padding-left:${7 + depth * 14}px" data-folder="${esc(path)}" title="${esc(path)}">
                    ${hasChildren ? `<span data-collapse="${esc(path)}">${ic(collapsed.has(path) ? 'chev' : 'down', 'chev')}</span>` : '<span style="width:12px;flex:none"></span>'}
                    ${ic(folder === path ? 'folderopen' : 'folder')}
                    <span class="folder-name">${esc(path.split('/').at(-1))}</span><span class="count">${questionCount}</span>
                </button>
            </div>${collapsed.has(path) ? '' : tree(path, depth + 1)}`;
        }).join('');
    }
    return tree();
}

function side() {
    const navigation = [['home', 'home', '首页'], ['library', 'library', '题库'], ['papers', 'paper', '试卷'], ['history', 'history', '历史记录'], ['analysis', 'analytics', '训练分析'], ['mistakes', 'flag', '错因'], ...(native?.generateVariants ? [['variants', 'book', '变式练习']] : []), ['settings', 'settings', '设置']];
    if (!exam && PaperdeskWheatbay.enabled()) {
        navigation.splice(-1, 0, ['wheatbay', 'sprout', '麦穗湾']);
    }
    return `<aside class="sidebar" id="navigationSidebar">
        <div class="brand"><div class="brandmark">${ic('book')}</div><div><div class="brandname">Paperdesk</div></div></div>
        <div class="sidebar-scroll">
            ${navigation.map(([target, icon, label]) => `<button class="nav ${page === target ? 'active' : ''}" data-page="${target}">${ic(icon)}${label}${target === 'papers' ? `<span class="count">${db.papers.length}</span>` : ''}</button>`).join('')}
            <div class="navlabel">快捷集合</div>
            <button class="folder ${folder === 'fav' && page === 'library' ? 'active' : ''}" data-folder="fav">${ic('star')}我的收藏<span class="count">${db.questions.filter(question => question.fav).length}</span></button>
            <button class="folder ${folder === 'unpracticed' && page === 'library' ? 'active' : ''}" data-folder="unpracticed">${ic('clock')}尚未练习</button>
            <button class="folder ${folder === 'redo' && page === 'library' ? 'active' : ''}" data-folder="redo">${ic('flag')}值得重做</button>
            <div class="navlabel">知识目录</div>
            <div class="collection-root" title="拖动目录到这里可移至顶层；右键新建目录">
                <button class="folder ${folder === 'all' && page === 'library' ? 'active' : ''}" data-library-root data-folder="all">${ic('folderopen')}<span>我的题库</span></button>
            </div>
            <div class="directory-tree">${knowledgeTreeHTML()}</div>

        </div>${page === 'library' ? tagView.sidebarHTML() : ''}
    </aside>`;
}

function filterDescription() {
    const descriptions = ['目录：' + folderLabel()];
    if (query.trim()) {
        descriptions.push('搜索：' + query.trim());
    }
    if (level !== 'all') {
        descriptions.push('难度：L' + level);
    }
    if (type !== 'all') {
        descriptions.push('题型：' + type);
    }
    if (status !== 'all') {
        descriptions.push('掌握：' + status);
    }
    if (selectedTags.length) {
        descriptions.push('标签：' + selectedTags.join(tagMode === 'all' ? ' + ' : ' / '));
    }
    const sortLabels = {default: '默认顺序', level: '难度降序', title: '名称排序', recent: '最近修改'};
    descriptions.push('排序：' + sortLabels[sort]);
    return descriptions.join(' · ');
}

function updateFilterControls() {
    const hasConditions = Boolean(query.trim()) || level !== 'all' || type !== 'all' || status !== 'all' || sort !== 'default' || selectedTags.length > 0;
    const saveButton = $('[data-a="saveFilter"]');
    if (saveButton) {
        saveButton.disabled = !hasConditions && folder === 'all';
        saveButton.title = saveButton.disabled ? '先选择目录、输入搜索词或设置筛选条件' : '记住当前目录、搜索、筛选与排序，下次一键使用';
    }
    const resetButton = $('[data-reset-filters]');
    if (resetButton) {
        resetButton.disabled = !hasConditions;
    }
    const count = [level !== 'all', type !== 'all', status !== 'all', sort !== 'default'].filter(Boolean).length;
    const badge = $('#activeFilterCount');
    if (badge) {
        badge.textContent = String(count);
        badge.classList.toggle('hidden', count === 0);
    }
    $('[data-a="clearSearch"]')?.classList.toggle('hidden', query.length === 0);
}

function openSaveFilter() {
    const names = [];
    if (folder !== 'all') {
        names.push(folderLabel());
    }
    if (query.trim()) {
        names.push(query.trim().slice(0, 24));
    }
    if (level !== 'all') {
        names.push('L' + level);
    }
    if (type !== 'all') {
        names.push(type);
    }
    if (status !== 'all') {
        names.push(status);
    }
    names.push(...selectedTags);
    openModal('保存为常用筛选', `<div class="filter-save-summary">${esc(filterDescription())}</div><label class="field"><span>给这组条件起个名字</span><input id="filterName" value="${esc(names.join(' · ') || '我的常用筛选')}" placeholder="例如：概率论 · 未掌握"></label>`, () => {
        const name = $('#filterName').value.trim();
        if (!name) {
            throw Error('请给这组筛选条件起个名字');
        }
        if ((db.settings.savedFilters || []).some(preset => preset.name === name)) {
            throw Error('已有同名常用筛选，请换个名字');
        }
        if (!mutateWorkspace(next => {
            next.settings.savedFilters ??= [];
            next.settings.savedFilters.push({name, ...currentFilter()});
        })) {
            return false;
        }
        render();
        toast('已保存');
        return true;
    }, '保存常用筛选');
}

function libraryFilterControls() {
    const presets = db.settings.savedFilters || [];
    return `<div class="filter-heading"><strong>筛选</strong><span class="filter-scope">${esc(folderLabel())}</span><button class="btn small" data-reset-filters>重置</button></div>
        <div class="filters labelled-filters">
            <label>难度<select class="select" id="levelFilter">${opts([['all', '全部'], ...Array.from({length: 5}, (_, index) => [String(index + 1), 'L' + (index + 1)])], level)}</select></label>
            <label>题型<select class="select" id="typeFilter">${opts([['all', '全部'], ...['解答题', '单选题', '多选题', '填空题', '综合题', '代码题'].map(value => [value, value])], type)}</select></label>
            <label>掌握状态<select class="select" id="statusFilter">${opts([['all', '全部'], ...['未练习', '未掌握', '部分掌握', '已掌握', '值得重做'].map(value => [value, value])], status)}</select></label>
            <label>排序<select class="select" id="sortFilter">${opts([['default', '默认顺序'], ['level', '难度降序'], ['title', '名称排序'], ['recent', '最近修改']], sort)}</select></label>
        </div>
        <div class="filter-actions">${btn('保存为常用筛选', 'plus', 'saveFilter', 'small')}</div>
        ${presets.length ? `<div class="library-presets"><div class="preset-heading">常用筛选</div><div class="library-presets-list">${presets.map((preset, index) => `<div class="library-preset"><button class="btn small" data-a="useFilter:${index}">${esc(preset.name)}</button><button class="ib" data-a="deleteFilter:${index}" aria-label="删除常用筛选：${esc(preset.name)}" title="删除">${ic('close')}</button></div>`).join('')}</div></div>` : ''}`;
}

function topLibrarySearch() {
    return `<div class="top-library-search">
        ${ic('search')}
        <input id="qSearch" value="${esc(query)}" aria-label="搜索题库" placeholder="${folder === 'all' ? '搜索题目、标签或内容' : '在「' + esc(folderLabel()) + '」中搜索'}" autocomplete="off" title="搜索题库（Cmd/Ctrl+F）">
        <button class="ib ${query ? '' : 'hidden'}" data-a="clearSearch" aria-label="清除搜索" title="清除搜索">${ic('close')}</button>
        <details class="library-search-filters">
            <summary class="filter-trigger" aria-label="筛选题目" title="筛选题目">${ic('filter')}<span id="activeFilterCount" class="filter-count hidden"></span></summary>
            <div class="search-filter-popover" role="dialog" aria-label="筛选题目">${libraryFilterControls()}</div>
        </details>
    </div>`;
}

function showLibraryResults() {
    readingFocus = false;
    db.settings.listCollapsed = false;
    delete db.settings.listCollapsedBeforeSideNotes;
    applyPanelLayout();
}

function bindLibraryControls() {
    fillList();
    $('#qSearch').oninput = event => {
        query = event.target.value;
        listPage = 0;
        showLibraryResults();
        fillList();
    };
    const filters = [
        ['levelFilter', value => level = value],
        ['typeFilter', value => type = value],
        ['statusFilter', value => status = value],
        ['sortFilter', value => sort = value],
    ];
    for (const [id, update] of filters) {
        $('#' + id).onchange = event => {
            update(event.target.value);
            listPage = 0;
            showLibraryResults();
            fillList();
        };
    }
    $('.library-search-filters').onkeydown = event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            $('.library-search-filters').open = false;
            $('#qSearch').focus();
        }
    };
    const handle = $('#listResize');
    handle.onpointerdown = event => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = $('.listpane').offsetWidth;
        handle.setPointerCapture(event.pointerId);
        handle.onpointermove = movement => {
            listWidth = Math.max(240, Math.min(570, startWidth + movement.clientX - startX));
            $('.listpane').style.width = listWidth + 'px';
        };
        handle.onpointerup = () => {
            handle.onpointermove = null;
            db.settings.listWidth = listWidth;
            savePreferences();
        };
    };
}

document.addEventListener('click', event => {
    if (event.target.closest('[data-reset-filters]')) {
        applyFilter({folder});
    }
});

document.addEventListener('pointerdown', event => {
    for (const panel of $$('.library-search-filters[open], .reading-appearance[open]')) {
        if (!panel.contains(event.target)) {
            panel.open = false;
        }
    }
});


const workspacePanels = {
    mistakeCategories: {
        setting: 'mistakeCategoriesCollapsed',
        label: '错因分类栏',
        target: 'mistakeCategoriesPane',
        divider: 'M8 4v16m8-16v16',
    },
    paperTopics: {
        setting: 'paperTopicsCollapsed',
        label: '试卷分类栏',
        target: 'paperTopicsPane',
        divider: 'M8 4v16m8-16v16',
    },
    sidebar: {
        setting: 'sidebarCollapsed',
        label: '左侧栏',
        target: 'navigationSidebar',
        divider: 'M8 4v16',
    },
    list: {
        setting: 'listCollapsed',
        label: '题目列表',
        target: 'questionListPane',
        divider: 'M8 4v16m8-16v16',
    },
    detail: {
        setting: 'detailCollapsed',
        label: '右侧栏',
        target: 'qDetail',
        divider: 'M16 4v16',
    },
};
let readingFocus = false;

const readingStorageKey = 'paperdesk-reading-v3';
const readingScrollRegions = {
    content: '.detailcontent',
    primary: '.question-reading-pane',
    rich: '#noteEditor .editable',
    source: '#noteEditor .source',
};
let savedReadingView = JSON.parse(localStorage.getItem(readingStorageKey) || 'null');
let readingView = null;
let libraryNote = null;
let readingSaveTimer;
let readingResizeObserver;
let restoringReadingPosition = false;

function applyReadingPreferences() {
    document.documentElement.style.setProperty('--reading-font-size', (db.settings.readingFontSize || 14) + 'px');
    document.documentElement.style.setProperty('--reading-line-height', db.settings.readingLineHeight || 1.9);
}

function readingAppearanceControl() {
    const fontSize = db.settings.readingFontSize || 14;
    const lineHeight = db.settings.readingLineHeight || 1.9;
    return `<details class="reading-appearance">
        <summary class="btn small" aria-label="阅读字号与行距" title="阅读字号与行距">Aa</summary>
        <div class="reading-appearance-popover">
            <label for="readingFontSize">字号 <output id="readingFontValue">${fontSize}px</output></label>
            <input id="readingFontSize" data-reading-preference="readingFontSize" type="range" min="12" max="24" step="1" value="${fontSize}">
            <label for="readingLineHeight">行距 <output id="readingLineValue">${lineHeight}</output></label>
            <input id="readingLineHeight" data-reading-preference="readingLineHeight" type="range" min="1.4" max="2.4" step="0.1" value="${lineHeight}">
        </div>
    </details>`;
}

function rememberReadingPosition() {
    const root = $('#qDetail');
    if (!readingView || !root?.querySelector('.detailcontent')) {
        return;
    }
    if (!restoringReadingPosition) {
        for (const [name, selector] of Object.entries(readingScrollRegions)) {
            const region = root.querySelector(selector);
            if (region?.getClientRects().length) {
                readingView.scroll[name] = region.scrollTop;
            }
        }
    }
    readingView.scrollByTab[readingView.tab] = readingView.sideNotes ? readingView.scroll.primary : readingView.scroll.content;
    const noteEditor = editors.get('noteEditor');
    if (libraryNote && noteEditor?.root.isConnected && noteEditor.mode === 'rich') {
        libraryNote.selection = captureSelection(noteEditor);
    }
    if (noteEditor?.root.isConnected) {
        readingView.editorMode = noteEditor.mode;
    }
    readingView.focus = readingFocus;
    savedReadingView = structuredClone(readingView);
    // 阅读位置只写界面存储，避免滚轮操作频繁提交整个 SQLite 工作区。
    localStorage.setItem(readingStorageKey, JSON.stringify(savedReadingView));
}

function stopReadingRestoration() {
    restoringReadingPosition = false;
    readingResizeObserver?.disconnect();
}

function restoreReadingOffsets(view) {
    if (readingView !== view || !restoringReadingPosition) {
        return;
    }
    for (const [name, selector] of Object.entries(readingScrollRegions)) {
        const region = $('#qDetail')?.querySelector(selector);
        if (region?.getClientRects().length) {
            region.scrollTop = view.scroll[name] || 0;
        }
    }
}

function activateReadingView() {
    readingResizeObserver?.disconnect();
    const sameQuestion = savedReadingView?.selected === selected;
    const previousScroll = sameQuestion ? savedReadingView.scroll : {};
    const scrollByTab = sameQuestion ? {...savedReadingView.scrollByTab} : {};
    if (sameQuestion) {
        scrollByTab[savedReadingView.tab] = savedReadingView.sideNotes ? previousScroll.primary : previousScroll.content;
    }
    const bodyScroll = scrollByTab[tab] || 0;
    readingView = {
        selected,
        tab,
        filter: currentFilter(),
        listPage,
        focus: readingFocus,
        sideNotes: Boolean($('#qDetail .question-reading-pane')),
        editorMode: sameQuestion ? savedReadingView.editorMode : 'rich',
        scrollByTab,
        scroll: {
            content: bodyScroll,
            primary: bodyScroll,
            rich: previousScroll.rich || 0,
            source: previousScroll.source || 0,
        },
    };
    const view = readingView;
    restoringReadingPosition = true;
    if (view.editorMode === 'source') {
        $('#noteEditor [data-mode="source"]')?.click();
    }
    requestAnimationFrame(() => restoreReadingOffsets(view));
    // 本地公式和图片渲染可能改变正文高度，首次排版完成前继续恢复目标位置。
    readingResizeObserver = new ResizeObserver(() => restoreReadingOffsets(view));
    for (const content of $$('#qDetail .doc:not(.editable), #qDetail .editable > *')) {
        readingResizeObserver.observe(content);
    }
    rememberReadingPosition();
}

function restoreReadingSession() {
    if (!savedReadingView || !qget(savedReadingView.selected)) {
        return;
    }
    selected = savedReadingView.selected;
    tab = savedReadingView.tab;
    ({folder, query, level, type, status, sort} = savedReadingView.filter);
    selectedTags = savedReadingView.filter.tags || [];
    tagMode = savedReadingView.filter.tagMode || 'all';
    listPage = savedReadingView.listPage;
    readingFocus = savedReadingView.focus;
}

function questionNavigation() {
    const questions = filtered();
    const index = questions.findIndex(question => question.id === selected);
    return `<nav class="question-navigation" aria-label="题目切换">
        <button class="ib" data-question-step="-1" aria-label="上一题" title="上一题（Alt/⌥ + ←）" ${index <= 0 ? 'disabled' : ''}>${ic('arrowleft')}</button>
        <span class="smallmuted" aria-live="polite">${index + 1} / ${questions.length}</span>
        <button class="ib" data-question-step="1" aria-label="下一题" title="下一题（Alt/⌥ + →）" ${index + 1 >= questions.length ? 'disabled' : ''}>${ic('arrowright')}</button>
    </nav>`;
}

function changeLibraryQuestion(step) {
    const questions = filtered();
    const currentIndex = questions.findIndex(question => question.id === selected);
    const nextIndex = currentIndex + step;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= questions.length) {
        return;
    }
    rememberReadingPosition();
    selected = questions[nextIndex].id;
    listPage = Math.floor(nextIndex / 100);
    fillList();
    const selectedRow = $('.qrow.selected');
    if (selectedRow?.getClientRects().length) {
        selectedRow.scrollIntoView({block: 'nearest'});
    }
}

function applyNotesWidth() {
    const ratio = db.settings.questionNotesRatio || 50;
    document.documentElement.style.setProperty('--question-pane-share', ratio + 'fr');
    document.documentElement.style.setProperty('--notes-pane-share', (100 - ratio) + 'fr');
    const handle = $('#notesResize');
    if (handle) {
        handle.setAttribute('aria-valuenow', String(ratio));
        handle.setAttribute('aria-valuetext', `题干 ${ratio}%，笔记 ${100 - ratio}%`);
    }
}

function setNotesRatio(ratio) {
    db.settings.questionNotesRatio = Math.round(Math.max(25, Math.min(75, ratio)) * 10) / 10;
    applyNotesWidth();
}

function bindNotesResize() {
    const handle = $('#notesResize');
    if (!handle) {
        return;
    }
    applyNotesWidth();
    let dragStart = null;
    handle.onpointerdown = event => {
        if (event.button !== 0) {
            return;
        }
        event.preventDefault();
        stopReadingRestoration();
        const questionWidth = $('.question-reading-pane').getBoundingClientRect().width;
        const notesWidth = $('.side-notes-pane').getBoundingClientRect().width;
        dragStart = {
            pointerId: event.pointerId,
            clientX: event.clientX,
            ratio: db.settings.questionNotesRatio || 50,
            width: questionWidth + notesWidth,
        };
        handle.setPointerCapture(event.pointerId);
        document.body.classList.add('resizing-notes');
    };
    handle.onpointermove = event => {
        if (!dragStart || event.pointerId !== dragStart.pointerId) {
            return;
        }
        const delta = (event.clientX - dragStart.clientX) / dragStart.width * 100;
        setNotesRatio(dragStart.ratio + delta);
    };
    const finishResize = event => {
        if (!dragStart || event.pointerId !== dragStart.pointerId) {
            return;
        }
        dragStart = null;
        document.body.classList.remove('resizing-notes');
        if (handle.hasPointerCapture(event.pointerId)) {
            handle.releasePointerCapture(event.pointerId);
        }
        savePreferences();
    };
    handle.onpointerup = finishResize;
    handle.onpointercancel = finishResize;
    handle.onlostpointercapture = finishResize;
    handle.ondblclick = () => {
        setNotesRatio(50);
        savePreferences();
    };
    handle.onkeydown = event => {
        if (event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }
        const ratio = db.settings.questionNotesRatio || 50;
        const keyboardRatios = {ArrowLeft: ratio - 2, ArrowRight: ratio + 2, Home: 25, End: 75};
        if (!Object.hasOwn(keyboardRatios, event.key)) {
            return;
        }
        event.preventDefault();
        setNotesRatio(keyboardRatios[event.key]);
        savePreferences();
    };
}

function sideNotesVisible() {
    return Boolean(db.settings.notesSideBySide) && ['题目', '答案', '题解'].includes(tab);
}

function questionBodyWithNotes(content, question) {
    if (!sideNotesVisible()) {
        return `<div class="detailcontent">${content}</div>`;
    }
    return `<div class="detailcontent with-side-notes">
        <section class="question-reading-pane" aria-label="题目阅读">${content}</section>
        <div id="notesResize" class="notes-resize-handle" role="separator" aria-label="调整题干与笔记宽度" aria-orientation="vertical" aria-valuemin="25" aria-valuemax="75" tabindex="0" title="拖动调整宽度；方向键微调；双击均分"></div>
        <section class="side-notes-pane" aria-label="并排笔记">
            <div class="sectionlabel">个人笔记 · 自动保存</div>
            ${libraryNotesHTML(question)}
        </section>
    </div>`;
}

function toggleSideNotes() {
    rememberReadingPosition();
    const opening = !sideNotesVisible();
    if (opening) {
        if (!db.settings.notesSideBySide) {
            db.settings.listCollapsedBeforeSideNotes = Boolean(db.settings.listCollapsed);
        }
        db.settings.listCollapsed = true;
        db.settings.detailCollapsed = false;
        if (!['题目', '答案', '题解'].includes(tab)) {
            tab = '题目';
        }
    } else if (Object.hasOwn(db.settings, 'listCollapsedBeforeSideNotes')) {
        db.settings.listCollapsed = db.settings.listCollapsedBeforeSideNotes;
        delete db.settings.listCollapsedBeforeSideNotes;
    }
    db.settings.notesSideBySide = opening;
    applyPanelLayout();
    fillDetail();
    savePreferences();
}

document.addEventListener('input', event => {
    const setting = event.target.dataset.readingPreference;
    if (!setting) {
        return;
    }
    db.settings[setting] = Number(event.target.value);
    $('#readingFontValue').textContent = (db.settings.readingFontSize || 14) + 'px';
    $('#readingLineValue').textContent = db.settings.readingLineHeight || 1.9;
    applyReadingPreferences();
});

document.addEventListener('change', event => {
    if (event.target.dataset.readingPreference) {
        savePreferences();
    }
});

document.addEventListener('scroll', event => {
    if (!(event.target instanceof Element) || !event.target.closest('#qDetail') || restoringReadingPosition) {
        return;
    }
    clearTimeout(readingSaveTimer);
    readingSaveTimer = setTimeout(rememberReadingPosition, 120);
}, true);

for (const eventName of ['wheel', 'pointerdown', 'keydown']) {
    document.addEventListener(eventName, event => {
        if (event.target instanceof Element && event.target.closest('#qDetail')) {
            stopReadingRestoration();
        }
    }, {capture: true, passive: true});
}

window.addEventListener('beforeunload', rememberReadingPosition);


function panelIsCollapsed(panel) {
    if (readingFocus && page === 'library') {
        return panel !== 'detail';
    }
    return Boolean(db.settings[workspacePanels[panel].setting]);
}

function panelToggle(panel) {
    const config = workspacePanels[panel];
    const collapsed = panelIsCollapsed(panel);
    const title = (collapsed ? '展开' : '收起') + config.label;
    return `<button class="ib panel-toggle" data-panel-toggle="${panel}" title="${title}" aria-label="${title}" aria-controls="${config.target}" aria-expanded="${!collapsed}">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="${config.divider}"/></svg>
    </button>`;
}

function applyPanelLayout() {
    const shell = $('.shell');
    shell.classList.toggle('reading-focus', readingFocus && page === 'library');
    for (const [panel, config] of Object.entries(workspacePanels)) {
        shell.classList.toggle(panel + '-collapsed', Boolean(db.settings[config.setting]));
    }
    for (const button of $$('[data-panel-toggle]')) {
        const config = workspacePanels[button.dataset.panelToggle];
        const collapsed = panelIsCollapsed(button.dataset.panelToggle);
        const title = (collapsed ? '展开' : '收起') + config.label;
        button.setAttribute('aria-expanded', String(!collapsed));
        button.setAttribute('aria-label', title);
        button.title = title;
    }
    const focusButton = $('[data-reading-toggle]');
    if (focusButton) {
        focusButton.innerHTML = ic('expand') + (readingFocus ? '退出专注' : '专注阅读');
        focusButton.setAttribute('aria-pressed', String(readingFocus));
        focusButton.title = readingFocus ? '退出专注阅读（Esc）' : '专注阅读（Ctrl/Cmd+Shift+F）';
    }
    if (restoringReadingPosition && readingView) {
        const view = readingView;
        requestAnimationFrame(() => restoreReadingOffsets(view));
    }
    rememberReadingPosition();
}

function toggleReadingFocus() {
    rememberReadingPosition();
    readingFocus = !readingFocus;
    applyPanelLayout();
}

function toggleQuestionHeader(button) {
    const collapsed = db.settings.questionHeaderCollapsed !== false;
    db.settings.questionHeaderCollapsed = !collapsed;
    $('.detailtop').classList.toggle('compact', !collapsed);
    $('#questionMetadata').classList.toggle('hidden', !collapsed);
    const title = collapsed ? '收起题目信息' : '展开题目信息';
    button.setAttribute('aria-expanded', String(collapsed));
    button.setAttribute('aria-label', title);
    button.title = title;
    button.innerHTML = ic(collapsed ? 'down' : 'chev');
    savePreferences();
}

// 布局变化仅隐藏面板，保留编辑器、笔记光标、撤销历史和滚动位置。
document.addEventListener('click', event => {
    const questionStep = event.target.closest('[data-question-step]');
    if (questionStep && !questionStep.disabled) {
        changeLibraryQuestion(Number(questionStep.dataset.questionStep));
        return;
    }
    if (event.target.closest('[data-notes-toggle]')) {
        toggleSideNotes();
        return;
    }
    if (event.target.closest('[data-reading-toggle]')) {
        toggleReadingFocus();
        return;
    }
    const headerButton = event.target.closest('[data-question-header]');
    if (headerButton) {
        toggleQuestionHeader(headerButton);
        return;
    }
    const button = event.target.closest('[data-panel-toggle]');
    if (!button) {
        return;
    }
    rememberReadingPosition();
    const panel = button.dataset.panelToggle;
    const collapsed = panelIsCollapsed(panel);
    readingFocus = false;
    if (panel === 'list' || panel === 'detail') {
        delete db.settings.listCollapsedBeforeSideNotes;
    }
    db.settings[workspacePanels[panel].setting] = !collapsed;
    // 列表和正文至少保留一个，避免出现没有内容、也无从选题的空白页。
    if (panel === 'list') {
        db.settings.detailCollapsed = false;
    } else if (panel === 'detail') {
        db.settings.listCollapsed = false;
    }
    applyPanelLayout();
    savePreferences();
});

document.addEventListener('keydown', event => {
    if (page !== 'library' || exam || $('#overlay').childElementCount) {
        return;
    }
    const openPopover = $('.library-search-filters[open], .reading-appearance[open]');
    if (event.key === 'Escape' && openPopover) {
        event.preventDefault();
        openPopover.open = false;
        openPopover.querySelector('summary').focus();
        return;
    }
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        $('#qSearch').focus();
        $('#qSearch').select();
        return;
    }
    const isQuestionShortcut = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && ['ArrowLeft', 'ArrowRight'].includes(event.key);
    if (isQuestionShortcut) {
        // 保留输入框和编辑器里的 Alt/Option + 方向键单词移动行为。
        const editing = event.target.closest('input, textarea, select, [contenteditable="true"]');
        if (editing || event.isComposing) {
            return;
        }
        event.preventDefault();
        changeLibraryQuestion(event.key === 'ArrowLeft' ? -1 : 1);
        return;
    }
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'f' && !event.repeat) {
        event.preventDefault();
        toggleReadingFocus();
    } else if (event.key === 'Escape' && readingFocus) {
        readingFocus = false;
        applyPanelLayout();
    }
});

const themePreferenceKey = 'paperdesk-theme-v3';

function themeToggleButton() {
    const dark = Boolean(db.settings.dark);
    const label = dark ? '切换到浅色模式' : '切换到深色模式';
    return `<button class="ib theme-toggle" data-theme-toggle aria-pressed="${dark}" aria-label="${label}" title="${label}">${ic(dark ? 'sun' : 'moon')}</button>`;
}

function applyThemePreference() {
    const preference = localStorage.getItem(themePreferenceKey);
    if (preference !== null) {
        db.settings.dark = preference === 'dark';
    }
    document.body.classList.toggle('dark', Boolean(db.settings.dark));
    for (const button of $$('[data-theme-toggle]')) {
        const label = db.settings.dark ? '切换到浅色模式' : '切换到深色模式';
        button.innerHTML = ic(db.settings.dark ? 'sun' : 'moon');
        button.setAttribute('aria-pressed', String(Boolean(db.settings.dark)));
        button.setAttribute('aria-label', label);
        button.title = label;
    }
    const checkbox = $('#darkToggle');
    if (checkbox) {
        checkbox.checked = Boolean(db.settings.dark);
    }
}

function setTheme(dark) {
    db.settings.dark = dark;
    // 考试期间只保存界面偏好，不触发答案提交或改变考试状态。
    localStorage.setItem(themePreferenceKey, dark ? 'dark' : 'light');
    applyThemePreference();
    if (!exam) {
        savePreferences();
    }
}

document.addEventListener('click', event => {
    if (event.target.closest('[data-theme-toggle]')) {
        setTheme(!db.settings.dark);
    }
});

function appShell(content) {
    const layoutClasses = Object.entries(workspacePanels)
        .filter(([, config]) => db.settings[config.setting])
        .map(([panel]) => panel + '-collapsed');
    if (readingFocus && page === 'library') {
        layoutClasses.push('reading-focus');
    }
    let search = '<div class="windowtitle">Paperdesk</div>';
    if (page === 'library') {
        search = topLibrarySearch();
    } else if (page === 'papers') {
        search = paperView.search();
    }
    return `<div class="shell ${layoutClasses.join(' ')}">
        <div class="titlebar">
            <div class="titlebar-leading">
                <div class="traffic" aria-hidden="true"><i></i><i></i><i></i></div>
                <div class="panel-toggles" role="group" aria-label="面板显示">
                    ${panelToggle('sidebar')}
                    ${page === 'library' ? panelToggle('list') + panelToggle('detail') : ''}
                    ${page === 'papers' ? panelToggle('paperTopics') : ''}
                    ${page === 'mistakes' ? panelToggle('mistakeCategories') : ''}
                </div>
            </div>
            ${search}
            <div class="titlebar-trailing">
                ${page === 'library' ? readingAppearanceControl() : ''}
                ${page === 'library' ? `<button class="btn small reading-toggle" data-reading-toggle aria-pressed="${readingFocus}" title="专注阅读（Ctrl/Cmd+Shift+F）">${ic('expand')}${readingFocus ? '退出专注' : '专注阅读'}</button>` : ''}
                ${themeToggleButton()}
            </div>
        </div>
        <div class="layout">${side()}<main class="main">${content}</main></div>
    </div>`;
}

function questionHeader(question) {
    const collapsed = db.settings.questionHeaderCollapsed !== false;
    const toggleTitle = collapsed ? '展开题目信息' : '收起题目信息';
    const difficulty = ['', '基础', '常规', '进阶', '困难', '挑战'][question.level] || '未设置';
    return `<div class="detailtop ${collapsed ? 'compact' : ''}">
        <div class="detailtitle">
            <h2 title="${esc(question.title)}">${esc(question.title)}</h2>
            <div class="question-header-actions">
                ${native?.searchZhiyan ? '<button class="btn small" data-zy-edit>关联知研</button>' : ''}
                <button class="btn small notes-toggle" data-notes-toggle aria-pressed="${sideNotesVisible()}" title="${sideNotesVisible() ? '收起并排笔记' : '打开并排笔记'}">并排笔记</button>
                ${ib('star', 'fav:' + question.id, '收藏题目', question.fav)}
                ${ib('edit', 'editQuestion', '编辑题目')}
                <button class="ib" data-question-header aria-controls="questionMetadata" aria-expanded="${!collapsed}" aria-label="${toggleTitle}" title="${toggleTitle}">${ic(collapsed ? 'chev' : 'down')}</button>
            </div>
        </div>
        <div id="questionMetadata" class="question-metadata ${collapsed ? 'hidden' : ''}">
            <div class="bread">题库 ${ic('chev')} ${esc(question.folder.replaceAll('/', ' / '))}</div>
            <div class="detailmeta">
                <span class="tag blue">${esc(question.type)}</span>
                <span class="level l${question.level}">L${question.level} · ${difficulty}</span>
                <span>${question.score} 分 · ${question.minutes} 分钟</span>
            </div>
        </div>
        ${tagView.stripHTML({kind: 'library', id: question.id})}
        ${mistakeView.libraryStripHTML(question)}
        ${native?.openZhiyan ? '<div class="zy-links">' + PaperdeskZhiyan.strip(question, esc) + '</div>' : ''}
        <div class="detail-toolbar">
            <div class="tabs">${['题目', '答案', '题解', '笔记', '历史', '属性'].map(label => `<button class="tab ${tab === label ? 'active' : ''}" data-tab="${label}">${label}</button>`).join('')}</div>
            ${questionNavigation()}
        </div>
    </div>`;
}
function filtered() {
    if (query.trim() && db.corrections?.length) {
        for (const question of db.questions) {
            if (!libraryIndex.has(question.id)) {
                libraryIndex.set(question.id, PaperdeskLibrary.corpus({
                    ...question, note: PaperdeskCorrections.noteMarkdown(db, question),
                }));
            }
        }
    }
    return PaperdeskLibrary.filter(db.questions, {folder, query, level, type, status, sort, index: libraryIndex, tags: selectedTags, tagMode}, db.attempts);
}
const currentFilter = () => ({folder, query, level, type, status, sort, tags: selectedTags.slice(), tagMode});
function applyFilter(filter) {
    ({folder = 'all', query = '', level = 'all', type = 'all', status = 'all', sort = 'default'} = filter);
    selectedTags = filter.tags || [];
    tagMode = filter.tagMode || 'all';
    listPage = 0;
    page = 'library';
    showLibraryResults();
    render();
}
function folderLabel(){return ({all:'全部题目',fav:'我的收藏',unpracticed:'尚未练习',redo:'值得重做'})[folder]||folder.split('/').at(-1)}

const opts=(a,current)=>a.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(current)?'selected':''}>${esc(l)}</option>`).join('');
let islandQuestionGoal = false;
function islandGoalHTML() {
    if (!islandQuestionGoal || !PaperdeskWheatbay.enabled()) return '';
    const gap = IslandStudy.challengeGap(db, PaperdeskDaily.localDate());
    const action = gap ? btn('添加题目', 'plus', 'newQuestion', 'small') :
        '<button class="btn small on" data-page="wheatbay" data-farm-view="challenge">返回挑战</button>';
    return `<div class="islandGoal">${ic('sprout')}麦穗湾限时卷　${esc(gap || '题目已齐')}${action}
        <button class="ib" aria-label="关闭挑战目标" data-a="dismissIslandGoal">${ic('close')}</button></div>`;
}
function libraryPage() {
    const actions = (native ? btn('导出题库', 'download', 'exportBank') : '')
        + btn(batchMode ? '退出批量' : '批量管理', 'grid', 'toggleBatch')
        + btn('导入题目', 'upload', 'importQuestions')
        + btn('快速录题', null, 'quickQuestion')
        + btn('新建题目', 'plus', 'newQuestion', 'primary');
    return `<div class="pagehead library-toolbar"><h1>题库</h1><div class="actions">${actions}</div></div>${islandGoalHTML()}
        <div class="library">
            <section class="listpane" id="questionListPane" style="width:${listWidth}px">
                <div class="listtop list-summary"><h2>${esc(folderLabel())}<span class="smallmuted" id="listCount"></span></h2></div>
                <div id="libraryTagFilter" class="tag-filter-strip hidden"></div>
                <div class="questions" id="qList"></div>
                <div class="list-pagination" id="listPagination"></div>
                <div class="listfoot"><span id="listFoot"></span>${batchMode ? `<div class="actions">${btn('全选', null, 'batchAll', 'small')}<button class="btn primary small" data-a="batchPaper" disabled>组卷</button>${btn('标签', 'tag', 'batchTags', 'small')}${btn('移动', null, 'batchMove', 'small')}${btn('编辑', null, 'batchEdit', 'small')}${btn('删除', null, 'batchDelete', 'small danger')}</div>` : btn('连续练习', 'play', 'practiceFiltered', 'small')}</div>
            </section>
            <div class="split-handle" id="listResize"></div>
            <section class="detail" id="qDetail"></section>
        </div>`;
}

function syncQuestionDetail() {
    const sameView = readingView && readingView.selected === selected && readingView.tab === tab && $('#qDetail .detailcontent');
    if (!sameView) {
        fillDetail();
        return;
    }
    // 搜索结果仍包含当前题时保留笔记节点、光标、撤销历史及滚动位置。
    rememberReadingPosition();
    readingView.filter = currentFilter();
    readingView.listPage = listPage;
    $('.question-navigation').outerHTML = questionNavigation();
    rememberReadingPosition();
}
function questionSearchMatch(question) {
    const terms = query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) {
        return null;
    }
    const parts = question.subquestions || [];
    const fields = [
        ['题目', '标题', question.title],
        ['题目', '题干', [question.stem, ...(question.options || []), ...parts.map(part => part.stem)].join(' ')],
        ['答案', '答案', [question.solution, ...parts.map(part => part.solution)].join(' ')],
        ['题解', '题解', [question.explain, ...parts.map(part => part.explain)].join(' ')],
        ['笔记', '笔记', PaperdeskCorrections.noteMarkdown(db, question)],
        ['题目', '标签', question.tags.join(' ')],
        ['属性', '属性', [question.id, question.folder, question.type, question.source].join(' ')],
    ];
    for (const [targetTab, label, value] of fields) {
        const text = String(value || '').replace(/data:(?:image\/[^;,]+|application\/pdf);base64,[A-Za-z0-9+/=]+/g, '[附件]')
            .normalize('NFKC').replace(/\s+/g, ' ');
        const lower = text.toLocaleLowerCase();
        const indexes = terms.map(term => lower.indexOf(term)).filter(index => index >= 0);
        if (!indexes.length) {
            continue;
        }
        const index = Math.min(...indexes);
        const start = Math.max(0, index - 22);
        const snippet = text.slice(start, start + 95);
        return {tab: targetTab, label, snippet: (start ? '…' : '') + snippet, terms};
    }
    return null;
}

function searchHitPreview(question) {
    const match = questionSearchMatch(question);
    if (!match) {
        return '';
    }
    const pattern = new RegExp(match.terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'giu');
    let cursor = 0;
    let preview = '';
    for (const hit of match.snippet.matchAll(pattern)) {
        preview += esc(match.snippet.slice(cursor, hit.index)) + '<mark>' + esc(hit[0]) + '</mark>';
        cursor = hit.index + hit[0].length;
    }
    preview += esc(match.snippet.slice(cursor));
    return `<div class="search-hit"><span class="search-hit-label">${match.label}</span><span>${preview}</span></div>`;
}

function questionListRow(question) {
    const checked = checkedQuestions.has(question.id);
    return `<div class="qrow ${question.id === selected ? 'selected' : ''}" data-q="${esc(question.id)}" tabindex="0" draggable="true">
        ${batchMode ? `<input class="batchCheck" type="checkbox" data-batch-id="${esc(question.id)}" ${checked ? 'checked' : ''}>` : ''}
        <div class="qbody">
            <div class="qid">${esc(question.id)} · ${esc(question.type)}</div>
            <div class="qname">${esc(question.title)}</div>
            <div class="qmeta"><span class="level l${question.level}">L${question.level || '—'}</span><span>·</span>${PaperdeskTags.questionTags(question).slice(0, 2).map(esc).join(' / ') || '未分类'}<span>·</span>${esc(question.status)}</div>
            ${searchHitPreview(question)}
        </div>
        <div class="qright">${ib('star', 'fav:' + question.id, '收藏题目', question.fav)}</div>
    </div>`;
}

function fillList() {
    updateFilterControls();
    const all = filtered();
    const pagination = PaperdeskLibrary.pageOf(all, listPage);
    listPage = pagination.page;
    const pager = $('#listPagination');
    pager.innerHTML = `<button class="btn small" data-a="listPage:-1" ${pagination.page === 0 ? 'disabled' : ''}>‹</button><span>${pagination.page + 1} / ${pagination.pages} 页 · ${pagination.total} 道</span><button class="btn small" data-a="listPage:1" ${pagination.page + 1 >= pagination.pages ? 'disabled' : ''}>›</button>`;
    pager.classList.toggle('hidden', pagination.pages === 1);
    $('#listCount').textContent = all.length + ' 道';

    if (!pagination.rows.some(question => question.id === selected)) {
        selected = pagination.rows[0]?.id;
    }
    $('#qList').innerHTML = pagination.rows.length ? pagination.rows.map(questionListRow).join('')
        : `<div class="empty">${ic('search')}<div>没有符合条件的题目</div></div>`;
    for (const checkbox of $$('.batchCheck')) {
        checkbox.onclick = event => event.stopPropagation();
        checkbox.onchange = () => {
            if (checkbox.checked) {
                checkedQuestions.add(checkbox.dataset.batchId);
            } else {
                checkedQuestions.delete(checkbox.dataset.batchId);
            }
            updateBatchSelectionLabel();
        };
    }
    for (const row of $$('.qrow[draggable=true]')) {
        row.ondragstart = event => {
            const ids = batchMode && checkedQuestions.has(row.dataset.q) ? selectedLibraryQuestions().map(question => question.id) : [row.dataset.q];
            event.dataTransfer.setData('application/x-paperdesk-questions', JSON.stringify(ids));
            event.dataTransfer.setData('application/x-paperdesk-question', row.dataset.q);
            event.dataTransfer.effectAllowed = 'copyMove';
        };
    }
    updateBatchSelectionLabel();
    syncQuestionDetail();
    tagView.refresh();
}

function questionOptionsHTML(question) {
    if (!question.options?.length) {
        return '';
    }
    return `<div>${question.options.map((option, index) => `<div class="choice">${String.fromCharCode(65 + index)}. <div class="doc option-content">${mdHTML(option)}</div></div>`).join('')}</div>`;
}

function libraryNotesHTML(question) {
    const records = PaperdeskCorrections.forQuestion(db, question);
    const linked = records.map((record, index) => `<details class="library-correction" ${index === 0 ? 'open' : ''}>
        <summary>${esc(record.title)} · ${esc(record.date)}${record.number ? ` · 第 ${esc(record.number)} 题` : ''}</summary>
        ${correctionEditors.html(record)}</details>`).join('');
    let personal = editorHTML('noteEditor', noteValue(question), '记录解题思路或知识漏洞…');
    if (records.length) {
        personal = `<details class="library-personal-note" ${noteValue(question) ? 'open' : ''}><summary>个人笔记</summary>${personal}</details>`;
    }
    return `<div class="library-notes ${records.length ? 'has-corrections' : ''}">
        ${personal}${linked}</div>`;
}

function questionTabContent(question) {
    if (tab === '题目') {
        return `<div class="doc">${mdHTML(question.stem)}${PaperdeskCodingQuestion.samplesHTML(question,esc)}${(question.subquestions || []).map((part, index) => `<h3>小问 ${index + 1} · ${part.score} 分</h3>${mdHTML(part.stem)}${questionOptionsHTML(part)}`).join('')}</div>
            ${questionOptionsHTML(question)}
            `;
    }
    if (tab === '答案' || tab === '题解') {
        const field = tab === '答案' ? 'solution' : 'explain';
        const markdown = question[field];
        const childContent = (question.subquestions || []).map((part, index) => {
            if (!part[field]) {
                return '';
            }
            return `<h3>小问 ${index + 1} · ${part.score} 分</h3>${mdHTML(part[field])}`;
        }).join('');
        const emptyMessage = tab === '答案' ? '尚未录入参考答案' : '尚未录入题解';
        if (!markdown && !childContent) {
            return `<div class="empty">${emptyMessage}</div>`;
        }
        return `<div class="doc">${mdHTML(markdown || '')}${childContent}</div>`;
    }
    if (tab === '笔记') {
        return libraryNotesHTML(question);
    }
    if (tab === '历史') {
        const records = PaperdeskPapers.questionHistory(db, question);
        const mistakes = mistakeView.questionHistoryHTML(question);
        if (!records.length) {
            return mistakes + (PaperdeskMistakes.forQuestion(db, question).length ? '' : '<div class="empty">暂无作答记录，开始第一次练习吧。</div>');
        }
        return mistakes + records.map(({attempt, indices}) => {
            const seconds = indices.reduce((total, index) => total + (attempt.times[index] || 0), 0);
            const maximum = indices.reduce((total, index) => total + attempt.questions[index].score, 0);
            const grades = indices.map(index => attempt.questionGrades?.[attempt.questions[index].id]);
            const scored = grades.filter(grade => Number.isFinite(grade?.score));
            const score = Math.round(scored.reduce((total, grade) => total + grade.score, 0) * 100) / 100;
            const gradeText = scored.length ? `${score} / ${maximum}${scored.length < indices.length ? ' · 部分批改' : ''}` : '待批改';
            return `<div class="paperrow"><div class="papertext"><strong>${esc(attempt.title)}</strong><p>${esc(attempt.date)} · ${mins(seconds)} · ${gradeText}</p></div>${btn('查看作答', 'history', `viewQuestionHistory:${attempt.id}:${indices[0]}`, 'small')}</div>`;
        }).join('');
    }
    return `<dl class="props">
        <dt>题目 ID</dt><dd>${esc(question.id)}</dd>
        <dt>所属目录</dt><dd>${esc(question.folder)}</dd>
        <dt>题型</dt><dd>${esc(question.type)}</dd>
        <dt>难度</dt><dd>L${question.level}</dd>
        <dt>默认分值</dt><dd>${question.score} 分</dd>
        <dt>建议用时</dt><dd>${question.minutes} 分钟</dd>
        <dt>来源</dt><dd>${esc(question.source || '未设置')}</dd>
        <dt>掌握状态</dt><dd><select id="mastery" class="select">${opts(['未练习', '未掌握', '部分掌握', '已掌握', '值得重做'].map(status => [status, status]), question.status)}</select></dd>
    </dl><div class="divider-h"></div>${btn('题目版本', 'history', 'questionVersions', 'small')}${btn('删除题目', 'trash', 'deleteQuestion', 'danger')}`;
}

function fillDetail() {
    correctionEditors.flushAll(true);
    rememberReadingPosition();
    const root = $('#qDetail');
    if (!root) {
        return;
    }
    const question = qget(selected);
    // 同一道题的笔记在标签、并排布局和工具操作间复用，避免清空撤销记录。
    // 题目替换或笔记从外部更新后重新创建，防止旧编辑器覆盖恢复的版本。
    if (libraryNote && (libraryNote.question !== question || libraryNote.editor.value !== (question ? noteValue(question) : ''))) {
        libraryNote = null;
    }
    editors.delete('noteEditor');
    if (!question) {
        stopReadingRestoration();
        readingView = null;
        root.innerHTML = `<div class="empty" style="margin:auto">${ic('book')}<div>选择或创建一道题目</div></div>`;
        return;
    }
    root.innerHTML = `${questionHeader(question)}${questionBodyWithNotes(questionTabContent(question), question)}
        <div class="detailfooter">
            ${question.source ? `<span class="smallmuted">${ic('paper')} ${esc(question.source)}</span>` : ''}
            <div class="actions">${variantView.entry(question)}${btn('开始练习', 'play', 'practiceOne', 'primary')}</div>
        </div>`;
    if ($('#noteEditor')) {
        if (libraryNote) {
            $('#noteEditor').replaceWith(libraryNote.editor.root);
            editors.set('noteEditor', libraryNote.editor);
            restoreSelection(libraryNote.editor, libraryNote.selection);
        } else {
            initEditor('noteEditor', noteValue(question), value => saveLibraryNote(question.id, value));
            libraryNote = {question, editor: editors.get('noteEditor')};
        }
    }
    correctionEditors.mount(root);
    const mastery = $('#mastery');
    if (mastery) {
        mastery.onchange = event => {
            const mastery = event.target.value;
            if (mutateWorkspace(next => {
                next.questions.find(item => item.id === question.id).status = mastery;
            })) {
                fillList();
            } else {
                event.target.value = qget(question.id).status;
            }
        };
    }
    updateNoteSaveStatus(question.id);
    bindNotesResize();
    mathTypeset(root);
    activateReadingView();
}
const trainingView = PaperdeskTrainingUI.create({
    getState: () => db, getExam: () => exam, render, save, esc, btn, opts, toast, openModal,
    beginExam, answerChanged, closeModal, examNow,
    isAnswered, sectionAllowed, folders: knowledgeFolderPaths, busy: () => transitionBusy,
});

PaperdeskWheatbay.connect({
    getState: () => db,
    busy: () => Boolean(exam || transitionBusy || modalSession || page !== 'wheatbay'),
    toast,
    openQuestion: openQuestionInLibrary,
    startDaily(date) {
        dailyView.prepare();
        if (PaperdeskDaily.get(db, date)) dailyView.openRecord(date);
        else toast('今日暂无可用题目');
    },
    openLibrary(add) {
        islandQuestionGoal = add;
        page = 'library';
        showLibraryResults();
        render();
        if (add) questionModal();
    },
    review(id, index, mode) {
        reviewView.prepare(id, index, mode);
        page = 'history';
        historyId = id;
        render();
    },
    refreshReceipt(id) {
        if (page === 'history' && historyId === id) reviewView.refreshRewards();
    },
    launch(questions, challenge, autoGrade) {
        const training = {
            kind: 'rush', pressure: '紧张', minutes: challenge.minutes,
            autoGrade: autoGrade ? PaperdeskAI.preferences(db) : null,
            islandId: challenge.id, allowPause: false, elapsed: true, remind: true,
            defaultMode: db.settings.training?.rush?.defaultMode || 'electronic',
        };
        let title = '麦穗湾 · 限时挑战';
        if (challenge.archive) {
            title = '麦穗湾 · 往期挑战 · ' + challenge.archive.name;
        } else if (challenge.promotion) {
            title = '麦穗湾 · Lv.' + challenge.promotion + ' 晋级挑战';
        } else if (challenge.destination) {
            title = '麦穗湾 · ' + IslandFarm.names[challenge.destination] + '开岛挑战';
        }
        if (challenge.rule?.mains) {
            questions = questions.map((q, i) => i < questions.length - challenge.rule.mains ? q :
                {...q, title: '【主问题】' + q.title});
        }
        beginExam(questions, title, challenge.minutes, false, false, null, false, '', training);
    },
});

const analyticsView = PaperdeskAnalyticsUI({openModal, mdHTML,
    getState: () => db, esc, opts, btn, render, header, start: trainingView.start, beginExam,
    review: (id, index) => {
        reviewView.prepare(id, index, 'grading');
        page = 'history';
        historyId = id;
        render();
    },
});

function homePage() {
    const actions = btn('导入试卷', 'upload', 'importPaper') + btn('开始练习', 'play', 'goLibrary', 'primary');
    return header('首页', '', actions) + `<div class="contentpage">${exam ? '' : analyticsView.recommendation() + trainingView.home()}${dailyView.cardHTML()}<div class="home-rest">
        ${reviewView.pendingHTML()}
        <div class="sectiontitle">最近试卷</div>${db.papers.slice(0, 3).map(paper => paperRow(paper)).join('')}
        <div class="sectiontitle">快捷操作</div><div class="grid2">
            <div class="panel"><h3>${ic('plus')} 收集一道好题</h3><p>录入 Markdown 题干、公式和个人笔记。</p>${btn('新建题目', 'plus', 'newQuestion')}</div>
            <div class="panel"><h3>${ic('star')} 从收藏开始</h3><p>重新挑战你保存的有价值的问题。</p>${btn('查看收藏', 'star', 'goFav')}</div>
        </div></div></div>`;
}
function paperRow(p){let qs=paperQuestions(p),score=qs.reduce((s,q)=>s+(q.score||0),0);return `<div class="paperrow"><div class="papericon">${ic(p.sealed?'lock':'paper')}</div><div class="papertext"><strong>${esc(p.title)}</strong><p>${p.sealed?'封存试卷 · 题干开考后可见':esc(p.desc||'自定义试卷')} · ${qs.length} 题 · ${score} 分 · ${p.minutes} 分钟</p></div><span class="status"><span class="dot"></span>${p.sealed?'已封存':'可编辑'}</span>${btn('详情','paper','paperDetail:'+p.id,'small')}${btn('开始考试','play','startPaper:'+p.id,'primary small')}</div>`}
function papersPage() {
    return paperView.pageHTML();
}

function historyPage() {
    return reviewView.pageHTML();
}

function settingsPage(){return header('设置','',btn('回收站','trash','trash'))+`<div class="contentpage">${recoveryHTML()}<div class="grid2"><div class="panel"><h3>外观与编辑</h3><label class="pilltoggle"><input type="checkbox" id="darkToggle" ${db.settings.dark?'checked':''}> 深色模式</label>${dailyView.settingsHTML()}${btn('自定义公式缩写','edit','editSnippets','small')}</div>${PaperdeskAI.settings(db, opts, ic)}${codeView.settingsHTML()}${PaperdeskWheatbay.settingsHTML()}<div class="panel"><h3>默认考试规则</h3><label class="pilltoggle"><input type="checkbox" id="strictToggle" ${db.settings.strict?'checked':''}> 严格考试（切屏记录、粘贴限制）</label><label class="field"><span>纸笔答案补交时间（分钟）</span><input type="number" min="1" max="30" id="uploadMinutes" value="${db.settings.uploadMinutes}"></label></div><div class="panel"><h3>本地数据</h3><p>${native?`数据目录：<span class="path">${esc(native.workspace())}</span>`:"浏览器预览使用本地存储。"}</p><div class="actions">${native?btn('完整 ZIP 备份','download','backupZIP','primary'):''}${btn('导出 JSON 备份','download','backup')}${btn('恢复备份','upload','restore')}${native?btn('打开数据目录','folder','reveal'):''}</div></div><div class="panel"><h3>关于 Paperdesk</h3><p>个人笔试与题库 · v4.18.0</p>${btn('重置为示例数据','history','resetDemo','danger small')}</div></div></div>`}
function render() {
    PaperdeskWheatbay.detach(Boolean(exam));
    PaperdeskWheatbay.prepare();
    tutorView.detach();
    analyticsView.clear();
    tagView?.closePicker();
    tagView?.closeMenu();
    mistakeView?.closeMenu();
    correctionEditors?.flushAll(true);
    reviewView?.flushDraft(true);
    rememberReadingPosition();
    rememberExamEditorPositions();
    applyReadingPreferences();
    applyThemePreference();
    editors.clear();
    codeView.dispose();
    const dailyPaused = Boolean(exam?.dailyDate && PaperdeskTiming.isPaused(exam));
    if (exam && !dailyPaused) {
        renderExam();
        return;
    }
    if (dailyPaused) {
        page = 'home';
    }
    if (page === 'home') {
        dailyView.prepare();
    }
    PaperdeskPapers.initialize(db);
    const pages = {library: libraryPage, home: homePage, papers: papersPage, history: historyPage, analysis: analyticsView.page, mistakes: () => mistakeView.pageHTML(), variants: variantView.pageHTML, settings: settingsPage};
    if (page === 'wheatbay') {
        if (PaperdeskWheatbay.enabled()) {
            pages.wheatbay = PaperdeskWheatbay.pageHTML;
        } else {
            page = 'home';
        }
    }
    $('#app').innerHTML = appShell(pages[page]());
    if (!exam) PaperdeskWheatbay.attach();
    if (dailyPaused) {
        for (const root of $$('#navigationSidebar, .home-rest, .pagehead')) {
            root.inert = true;
        }
    }
    bindDirectoryTree();
    tagView.bind();
    if (page === 'library') {
        bindLibraryControls();
    }
    if (page === 'papers') {
        paperView.bindControls();
    }
    if (page === 'analysis') {
        analyticsView.bind();
    }
    if (page === 'history') {
        reviewView.bind();
        const pane = $('.review-answer-pane[data-tutor-index]');
        if (pane) tutorView.mount(db.attempts.find(a => a.id === historyId), Number(pane.dataset.tutorIndex), true);
    }
    if (page === 'mistakes') {
        mistakeView.bind();
    }
    if (page === 'settings') {
        $('#wheatbayToggle').onchange = event => {
            PaperdeskWheatbay.toggle(event.target.checked);
            render();
        };
        dailyView.bindSettings();
        codeView.bindSettings();
        PaperdeskAI.bindSettings(mutateSettings, render);
        $('#darkToggle').onchange = event => setTheme(event.target.checked);
        $('#strictToggle').onchange = event => {
            db.settings.strict = event.target.checked;
            savePreferences();
        };
        $('#uploadMinutes').onchange = event => {
            db.settings.uploadMinutes = Math.min(30, Math.max(1, Number(event.target.value) || 5));
            savePreferences();
        };
    }
    mathTypeset($('#app'));
}

let examEditorSession = null;

function rememberExamEditorPositions() {
    if (!exam) {
        examEditorSession = null;
        return;
    }
    for (const entry of examEditorSession?.editors.values() || []) {
        if (!entry.editor.root.isConnected) {
            continue;
        }
        const mode = entry.editor.mode;
        entry.scroll[mode] = entry.editor[mode].scrollTop;
        if (mode === 'rich') {
            entry.selection = captureSelection(entry.editor);
        }
    }
}

function initExamEditor(id, value, onChange) {
    if (examEditorSession?.attemptId !== exam.id || examEditorSession.index !== exam.index) {
        examEditorSession = {attemptId: exam.id, index: exam.index, editors: new Map()};
    }
    const entry = examEditorSession.editors.get(id);
    if (entry && entry.editor.value === value) {
        // 正式答案与草稿分别复用，只保留当前题，避免撤销记录串到其他作答项。
        $('#' + id).replaceWith(entry.editor.root);
        editors.set(id, entry.editor);
        restoreSelection(entry.editor, entry.selection);
        const mode = entry.editor.mode;
        entry.editor[mode].scrollTop = entry.scroll[mode];
        return;
    }
    initEditor(id, value, onChange);
    examEditorSession.editors.set(id, {editor: editors.get(id), scroll: {rich: 0, source: 0}});
}

function quickQuestionModal() {
    const formDraft = readFormDraft('quick-question');
    let stem = '';
    openModal('快速录题', `<label class="field"><span>题目标题（可选）</span><input id="quickTitle" placeholder="留空自动取题干首行"></label>
        <div class="field"><span>所属目录</span>${folderPickerHTML('quickFolder', preferredQuestionFolder())}</div>
        ${editorHTML('quickEditor', '', '粘贴或输入题干…')}`, () => {
        if (!stem.trim()) {
            toast('请输入题干');
            return false;
        }
        const destination = $('#quickFolder').value;
        const item = normalizeQuestion({title: $('#quickTitle').value.trim(), stem, folder: destination});
        item.createdAt = item.updatedAt = new Date().toISOString();
        if (!mutateWorkspace(next => {
            next.questions.push(item);
            if (!next.folders.includes(destination)) {
                next.folders.push(destination);
            }
            next.settings.lastQuestionFolder = destination;
        })) {
            return false;
        }
        applyFilter({folder: destination});
        selected = item.id;
        listPage = Math.max(0, Math.floor(filtered().findIndex(question => question.id === item.id) / 100));
        tab = '题目';
        fillList();
        return true;
    }, '保存题目', true);
    bindFolderPicker('quickFolder');
    initEditor('quickEditor', '', value => stem = value);
    attachFormDraft('quick-question', formDraft);
}
function questionModal(q=null){
    const draftKey = q ? 'question:' + q.id : 'new-question';
    const formDraft = readFormDraft(draftKey);
    let original=q;let temp=structuredClone(q||{id:uid('Q'),title:'',folder:preferredQuestionFolder(),type:'解答题',level:3,tags:[],score:10,minutes:15,fav:false,status:'未练习',source:'',stem:'',solution:'',explain:'',note:'',options:[]});
    if (formDraft?.state) {
        temp.subquestions = formDraft.state.subquestions;
        temp.coding = formDraft.state.coding;
    }
    let body=`<div class="grid2"><label class="field"><span>题目标题</span><input id="newTitle" placeholder="为题目命名" value="${esc(temp.title)}"></label><div class="field"><span>所属目录</span>${folderPickerHTML('newFolder',temp.folder)}</div></div><div class="grid3"><label class="field"><span>题型</span><select id="newType">${opts(['解答题','单选题','多选题','填空题','综合题','代码题'].map(x=>[x,x]),temp.type)}</select></label><label class="field"><span>难度</span><select id="newLevel">${opts(Array.from({length:5},(_,i)=>[i+1,'L'+(i+1)]),temp.level)}</select></label><label class="field"><span>分值 / 建议分钟</span><div style="display:flex;gap:6px"><input id="newScore" type="number" min="0" value="${temp.score}"><input id="newMinutes" type="number" min="1" value="${temp.minutes}"></div></label></div><div class="grid2"><label class="field"><span>标签（逗号分隔）</span><input id="newTags" value="${esc(temp.tags.join('，'))}"></label><label class="field"><span>来源</span><input id="newSource" value="${esc(temp.source)}" placeholder="可选"></label></div><label class="field"><span>题干</span></label>${editorHTML('questionEditor',temp.stem,'输入题目，支持公式、表格和图片…')}${PaperdeskCodingQuestion.html(temp.coding, esc)}<div id="compositeFields" style="margin-top:14px;${temp.type==='综合题'?'':'display:none'}"><div style="display:flex;justify-content:space-between;align-items:center"><strong>独立小问（可选）</strong><button type="button" class="btn small" id="addPart">＋ 添加小问</button></div><p class="smallmuted">共享上方题干；未添加小问时整题作答。每个小问具有独立分值、答案和计时。</p><div id="partsList"></div></div><div id="optionFields" style="margin-top:14px;${['单选题','多选题'].includes(temp.type)?'':'display:none'}"><label class="field"><span>选项（每行一个）</span><textarea id="newOptions">${esc((temp.options||[]).join('\n'))}</textarea></label></div><details style="margin-top:15px"><summary style="cursor:pointer;color:var(--sub)">参考答案（可选）</summary><div style="margin-top:9px">${editorHTML('solutionEditor',temp.solution,'录入参考答案…')}</div></details><details style="margin-top:15px"><summary style="cursor:pointer;color:var(--sub)">详细题解（可选）</summary><div style="margin-top:9px">${editorHTML('explainEditor',temp.explain,'录入详细解题过程…')}</div></details>`;openModal(q?'编辑题目':'新建题目',(!q && islandQuestionGoal ? '<p class="smallmuted">' + esc(IslandStudy.challengeGap(db, PaperdeskDaily.localDate())) + '</p>' : '') + body,()=>{temp.title=$('#newTitle').value.trim();temp.folder=$('#newFolder').value;temp.type=$('#newType').value;if(temp.type==='代码题')temp.coding=PaperdeskCoding.normalize(temp.coding);else delete temp.coding;temp.level=+$('#newLevel').value;temp.score=Math.max(0,+$('#newScore').value||0);temp.minutes=Math.max(1,+$('#newMinutes').value||15);temp.tags=$('#newTags').value.split(/[,，]/).map(s=>s.trim()).filter(Boolean);temp.source=$('#newSource').value.trim();if(temp.type==='综合题'){const items=temp.subquestions||[];if(items.some(x=>!String(x.stem||'').trim()||!Number.isFinite(+x.score)||+x.score<0||(['单选题','多选题'].includes(x.type)&&x.options?.length<2))){toast('请补全小问题干、分值及选择题选项');return false}temp.subquestions=items.map((x,i)=>normalizeQuestion({...x,id:x.id||'part'+(i+1),title:x.title||'小问 '+(i+1),subquestions:[]}));if(items.length)temp.score=temp.subquestions.reduce((n,q)=>n+q.score,0)}else temp.subquestions=[];temp.options=$('#newOptions').value.split('\n').map(s=>s.trim()).filter(Boolean);if(!temp.stem.trim()){toast('请输入题干');return false}if(!temp.title)temp.title=temp.stem.replace(/^#+\s*/,'').split('\n')[0].slice(0,35);if(['单选题','多选题'].includes(temp.type)&&temp.options.length<2){toast('选择题至少需要两个选项');return false}const nextState = structuredClone(db);
    if (original) {
        nextState.questionVersions ??= {};
        PaperdeskLibrary.snapshot(nextState.questionVersions, original);
        temp.updatedAt = new Date().toISOString();
        const index = nextState.questions.findIndex(question => question.id === original.id);
        nextState.questions[index] = structuredClone(temp);
        nextState.questions[index].tags = original.tags.slice();
        PaperdeskTags.set(nextState, {kind: 'library', id: original.id}, PaperdeskTags.questionTags(temp));
    } else {
        temp.createdAt = temp.updatedAt = new Date().toISOString();
        nextState.questions.push(structuredClone(temp));
    }
    if (!nextState.folders.includes(temp.folder)) {
        nextState.folders.push(temp.folder);
    }
    nextState.settings.lastQuestionFolder = temp.folder;
    if (!commitWorkspaceState(nextState)) {
        return false;
    }
    selectedTags = [];
    tagMode = 'all';
    page='library';folder='all';level=type=status='all';query='';listPage=Math.max(0,Math.floor(db.questions.findIndex(q=>q.id===temp.id)/100));selected=temp.id;tab='题目';render();toast('题目已保存');return true},'保存题目',true);bindFolderPicker('newFolder');initEditor('questionEditor',temp.stem,v=>temp.stem=v);initEditor('solutionEditor',temp.solution,v=>temp.solution=v);initEditor('explainEditor',temp.explain,v=>temp.explain=v);temp.subquestions??=[];
 function drawParts(){const list=$('#partsList');if(!list)return;list.innerHTML=temp.subquestions.map((part,i)=>`<div class="chosen-paper-row"><div class="chosen-title"><strong>小问 ${i+1}</strong><span class="smallmuted">${esc(part.id||'')}</span><button type="button" class="btn small" data-remove-part="${i}">删除</button></div><div class="grid3"><label class="field"><span>标题</span><input data-part="${i}" data-key="title" value="${esc(part.title||'')}"></label><label class="field"><span>题型</span><select data-part="${i}" data-key="type">${opts(['解答题','单选题','多选题','填空题'].map(x=>[x,x]),part.type||'解答题')}</select></label><label class="field"><span>分值</span><input type="number" min="0" data-part="${i}" data-key="score" value="${part.score??5}"></label></div><label class="field"><span>小问题干（Markdown）</span><textarea data-part="${i}" data-key="stem" rows="3">${esc(part.stem||'')}</textarea></label>${['单选题','多选题'].includes(part.type)?`<label class="field"><span>选项（每行一个）</span><textarea data-part="${i}" data-key="options">${esc((part.options||[]).join('\n'))}</textarea></label>`:''}<details><summary class="smallmuted">参考答案和题解（可选）</summary><label class="field"><span>参考答案</span><textarea data-part="${i}" data-key="solution">${esc(part.solution||'')}</textarea></label><label class="field"><span>题解</span><textarea data-part="${i}" data-key="explain">${esc(part.explain||'')}</textarea></label></details></div>`).join('')||'<p class="smallmuted">尚未添加小问。</p>';$$('[data-part]').forEach(el=>el.oninput=()=>{const item=temp.subquestions[+el.dataset.part],key=el.dataset.key;item[key]=key==='score'?el.value===''?NaN:Number(el.value):key==='options'?el.value.split('\n').map(x=>x.trim()).filter(Boolean):el.value;if(key==='type')drawParts();updatePartScore()});$$('[data-remove-part]').forEach(el=>el.onclick=()=>{temp.subquestions.splice(+el.dataset.removePart,1);drawParts()});updatePartScore()}
 function updatePartScore(){const locked=$('#newType').value==='综合题'&&temp.subquestions.length>0;$('#newScore').disabled=locked;if(locked)$('#newScore').value=temp.subquestions.reduce((n,x)=>n+(Number(x.score)||0),0)}
 PaperdeskCodingQuestion.bind(temp, esc);$('#codingFields').hidden=temp.type!=='代码题';
 $('#addPart').onclick=()=>{temp.subquestions.push({id:uid('part'),title:'',type:'解答题',score:5,stem:'',solution:'',explain:'',options:[]});drawParts()};$('#newType').onchange=e=>{$('#codingFields').hidden=e.target.value!=='代码题';$('#optionFields').style.display=['单选题','多选题'].includes(e.target.value)?'':'none';$('#compositeFields').style.display=e.target.value==='综合题'?'':'none';updatePartScore()};drawParts();
    attachFormDraft(draftKey, formDraft, () => ({subquestions: temp.subquestions, coding: temp.coding}));
}
function newPaperModal(paper = null, initialQuestions = null) {
    const quick = initialQuestions !== null;
    const sourceIds = initialQuestions?.map(question => question.id) || [];
    let draftKey = 'new-paper';
    if (paper) {
        draftKey = 'paper:' + paper.id;
    } else if (quick) {
        draftKey = 'quick-paper';
    }
    const savedDraft = readFormDraft(draftKey);
    const sameSelection = !quick || JSON.stringify(savedDraft?.state?.sourceIds) === JSON.stringify(sourceIds);
    const formDraft = sameSelection ? savedDraft : null;
    let chosen = structuredClone(formDraft?.state?.chosen || initialQuestions || (paper ? paperQuestions(paper) : []));
    const sectionMinutes = new Map(formDraft?.state?.sectionMinutes || (paper?.sectionTiming || []).map(section => [section.name, section.minutes]));
    if (!chosen.length && !db.questions.length) {
        toast('请先添加题目');
        return;
    }
    const pool = db.questions;
    const body = `<label class="field"><span>试卷名称</span><input id="paperTitle" value="${esc(paper?.title || '')}" placeholder="例如：概率论专题练习"></label>
        <div class="grid2"><label class="field"><span>考试时长（分钟）</span><input type="number" id="paperMinutes" min="1" max="1440" value="${paper?.minutes || 120}"></label>
            <label class="field"><span>考试纪律</span><select id="paperStrict">${opts([['1', '严格考试'], ['0', '普通考试']], (paper?.strict ?? db.settings.strict) ? '1' : '0')}</select></label></div>
        <div class="grid2"><label class="field"><span>所属专题</span>${paperView.topicPicker('paperTopic', paper?.topicId ?? paperView.preferredTopic())}</label>
            <label class="field"><span>题目顺序</span><select id="paperOrder">${opts([['fixed', '按选题顺序'], ['random', '每次开考随机']], paper?.questionOrder || 'fixed')}</select></label></div>
        <label class="pilltoggle"><input type="checkbox" id="paperSeal" ${paper?.sealed ? 'checked' : ''}> 封存试卷</label>
        <label class="pilltoggle"><input type="checkbox" id="sectionToggle" ${paper?.sectionTiming?.length ? 'checked' : ''}> 独立分区计时</label><div id="sectionSettings"></div>
        <div class="divider-h"></div><div class="grid2"><div><strong>从题库选题</strong>
            <input id="paperSearch" placeholder="搜索题目或标签" style="width:100%;margin:8px 0">
            <div style="display:flex;gap:5px;align-items:center;margin-bottom:6px"><input type="number" min="1" max="100" id="randomCount" value="5" style="width:60px"><button class="btn small" id="randomSelect">随机抽题</button></div>
            <div id="paperPool" style="max-height:280px;overflow:auto"></div></div>
            <div><strong>试卷顺序 <span id="paperSelection" class="smallmuted"></span></strong><div id="chosenQuestions" style="max-height:350px;overflow:auto"></div></div></div>`;

    openModal(paper ? '编辑试卷' : '创建试卷', body, () => {
        const title = $('#paperTitle').value.trim();
        const minutes = Number($('#paperMinutes').value);
        if (!title || !chosen.length || !Number.isFinite(minutes) || minutes < 1 || minutes > 1440) {
            toast('请填写试卷名称、有效时长并选择题目');
            return false;
        }
        if (chosen.some(question => !Number.isFinite(question.score) || question.score < 0)) {
            toast('存在无效分值');
            return false;
        }
        const sectionTiming = $('#sectionToggle').checked ? PaperdeskSections.groups(chosen).map(section => ({name: section.name, minutes: Number(sectionMinutes.get(section.name))})) : [];
        PaperdeskSections.plan(chosen, sectionTiming, minutes);
        const data = {
            ...paper,
            id: paper?.id || uid('P'),
            sourcePaperId: paper?.sourcePaperId || '',
            title,
            desc: paper?.desc || '自定义试卷',
            topicId: $('#paperTopic').value || null,
            questionOrder: PaperdeskPaperOrder.validate($('#paperOrder').value),
            sectionTiming,
            ids: chosen.map(question => question.id),
            questions: chosen,
            minutes,
            sealed: $('#paperSeal').checked,
            strict: $('#paperStrict').value === '1',
            created: paper?.created || today(),
        };
        const nextState = structuredClone(db);
        if (paper) {
            nextState.papers[nextState.papers.findIndex(item => item.id === paper.id)] = data;
        } else {
            nextState.papers.unshift(data);
        }
        if (!commitWorkspaceState(nextState)) {
            return false;
        }
        if (quick) {
            checkedQuestions.clear();
            batchMode = false;
        }
        page = 'papers';
        render();
        toast('试卷已保存');
        return true;
    }, '保存试卷', true);

    const eligible = () => {
        const term = $('#paperSearch').value.toLowerCase();
        return pool.filter(question => !chosen.some(item => item.id === question.id) && (question.title + ' ' + question.folder + ' ' + question.tags.join(' ')).toLowerCase().includes(term));
    };
    let dragged = -1;

    function drawPool() {
        const available = eligible();
        $('#paperPool').innerHTML = available.map(question => `<div class="checkrow"><div style="flex:1"><strong>${esc(question.title)}</strong><div class="smallmuted">${esc(question.folder)} · L${question.level} · ${question.score} 分</div></div><button class="btn small" data-add-question="${esc(question.id)}">添加</button></div>`).join('') || '<p class="smallmuted">没有可选题目</p>';
        for (const button of $$('[data-add-question]')) {
            button.onclick = () => {
                const question = qget(button.dataset.addQuestion);
                if (question && !chosen.some(item => item.id === question.id)) {
                    chosen.push(structuredClone(question));
                    draw();
                }
            };
        }
    }

    function drawSections() {
        const element = $('#sectionSettings');
        if (!$('#sectionToggle').checked) {
            element.innerHTML = '';
            return;
        }
        const blocks = PaperdeskSections.groups(chosen);
        element.innerHTML = `<div class="panel" style="padding:10px;margin:8px 0">${blocks.map((section, index) => `<label class="field"><span>${esc(section.name || '未命名分区')} · ${section.end - section.start} 题</span><input type="number" min="1" max="1440" data-section-time="${index}" value="${esc(sectionMinutes.get(section.name) ?? '')}" placeholder="分钟"></label>`).join('')}</div>`;
        for (const input of $$('[data-section-time]')) {
            input.oninput = () => sectionMinutes.set(blocks[Number(input.dataset.sectionTime)].name, Number(input.value));
        }
    }

    function updateTotal() {
        $('#paperSelection').textContent = `${chosen.length} 题 · ${chosen.reduce((total, question) => total + Number(question.score), 0)} 分`;
    }

    function draw() {
        drawPool();
        drawSections();
        updateTotal();
        $('#chosenQuestions').innerHTML = chosen.map((question, index) => `<div class="chosen-paper-row" draggable="true" data-position="${index}"><div class="chosen-title"><strong>${index + 1}. ${esc(question.title)}</strong>
            <button class="btn small" data-move="${index}:-1" ${index === 0 ? 'disabled' : ''}>↑</button><button class="btn small" data-move="${index}:1" ${index === chosen.length - 1 ? 'disabled' : ''}>↓</button><button class="btn small" data-remove="${index}">×</button></div>
            <div class="grid2"><label class="field"><span>分值</span><input type="number" min="0" data-score="${index}" value="${question.score}" ${question.subquestions?.length ? 'disabled' : ''}></label>
                <label class="field"><span>分区名称（可选）</span><input data-section="${index}" value="${esc(question.section || '')}"></label></div></div>`).join('') || '<p class="smallmuted">请添加题目</p>';
        for (const input of $$('[data-score]')) {
            input.oninput = () => {
                chosen[Number(input.dataset.score)].score = input.value === '' ? NaN : Number(input.value);
                updateTotal();
            };
        }
        for (const input of $$('[data-section]')) {
            input.oninput = () => {
                chosen[Number(input.dataset.section)].section = input.value;
                drawSections();
            };
        }
        for (const button of $$('[data-remove]')) {
            button.onclick = () => {
                chosen.splice(Number(button.dataset.remove), 1);
                draw();
            };
        }
        for (const button of $$('[data-move]')) {
            button.onclick = () => {
                const [index, step] = button.dataset.move.split(':').map(Number);
                const target = index + step;
                if (target >= 0 && target < chosen.length) {
                    [chosen[index], chosen[target]] = [chosen[target], chosen[index]];
                    draw();
                }
            };
        }
        for (const row of $$('[data-position]')) {
            row.ondragstart = event => {
                dragged = Number(row.dataset.position);
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(dragged));
            };
            row.ondragover = event => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
            };
            row.ondrop = event => {
                event.preventDefault();
                const target = Number(row.dataset.position);
                if (dragged >= 0 && dragged < chosen.length && dragged !== target) {
                    const [question] = chosen.splice(dragged, 1);
                    chosen.splice(target, 0, question);
                    draw();
                    queueFormDraft(modalSession);
                }
                dragged = -1;
            };
        }
    }

    $('#sectionToggle').onchange = drawSections;
    $('#paperSearch').oninput = drawPool;
    $('#randomSelect').onclick = () => {
        const available = eligible();
        const count = Math.min(available.length, Math.max(1, Math.floor(Number($('#randomCount').value) || 5)));
        for (let index = available.length - 1; index > 0; index--) {
            const target = Math.floor(Math.random() * (index + 1));
            [available[index], available[target]] = [available[target], available[index]];
        }
        chosen.push(...structuredClone(available.slice(0, count)));
        draw();
    };
    draw();
    attachFormDraft(draftKey, formDraft, () => ({chosen, sectionMinutes: [...sectionMinutes], ...(quick ? {sourceIds} : {})}));
    drawPool();
}
function changePaperSeal(id, showDetails = true) {
    if (mutateWorkspace(next => {
        const paper = next.papers.find(item => item.id === id);
        paper.sealed = !paper.sealed;
    })) {
        closeModal();
        render();
        if (showDetails) {
            paperDetail(pget(id));
        }
    }
}

function deletePaperModal(id) {
    const paper = pget(id);
    closeModal();
    openModal('删除试卷', `<p>删除「${esc(paper.title)}」？题库和历史作答保留。</p>`, () => {
        if (!mutateWorkspace(next => {
            next.papers = next.papers.filter(item => item.id !== id);
        })) {
            return false;
        }
        render();
        return true;
    }, '确认删除');
}

function paperDetail(paper) {
    if (!paper) {
        return;
    }
    const questions = paperQuestions(paper);
    openModal(paper.title, `<dl class="props">
        <dt>题量 / 时长</dt><dd>${questions.length} 题 · ${paper.minutes} 分钟</dd>
        <dt>总分</dt><dd>${questions.reduce((total, question) => total + question.score, 0)} 分</dd>
        <dt>封存</dt><dd>${paper.sealed ? '已封存' : '未封存'}</dd>
        <dt>计时</dt><dd>${paper.sectionTiming?.length ? '独立分区计时' : '全卷统一计时'}</dd>
        <dt>题序</dt><dd>${paper.questionOrder === 'random' ? '每次开考随机' : '按选题顺序'}</dd>
    </dl>${paperView.detailExtras(paper.id)}
    ${!paper.sealed ? `<div class="divider-h"></div>${questions.map((question, index) => `<div class="checkrow">${index + 1}. ${esc(question.title)}<span style="margin-left:auto">${question.score} 分</span></div>`).join('')}` : ''}
    <div class="actions" style="margin-top:16px">${btn(paper.sealed ? '解除封存' : '封存试卷', paper.sealed ? 'unlock' : 'lock', 'toggleSeal:' + paper.id)}${!paper.sealed ? btn('编辑试卷', 'edit', 'editPaper:' + paper.id) : ''}${native && !paper.sealed ? btn('导出试卷', 'download', 'exportPaper:' + paper.id) : ''}${btn('删除试卷', 'trash', 'deletePaper:' + paper.id, 'danger')}</div>`, () => {
        closeModal();
        startPaper(paper);
        return true;
    }, '开始考试');
    paperView.bindDetail(paper.id);
}
function startPaper(paper) {
    const questions = paperQuestions(paper);
    PaperdeskSections.plan(questions, paper.sectionTiming, paper.minutes);
    if (!questions.length) {
        toast('试卷没有可用题目');
        return;
    }
    trainingView.paperDialog(paper, questions);
}

function beginExam(questions, title, minutes, practice, strict, paperId, full = false, dailyDate = '', training = null) {
    const previous = db;
    if (dailyDate) {
        db = {...db, dailyQuestions: structuredClone(db.dailyQuestions)};
    }
    if (training?.kind === 'mock') {
        db = {...db, settings: {...db.settings, paperAutoGrade: Boolean(training.autoGrade)}};
    }
    draftView = false;
    focusExam = false;
    listPage = 0;
    const paper = pget(paperId);
    // 桌面版由主进程生成实际题序；浏览器预览使用同一规则生成一次。
    const prepared = paper && !native && !practice
        ? PaperdeskPaperOrder.prepare(paper, db.questions)
        : expandQuestions(questions);
    const now = Date.now();
    exam = {
        id: uid('A'), title, paperId, sourcePaperId: paper?.sourcePaperId || paperId || '',
        questions: structuredClone(prepared), practice, strict, training, start: now,
        deadline: practice ? null : now + minutes * 60000,
        minutes, index: 0,
        drafts: prepared.map(() => ''), answers: prepared.map(() => ''),
        modes: prepared.map(() => training?.defaultMode || 'electronic'), marks: prepared.map(() => false),
        times: prepared.map(() => 0), attachments: prepared.map(() => []),
        events: [], date: dailyDate || today(), stage: 'exam', elapsed: 0, fullRequested: full,
        questionOrder: paper?.questionOrder || 'fixed', sectionTiming: paper?.sectionTiming || [],
    };
    if (dailyDate) {
        exam.dailyDate = dailyDate;
        PaperdeskDaily.get(db, dailyDate).attemptId = exam.id;
    }
    PaperdeskSections.initialize(exam, now);
    PaperdeskCoding.initialize(exam);
    lastTick = now;
    db.active = exam;
    if (!save({start: true})) {
        db = previous;
        db.active = null;
        exam = null;
        render();
        return;
    }
    render();
    if (full) {
        examFull = true;
        if (native?.setFullscreen) {
            native.setFullscreen(true).catch(error => toast(error.message));
        } else if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.()
                .then(() => { examFull = true; })
                .catch(() => toast('浏览器未允许全屏，可手动进入全屏'));
        }
    }
}
function codeAnswerChanged(index, change, answerChanged) {
    if (!exam || exam.stage !== 'exam' || transitionBusy || PaperdeskTiming.isPaused(exam)) {
        return;
    }
    const wasAnswered = isAnswered(index);
    change(exam.codeAnswers[index]);
    if (answerChanged) {
        exam.answers[index] = PaperdeskCoding.markdown(exam.codeAnswers[index]);
    }
    const accepted = save();
    if (wasAnswered !== isAnswered(index)) {
        updateNav();
    }
    saveStatus(accepted ? transport?.status || 'saved' : 'error');
}

function isAnswered(i){return !!(exam.answers[i]?.trim()||exam.modes[i]==='paper'||exam.modes[i]==='mixed')}
function updateNav(){if(!exam||exam.stage!=='exam')return;$$('.ansnum').forEach((b,i)=>{b.className='ansnum'+(isAnswered(i)?' answered':'')+(i===exam.index?' current':'')+(exam.marks[i]?' mark':'')+(exam.modes[i]!=='electronic'?' paper':'')});if($('#answeredCount'))$('#answeredCount').textContent=`已作答 ${exam.answers.filter((_,i)=>isAnswered(i)).length} / ${exam.questions.length} 题`}
function answerChanged(v){if(!exam||transitionBusy||PaperdeskTiming.isPaused(exam))return;if(exam.stage!=='exam'||(!native&&!exam.practice&&Date.now()>=exam.deadline)){finishExam(true);return}exam.answers[exam.index]=v;let ok=save();updateNav();saveStatus(ok?(transport?.status||'saved'):'error')}
function calculationButtons(index, count) {
    const skip = index === count - 1 ? btn('跳过', null, 'calculationSkip') : '';
    return skip + btn('下一题', 'arrowright', 'calculationNext', 'primary');
}

function answerCardHTML() {
    return `<aside class="examnav"><h3>答题卡</h3><div class="answergrid">${exam.questions.map((q,j)=>`${q.section&&(j===0||q.section!==exam.questions[j-1].section)?`<div class="exam-section-label">${esc(q.section)}</div>`:''}<button class="ansnum" data-a="jump:${j}" ${sectionAllowed(j)?'':'disabled'}>${esc(q.number||String(j+1))}</button>`).join('')}</div><div class="smallmuted" style="margin-top:12px" id="answeredCount"></div><div class="legend"><span><i></i> 未作答</span><span><i class="done"></i> 已作答</span><span><i class="paper"></i> 纸笔 / 混合</span><span><i class="mark"></i> 待检查</span></div><div class="divider-h"></div>${exam.training ? btn('标记并跳过', 'flag', 'trainingSkip', 'small') + btn('下一道未答', null, 'trainingNext', 'small') : ''}${btn('全卷总览','paper','examOverview','small')}${exam.practice?`<div style="margin-top:8px">${btn('参考答案','book','practiceSolution','small')}</div>`:''}<div class="bottom-tip">${exam.practice?'可随时结束练习':'考试期间请独立完成，不查阅资料。'}</div></aside>`;
}

function renderExam(){
    const calculation = exam.training?.kind === 'calc';
if(exam.stage==='upload'){renderUpload();return}if(PaperdeskTiming.isPaused(exam)){renderPausedExam();return}const currentSection=PaperdeskSections.active(exam);let q=exam.questions[exam.index],i=exam.index,mode=exam.modes[i],ans=exam.answers[i],count=exam.questions.length;let answerBody;if(draftView)answerBody=editorHTML('draftEditor',exam.drafts?.[i]||'','草稿：不计入正式答案…');else if(mode==='paper')answerBody=`<div class="panel" style="margin-top:5px"><h3>${ic('paper')} 已标记纸笔作答</h3><p>请在纸上完成推导，写清题号 ${i+1}。正式交卷后，将手写答案图片或 PDF 上传至对应题目。</p></div>`;else if(q.type==='代码题')answerBody=codeView.html(q,i);else if(['单选题','多选题'].includes(q.type)&&q.options?.length){let picks=ans.split(',').filter(Boolean);answerBody=`<div>${q.options.map((o,k)=>`<label class="choice"><input class="choiceInput" type="${q.type==='单选题'?'radio':'checkbox'}" name="choice" value="${String.fromCharCode(65+k)}" ${picks.includes(String.fromCharCode(65+k))?'checked':''}>${String.fromCharCode(65+k)}. <div class="doc option-content">${mdHTML(o)}</div></label>`).join('')}</div>`}else if (calculation) {
    answerBody = `<label class="field"><span>填写答案（支持小数、分数和四则运算）</span>
        <textarea id="fillAnswer" rows="3" maxlength="128" placeholder="输入答案，按 Enter 进入下一题">${esc(ans)}</textarea></label>`;
} else if(q.type==='填空题')answerBody=`<label class="field"><span>填写答案（支持简短文本或 LaTeX）</span><textarea id="fillAnswer" placeholder="请输入答案…">${esc(ans)}</textarea></label>`;else answerBody=editorHTML('answerEditor',ans,'从这里开始作答，可使用 Markdown、LaTeX 公式或文字推导…');
$('#app').innerHTML=`<div class="exam-shell"><div class="titlebar"><div class="traffic"><i></i><i></i><i></i></div><div class="windowtitle">Paperdesk — ${exam.practice?'自由练习':'考试模式'}</div><div class="local"><span class="dot"></span><span id="savedText">${transport?.status==='pending'?'正在保存…':transport?.status==='error'?'保存失败':'已保存'}</span><button class="btn small ${transport?.status==='error'||recovery?'':'hidden'}" id="saveRecovery" data-a="retrySave">重试保存</button><button class="btn small ${recovery?'':'hidden'}" id="exportRecoveryExam" data-a="exportRecovery">导出恢复稿</button>${themeToggleButton()}</div></div><div class="examtop"><div class="examtitle"><strong>${esc(exam.title)}</strong><div class="subline">${exam.practice?'自由练习 · 正向计时':(exam.strict?'严格考试':'普通考试')+' · 倒计时'} · ${count} 个作答项 · ${exam.questions.reduce((s,q)=>s+q.score,0)} 分</div></div><span class="smallmuted">${currentSection?esc(currentSection.name)+' · 本区剩余':exam.practice?'已用时间':'剩余时间'}</span><span id="examTimer" class="timer">${fmtTime(exam.practice?PaperdeskTiming.elapsed(exam,examNow()):PaperdeskTiming.remaining(exam,examNow()))}</span>${currentSection?btn(exam.sectionIndex===exam.sections.length-1?'结束本区':'提前结束本区',null,'endSection','small'):''}${calculation ? '' : ib('monitor','focusExam','专注模式',focusExam)}${ib('expand','fullScreen',examFull?'退出全屏':'进入全屏',examFull)}${exam.training?.allowPause === false ? '' : btn('暂停','pause','pauseExam','small')}${btn(exam.practice?'结束练习':'交卷','check','submitExam','primary')}</div><div class="examgrid ${focusExam?'focused-exam':''}">${calculation ? '' : answerCardHTML()}<section class="examquestion" style="flex-basis:${examWidth}%"><div class="bread">第 ${esc(q.number||String(i+1))} 题 / ${count} 个作答项 <span style="margin-left:auto">${esc(q.type)}</span></div><h2>${esc(q.title)}</h2><div class="detailmeta"><span class="tag">${q.score} 分</span><span class="level l${q.level}">L${q.level}</span>${exam.training?.suggest === false ? '' : `<span>建议 ${q.minutes} 分钟</span>`}<span id="overTime" role="status"></span></div><div class="divider-h"></div><div class="doc">${mdHTML(q.stem)}</div>${PaperdeskCodingQuestion.samplesHTML(q,esc)}${q.options?.length?`<div class="doc">${q.options.map((o,k)=>`<div class="daily-option"><span>${String.fromCharCode(65+k)}.</span><div>${mdHTML(o)}</div></div>`).join('')}</div>`:''}</section><div class="split-handle exam-resize" id="examResize" title="拖动调整题干宽度"></div><section class="examanswer"><div class="answerhead"><div class="answer-mode"><button class="${!draftView?'active':''}" data-a="draftView:answer">正式答案</button><button class="${draftView?'active':''}" data-a="draftView:draft">草稿</button></div><div class="answer-mode">${calculation ? '<button class="active" disabled>电子作答</button>' : [['electronic','电子'],['paper','纸笔'],['mixed','混合']].map(([m,l])=>`<button class="${mode===m?'active':''}" data-a="answerMode:${m}">${l}作答</button>`).join('')}</div></div>${answerBody}${mode==='mixed'?'<div class="notice" style="margin-top:10px;margin-bottom:0">已标记混合作答；交卷后可补交纸质推导。</div>':''}<div class="bottom-tip">${exam.training?.elapsed === false ? '' : `当前题耗时 <span id="questionTime">${mins(exam.times[i])}</span> · `}自动保存</div></section></div><div class="examfooter"><div class="info"><span>${exam.practice?'练习模式':'独立作答'}</span>${exam.practice?'':`<span id="eventCount">考试事件 ${exam.events.length} 次</span>`}</div><div class="actions"><button class="btn" data-a="jump:${i-1}" ${i===0||!sectionAllowed(i-1)?'disabled':''}>${ic('arrowleft')} 上一题</button>${calculation ? calculationButtons(i, count) : `<button class="btn ${exam.marks[i]?'danger':''}" data-a="markQuestion">${ic('flag')} ${exam.marks[i]?'取消标记':'标记待检查'}</button><button class="btn" data-a="jump:${i+1}" ${i===count-1||!sectionAllowed(i+1)?'disabled':''}>下一题 ${ic('arrowright')}</button>`}</div></div></div>`;
    tutorView.mount(exam, i, false);
    if($('#draftEditor'))initExamEditor('draftEditor',exam.drafts?.[i]||'',v=>{if(exam?.stage!=='exam'||transitionBusy)return;exam.drafts??=exam.questions.map(()=> '');exam.drafts[i]=v;save()});if($('#answerEditor'))initExamEditor('answerEditor',ans,answerChanged);if($('.code-workspace'))codeView.mount($('.code-workspace'),q,i);$$('.choiceInput').forEach(x=>x.onchange=()=>answerChanged($$('.choiceInput:checked').map(x=>x.value).join(',')));if (calculation && $('#fillAnswer')) {
    trainingView.bindCalculation($('#fillAnswer'));
} else if($('#fillAnswer'))PaperdeskEditor.bindFormulaInput($('#fillAnswer'),()=>answerChanged($('#fillAnswer').value),db.settings.snippets,PaperdeskEditor.inMath,{mathShortcut:true});updateNav();const handle=$('#examResize');if(handle)handle.onpointerdown=e=>{e.preventDefault();const x=e.clientX,initial=examWidth,w=$('.examgrid').clientWidth;handle.setPointerCapture(e.pointerId);handle.onpointermove=ev=>{examWidth=Math.max(24,Math.min(62,initial+100*(ev.clientX-x)/w));$('.examquestion').style.flexBasis=examWidth+'%'};handle.onpointerup=()=>{handle.onpointermove=null;handle.onpointerup=null;db.settings.examWidth=examWidth;try{localStorage.setItem('paperdesk-exam-width',String(examWidth))}catch{}}};mathTypeset($('#app'))}
function updateTime() {
    if (!exam) {
        dailyView.rollover();
        return;
    }
    const now = examNow();
    const delta = Math.max(0, (now - lastTick) / 1000);
    if (exam.stage === 'exam' && PaperdeskTiming.isPaused(exam)) {
        lastTick = now;
        return;
    }
    if (exam.stage === 'exam') {
        if (!document.hidden && document.hasFocus()) {
            exam.times[exam.index] += Math.min(delta, 2);
        }
        exam.elapsed = PaperdeskTiming.elapsed(exam, now);
        const section = PaperdeskSections.active(exam);
        const left = exam.practice ? exam.elapsed : PaperdeskTiming.remaining(exam, now);
        if ($('#examTimer')) {
            $('#examTimer').textContent = fmtTime(left);
            $('#examTimer').classList.toggle('warn', !exam.practice && left < Math.min(300, exam.minutes * 12));
        }
        trainingView.remind();
        if ($('#questionTime')) {
            $('#questionTime').textContent = mins(exam.times[exam.index]);
        }
        if (!exam.practice && left <= 0) {
            lastTick = now;
            if (section) {
                nextSection(true);
            } else {
                finishExam(true);
            }
            return;
        }
    } else if (exam.stage === 'upload') {
        const left = (exam.uploadDeadline - now) / 1000;
        if ($('#uploadTimer')) {
            $('#uploadTimer').textContent = fmtTime(left);
        }
        if (left <= 0) {
            lastTick = now;
            if (!native) {
                finalizeExam();
            }
            return;
        }
    }
    lastTick = now;
    if (exam.stage === 'exam' && !transitionBusy && Math.floor(now / 1000) % 5 === 0) {
        save();
    }
}

function finishExam(auto = false) {
    if (!exam || exam.stage !== 'exam' || PaperdeskTiming.isPaused(exam)) {
        return;
    }
    if (native?.transition) {
        if (!auto) {
            transitionExam('exam');
        }
        return;
    }
    closeModal();
    const at = auto ? exam.deadline : examNow();
    PaperdeskSections.finish(exam, at, auto ? 'timeout' : 'submitted');
    exam.elapsed = PaperdeskTiming.elapsed(exam, at);
    exam.submitTime = new Date(at).toISOString();
    exam.autoSubmit = auto;
    exam.stage = 'upload';
    exam.uploadDeadline = at + db.settings.uploadMinutes * 60000;
    db.active = exam;
    save();
    if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
    }
    if (exam.modes.some(mode => mode !== 'electronic')) {
        render();
        if (auto) {
            toast('考试时间到，电子答案已锁定');
        }
    } else {
        finalizeExam();
    }
}

async function setExamPaused(paused) {
    if (paused && exam?.training?.allowPause === false) {
        return;
    }
    if (!exam || exam.stage !== 'exam' || transitionBusy || PaperdeskTiming.isPaused(exam) === paused) {
        return;
    }
    updateTime();
    if (!exam || exam.stage !== 'exam') {
        return;
    }
    const id = exam.id;
    transitionBusy = true;
    const body = $('.exam-shell');
    if (body) {
        body.inert = true;
    }
    try {
        if (native) {
            if (paused) {
                const transport = ensureTransport();
                save();
                if (!await transport.flush()) {
                    toast('答案尚未保存，重试保存后再暂停');
                    return;
                }
            }
            if (exam?.id !== id || exam.stage !== 'exam') {
                return;
            }
            const state = await native.setPaused(id, paused);
            if (exam?.id === id) {
                acceptState(state);
            }
        } else {
            const now = examNow();
            const next = structuredClone(db);
            if (paused) {
                next.active.pauseFullscreen = Boolean(document.fullscreenElement);
            }
            PaperdeskTiming.setPaused(next.active, paused, now);
            next.active.events.push({id: uid('event'), type: paused ? '暂停考试' : '继续考试', time: new Date(now).toISOString()});
            if (!commitWorkspaceState(next)) {
                return;
            }
            exam = db.active;
            lastTick = now;
            render();
            if (paused && document.fullscreenElement) {
                document.exitFullscreen?.().catch(() => {});
            } else if (!paused && exam.pauseFullscreen) {
                document.documentElement.requestFullscreen?.().catch(() => toast('可手动恢复全屏'));
            }
        }
    } catch (error) {
        toast('暂停状态保存失败：' + error.message);
    } finally {
        transitionBusy = false;
        if (body?.isConnected) {
            body.inert = false;
        }
    }
}

function renderPausedExam() {
    const seconds = exam.practice ? PaperdeskTiming.elapsed(exam, examNow()) : PaperdeskTiming.remaining(exam, examNow());
    $('#app').innerHTML = `<div class="exam-shell exam-paused">
        <div class="titlebar"><div class="traffic"><i></i><i></i><i></i></div><div class="windowtitle">Paperdesk</div><div class="local"><span class="dot"></span><span id="savedText">已保存</span>${themeToggleButton()}</div></div>
        <main class="exam-pause-screen" id="pauseScreen"><div class="exam-pause-panel">${ic('pause')}
            <h1>${exam.practice ? '练习已暂停' : '考试已暂停'}</h1><p>${esc(exam.title)}</p>
            <div class="smallmuted">${exam.practice ? '已作答时间' : '剩余时间'}</div><div id="examTimer" class="timer">${fmtTime(seconds)}</div>
            ${btn('继续考试', 'play', 'resumeExam', 'primary')}
        </div></main></div>`;
}

function selectUploadQuestion(index) {
    uploadQuestionIndex = index;
    for (const card of $$('[data-upload-question]')) {
        card.classList.toggle('selected', Number(card.dataset.uploadQuestion) === index);
    }
}

function uploadAvailable(attemptId, index) {
    return exam?.id === attemptId && exam.stage === 'upload' && examNow() < exam.uploadDeadline && ['paper', 'mixed'].includes(exam.modes[index]);
}

async function appendUploadFiles(index, files, attemptId = exam?.id) {
    if (!files?.length || !uploadAvailable(attemptId, index)) {
        return;
    }
    let changed = false;
    for (const file of files) {
        if (file.size > 10 * 1024 * 1024) {
            toast('单个附件限制 10 MB');
            continue;
        }
        if (!/^(image\/(png|jpeg|gif|webp)|application\/pdf)$/.test(file.type)) {
            toast('仅支持 PNG、JPEG、GIF、WebP 或 PDF');
            continue;
        }
        const data = await readData(file);
        // 读取期间可能到期或交卷，不能把图片写入其他作答。
        if (!uploadAvailable(attemptId, index)) {
            return;
        }
        exam.attachments[index].push({name: file.name, data, time: new Date().toISOString()});
        changed = true;
    }
    if (changed) {
        uploadQuestionIndex = index;
        save();
        render();
        $(`[data-upload-question="${index}"]`)?.focus({preventScroll: true});
    }
}

async function pasteUploadImage(index) {
    const attemptId = exam?.id;
    if (!uploadAvailable(attemptId, index)) {
        return;
    }
    const image = await native.clipboardImage();
    if (!image) {
        toast('剪贴板中没有图片');
        return;
    }
    const file = new File([image.bytes], image.name, {type: 'image/png'});
    await appendUploadFiles(index, [file], attemptId);
}

function confirmExamSubmission() {
    const paper = exam.modes.filter(mode => mode !== 'electronic').length;
    const unanswered = exam.questions.filter((_, index) => !isAnswered(index)).length;
    const reward = islandSubmission();
    const missing = reward && !paper ? IslandStudy.submission(exam) : [];
    const counts = [
        unanswered && !missing.length && unanswered + ' 道题未作答',
        paper && paper + ' 道题需补交纸笔附件',
    ].filter(Boolean);
    const summary = counts.length ? '<p>' + counts.join('，') + '。</p>' : '';
    const lock = '<p>提交后电子答案将锁定。' + (paper ? '接下来进入附件补交阶段。' : '') + '</p>';
    openModal(exam.practice ? '结束练习' : '确认交卷', summary + reward + lock, () => {
        finishExam();
        return true;
    }, missing.length ? '仍然交卷' : '确认提交');
    if (!missing.length) return;
    const sources = exam.questions.map(part => part.sourceQuestionId || part.id);
    const id = [...new Set(sources)][missing[0] - 1];
    const index = sources.indexOf(id);
    if (index < 0 || !sectionAllowed(index)) return;
    const back = $('#modalCancel');
    back.textContent = '返回补答';
    back.classList.add('primary');
    $('#modalOK').classList.remove('primary');
    back.onclick = () => {
        closeModal();
        draftView = false;
        exam.index = index;
        save();
        render();
    };
}

function islandSubmission() {
    if (!exam.training?.islandId) {
        return '';
    }
    const name = PaperdeskWheatbay.pendingItem(exam.training.islandId);
    if (!name) return '';
    if (exam.stage === 'exam' && exam.modes.some(mode => mode !== 'electronic')) {
        return '<p>两道原题都有正式答案或附件，补交结束后即可获得「' + esc(name) + '」。</p>';
    }
    const missing = IslandStudy.submission(exam);
    if (!missing.length) {
        return '<p>两道原题已作答，提交后将获得「' + esc(name) + '」。</p>';
    }
    return '<p>第 ' + missing.join('、') + ' 道原题缺少正式答案或附件，提交后无法获得「' + esc(name) + '」。</p>';
}
function renderUpload() {
    const previousPage = $('[data-upload-attempt]');
    const scrollPosition = previousPage?.dataset.uploadAttempt === exam.id
        ? {top: previousPage.scrollTop, left: previousPage.scrollLeft}
        : null;
    const questions = exam.questions;
    const eligible = questions.map((question, index) => index).filter(index => exam.modes[index] !== 'electronic');
    if (uploadAttemptId !== exam.id || !eligible.includes(uploadQuestionIndex)) {
        uploadAttemptId = exam.id;
        uploadQuestionIndex = eligible.includes(exam.index) ? exam.index : eligible[0];
    }
    $('#app').innerHTML = `<div class="exam-shell">
        <div class="examtop"><div class="examtitle"><strong>纸笔答案补交</strong><div class="subline">${esc(exam.title)} · 电子答案已锁定</div></div>
            <span class="smallmuted">剩余时间</span><span class="timer" id="uploadTimer">${fmtTime((exam.uploadDeadline - examNow()) / 1000)}</span>
            ${themeToggleButton()}${btn('完成提交', 'check', 'finalize', 'primary')}
        </div>
        <div class="contentpage" data-upload-attempt="${esc(exam.id)}">${recoveryHTML()}${islandSubmission()}
            <div class="savebar"><span id="savedText">${transport?.status === 'pending' ? '正在保存…' : transport?.status === 'error' ? '保存失败' : '已保存'}</span>
                <button class="btn small" data-a="retrySave">重试保存</button><button class="btn small ${recovery ? '' : 'hidden'}" id="exportRecoveryExam" data-a="exportRecovery">导出恢复稿</button>
            </div>
            ${eligible.map(index => {
                const question = questions[index];
                return `<div class="panel upload-question ${index === uploadQuestionIndex ? 'selected' : ''}" data-upload-question="${index}" tabindex="0" aria-label="第 ${esc(question.number || String(index + 1))} 题图片补交">
                    <h3>第 ${esc(question.number || String(index + 1))} 题 · ${esc(question.title)}</h3>
                    ${(exam.attachments[index] || []).map((file, position) => `<div class="attach">
                        ${file.data.startsWith('data:image') ? `<img style="transform:rotate(${Number(file.rotation) || 0}deg)" src="${esc(file.data)}" data-a="previewAttach:${index}:${position}" title="点击查看大图">` : ic('paper')}
                        <span>${esc(file.name)}</span>${ib('arrowleft', `moveAttach:${index}:${position}:-1`, '上移')}${ib('arrowright', `moveAttach:${index}:${position}:1`, '下移')}
                        ${file.data.startsWith('data:image') ? btn('旋转', null, `rotateAttach:${index}:${position}`, 'small') : ''}${ib('trash', `removeAttach:${index}:${position}`, '移除附件')}
                    </div>`).join('')}
                    <div class="actions">${btn('上传图片 / PDF', 'upload', 'attach:' + index)}${native?.clipboardImage ? btn('粘贴图片', 'image', 'pasteAttach:' + index) : ''}<span class="smallmuted">⌘V 粘贴到本题</span></div>
                </div>`;
            }).join('')}
        </div>
    </div>`;
    for (const card of $$('[data-upload-question]')) {
        card.onfocusin = card.onclick = () => selectUploadQuestion(Number(card.dataset.uploadQuestion));
    }
    // 粘贴、旋转或删除只更新附件，保留同一次补交页面的阅读位置。
    if (scrollPosition) {
        const currentPage = $('[data-upload-attempt]');
        currentPage.scrollTop = scrollPosition.top;
        currentPage.scrollLeft = scrollPosition.left;
    }
}

document.addEventListener('paste', event => {
    if (exam?.stage !== 'upload' || $('#overlay').childElementCount) {
        return;
    }
    const files = Array.from(event.clipboardData?.items || [])
        .filter(item => item.kind === 'file' && item.type.startsWith('image/'))
        .map(item => item.getAsFile());
    if (!files.length) {
        return;
    }
    event.preventDefault();
    const card = event.target.closest('[data-upload-question]');
    const index = card ? Number(card.dataset.uploadQuestion) : uploadQuestionIndex;
    appendUploadFiles(index, files).catch(error => toast('粘贴失败：' + error.message));
});

native?.onPasteImage?.(() => {
    if (exam?.stage === 'upload' && !$('#overlay').childElementCount) {
        pasteUploadImage(uploadQuestionIndex).catch(error => toast('粘贴失败：' + error.message));
    }
});
function finalizeExam() {
    if (!exam) {
        return;
    }
    if (native?.transition) {
        transitionExam('upload');
        return;
    }
    closeModal();
    const attempt = structuredClone(exam);
    attempt.stage = 'done';
    attempt.finishTime = new Date().toISOString();
    attempt.report = '';
    PaperdeskTraining.gradeCalculations(attempt);
    db.attempts.push(attempt);
    db.active = null;
    exam = null;
    save();
    page = 'history';
    historyId = attempt.id;
    render();
    if (attempt.training?.islandId || PaperdeskWheatbay.returnLabel(attempt.id)) return;
    toast(attempt.training?.kind === 'calc' ? '速练已完成' : '作答已归档，可导出给 ChatGPT 批改');
}
function submissionMD(attempt) {
    return PaperdeskSubmission.markdown(PaperdeskCorrections.withAttempt(db, attempt));
}
function exportAttempt(a){openModal('导出作答',`<p style="margin-top:0">请选择导出格式。Markdown 适合直接发送给 ChatGPT 批改；JSON 包含完整题目快照、答案、耗时、事件和附件数据。</p><div class="actions">${btn('Markdown 作答','download','exportMD:'+a.id)}${btn('完整 JSON 作答','download','exportJSON:'+a.id)}${native?btn('完整 ZIP 作答包','download','exportZIP:'+a.id,'primary'):''}</div><p class="smallmuted">推荐 ZIP 作答包：包含题干、答案、耗时、考试事件和独立手写附件。</p>`,null)}
const expandQuestions=PaperdeskProtocol.expand;
const questionSignature = PaperdeskPapers.signature;
function normalizeQuestion(question) {
    return PaperdeskQuestions.normalize(question, uid);
}
function normalizeImportedQuestion(raw) {
    return normalizeQuestion(PaperdeskProtocol.validateQuestion(raw));
}

function importResultBody(counts, issues) {
    return `<p>新增 ${counts.imported} 道 · 重复 ${counts.duplicates} 道 · 失败 ${issues.length} 项</p>
        ${issues.length ? `<ul class="import-issues">${issues.map(issue => `<li><strong>${esc(issue.label)}</strong><span>${esc(issue.message)}</span></li>`).join('')}</ul>` : ''}`;
}

async function importQuestions() {
    const files = await pickFile(native ? '.md,.markdown,.json,.txt,.zip' : '.md,.markdown,.json,.txt', true);
    if (!files?.length) {
        return;
    }
    const records = [];
    const issues = [];
    for (const file of files) {
        let rows;
        try {
            if (/\.zip$/i.test(file.name)) {
                rows = PaperdeskProtocol.readBank(await native.readZip(await file.arrayBuffer()));
            } else {
                const text = await file.text();
                const data = /\.json$/i.test(file.name) ? JSON.parse(text) : [PaperdeskProtocol.parseMD(text)];
                rows = Array.isArray(data) ? data : data.questions || [data];
            }
        } catch (error) {
            issues.push({label: file.name, message: error.message});
            continue;
        }
        for (const [index, row] of rows.entries()) {
            const label = `${file.name} · 第 ${index + 1} 条` + (row?.id ? ` · ${row.id}` : '');
            try {
                records.push(normalizeImportedQuestion(row));
            } catch (error) {
                issues.push({label, message: error.message});
            }
        }
    }
    let counts;
    const applyImport = () => {
        const next = structuredClone(db);
        const signatures = new Set(next.questions.map(questionSignature));
        const ids = new Set(next.questions.map(question => question.id));
        counts = {imported: 0, duplicates: 0};
        let lastId = selected;
        for (const record of records) {
            const signature = questionSignature(record);
            if (signatures.has(signature)) {
                counts.duplicates++;
                continue;
            }
            const question = structuredClone(record);
            if (ids.has(question.id)) {
                question.id = uid('Q');
            }
            question.createdAt = question.updatedAt = new Date().toISOString();
            next.questions.push(question);
            if (!next.folders.includes(question.folder)) {
                next.folders.push(question.folder);
            }
            ids.add(question.id);
            signatures.add(signature);
            lastId = question.id;
            counts.imported++;
        }
        if (counts.imported && !commitWorkspaceState(next)) {
            return false;
        }
        page = 'library';
        folder = 'all';
        query = '';
        level = type = status = 'all';
        selected = lastId;
        listPage = Math.max(0, Math.floor(db.questions.findIndex(question => question.id === selected) / 100));
        tab = '题目';
        render();
        toast(`已导入 ${counts.imported} 道题目，重复 ${counts.duplicates} 道，失败 ${issues.length} 项`);
        return true;
    };
    if (!applyImport()) {
        openModal('导入尚未保存', importResultBody(counts, issues) + '<p>尚未写入题库，可直接重试。</p>', applyImport, '重试导入');
    } else if (issues.length) {
        openModal('导入结果', importResultBody(counts, issues), null);
    }
}

function importPaper() {
    openModal('导入试卷', `<p>支持 ZIP 试卷包、JSON 试卷和单个 Markdown 题目。ZIP 内包含 paper.json 及题目文件，兼容 V1。</p><label class="pilltoggle"><input type="checkbox" id="importSeal" checked> 导入后封存试卷（不提前显示题目）</label>`, async () => {
        const sealed = $('#importSeal').checked;
        const file = await pickFile(native ? '.zip,.json,.md,.markdown' : '.json,.md,.markdown', false);
        if (!file) {
            return false;
        }
        let entries;
        if (/\.zip$/i.test(file.name)) {
            entries = await native.readZip(await file.arrayBuffer());
        } else {
            let text = await file.text();
            if (!/\.json$/i.test(file.name)) {
                text = JSON.stringify({
                    title: file.name.replace(/\.[^.]+$/, ''),
                    questions: [PaperdeskProtocol.parseMD(text)],
                });
            }
            // 单文件也使用试卷协议入口，不再另写一套宽松校验。
            entries = [{name: 'paper.json', text}];
        }
        const data = PaperdeskProtocol.readExam(entries);
        const questions = data.questions.map(normalizeQuestion);
        const sectionTiming = data.section_timing || data.sectionTiming || [];
        const minutes = Number(data.minutes || 120);
        if (data.sectionTiming && !data.section_timing) {
            PaperdeskSections.plan(questions, sectionTiming, minutes);
        }
        const paper = {
            sectionTiming,
            questionOrder: data.question_order || 'fixed',
            id: uid('P'),
            sourcePaperId: String(data.paper_id || ''),
            title: String(data.title || '导入试卷'),
            desc: '外部导入',
            ids: questions.map(question => question.id),
            questions,
            imported: true,
            minutes,
            sealed,
            strict: data.strict ?? db.settings.strict,
            created: today(),
        };
        if (!mutateWorkspace(next => {
            paperView.assignImportTopic(next, paper);
            next.papers.unshift(paper);
        })) {
            return false;
        }
        page = 'papers';
        render();
        toast('试卷导入成功，未加入普通题库');
        return true;
    }, '选择文件');
}
async function importSolution(attempt) {
    const file = await pickFile('.zip', false);
    if (!file) {
        return;
    }
    const manifest = PaperdeskProtocol.readSolution(await native.readZip(await file.arrayBuffer()));
    if (manifest.paper_id !== String(attempt.sourcePaperId || attempt.paperId || '')) {
        throw Error('题解包与本次试卷编号不匹配');
    }
    const updates = manifest.solutions.map(row => {
        const index = attempt.questions.findIndex(question => (question.sourceQuestionId || question.id) === row.question_id && (question.partId || '') === (row.part_id || ''));
        if (index < 0) {
            throw Error('找不到题目/小问 ' + row.question_id + ' ' + (row.part_id || ''));
        }
        return {index, row};
    });
    if (mutateWorkspace(next => {
        const record = next.attempts.find(item => item.id === attempt.id);
        for (const {index, row} of updates) {
            for (const field of ['solution', 'explain', 'rubric']) {
                if (row[field] !== undefined) {
                    record.questions[index][field] = row[field];
                }
            }
        }
    })) {
        render();
        toast('已导入 ' + updates.length + ' 条题解');
    }
}


native?.onFullscreen?.(fullscreen => {
    examFull = fullscreen;
    const button = $('[data-a="fullScreen"]');
    if (button) {
        button.setAttribute('aria-pressed', String(fullscreen));
    }
});

function selectedLibraryQuestions() {
    const questions = new Map(db.questions.map(question => [question.id, question]));
    return [...checkedQuestions].map(id => questions.get(id)).filter(Boolean);
}

function hiddenSelectionCount(questions) {
    const visible = new Set($$('#qList [data-q]').map(row => row.dataset.q));
    return questions.filter(question => !visible.has(question.id)).length;
}

function updateBatchSelectionLabel() {
    if (!batchMode) {
        $('#listFoot').textContent = '';
        return;
    }
    const questions = selectedLibraryQuestions();
    const hidden = hiddenSelectionCount(questions);
    const paperButton = $('[data-a="batchPaper"]');
    if (paperButton) {
        paperButton.disabled = questions.length === 0;
    }
    $('#listFoot').textContent = `已选 ${questions.length} 道` + (hidden ? `（隐藏 ${hidden}）` : '');
}

function batchSelectionPreview(questions) {
    const hidden = hiddenSelectionCount(questions);
    const summary = `本次处理 ${questions.length} 道` + (hidden ? `，其中 ${hidden} 道不在当前页` : '');
    const items = questions.slice(0, 100).map(question => `<li><strong>${esc(question.title)}</strong><span>${esc(question.id)} · ${esc(question.folder)}</span></li>`).join('');
    return `<div class="batch-selection-preview"><p>${summary}</p><ul>${items}</ul>${questions.length > 100 ? `<p>另有 ${questions.length - 100} 道已选题目</p>` : ''}</div>`;
}

function batchQuestionModal(action) {
    const questions = selectedLibraryQuestions();
    if (!questions.length) {
        toast('请先选择题目');
        return;
    }
    const ids = new Set(questions.map(question => question.id));
    const titles = {move: '批量移动题目', edit: '批量编辑', delete: '批量移至回收站'};
    let controls = '';
    if (action === 'move') {
        controls = `<div class="field"><span>目标目录</span>${folderPickerHTML('batchFolder', preferredQuestionFolder())}</div>`;
    } else if (action === 'edit') {
        controls = `<label class="field"><span>追加标签（逗号分隔）</span><input id="batchTags"></label>
            <label class="field"><span>难度</span><select id="batchLevel">${opts([['', '不修改'], ...Array.from({length: 5}, (_, index) => [index + 1, 'L' + (index + 1)])], '')}</select></label>
            <label class="field"><span>掌握状态</span><select id="batchStatus">${opts([['', '不修改'], ...['未练习', '未掌握', '部分掌握', '已掌握', '值得重做'].map(value => [value, value])], '')}</select></label>`;
    }
    openModal(titles[action], controls + batchSelectionPreview(questions), () => {
        const destination = action === 'move' ? $('#batchFolder').value : null;
        const tags = action === 'edit' ? $('#batchTags').value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean) : [];
        const difficulty = action === 'edit' ? $('#batchLevel').value : '';
        const mastery = action === 'edit' ? $('#batchStatus').value : '';
        const accepted = mutateWorkspace(next => {
            if (action === 'delete') {
                next.trash ??= [];
                next.trash.push(...next.questions.filter(question => ids.has(question.id)).map(question => ({...question, deletedAt: new Date().toISOString()})));
                next.questions = next.questions.filter(question => !ids.has(question.id));
                return;
            }
            for (const question of next.questions.filter(item => ids.has(item.id))) {
                if (action === 'move') {
                    question.folder = destination;
                    continue;
                }
                next.questionVersions ??= {};
                PaperdeskLibrary.snapshot(next.questionVersions, question);
                if (difficulty) {
                    question.level = Number(difficulty);
                }
                if (mastery) {
                    question.status = mastery;
                }
                question.updatedAt = new Date().toISOString();
            }
            if (tags.length) {
                PaperdeskTags.batch(next, [...ids], tags);
            }
        });
        if (!accepted) {
            return false;
        }
        checkedQuestions.clear();
        if (action === 'delete') {
            selected = null;
        }
        render();
        return true;
    }, action === 'delete' ? '移至回收站' : '保存');
    if (action === 'move') {
        bindFolderPicker('batchFolder');
    }
}

function deleteLibraryQuestion() {
    const question = qget(selected);
    openModal('删除题目', `<p>删除「${esc(question.title)}」？已有试卷与作答快照保留。</p>`, () => {
        const accepted = mutateWorkspace(next => {
            next.trash ??= [];
            next.trash.push({...next.questions.find(item => item.id === question.id), deletedAt: new Date().toISOString()});
            next.questions = next.questions.filter(item => item.id !== question.id);
        });
        if (!accepted) {
            return false;
        }
        selected = null;
        render();
        return true;
    }, '确认删除');
}

function restoreTrashedQuestion(id) {
    const accepted = mutateWorkspace(next => {
        const question = next.trash.find(item => item.id === id);
        next.trash = next.trash.filter(item => item.id !== id);
        delete question.deletedAt;
        if (next.questions.some(item => item.id === question.id)) {
            question.id = uid('Q');
        }
        question.createdAt = question.updatedAt = new Date().toISOString();
        next.questions.push(question);
        if (!next.folders.includes(question.folder)) {
            next.folders.push(question.folder);
        }
    });
    if (accepted) {
        closeModal();
        render();
        toast('题目已恢复');
    }
}

function restoreQuestionVersion(index) {
    const version = db.questionVersions[selected][index];
    openModal('恢复历史题目', '<p>恢复此版本，当前内容会另存为历史版本。</p>', () => {
        const accepted = mutateWorkspace(next => {
            const questionIndex = next.questions.findIndex(question => question.id === selected);
            PaperdeskLibrary.snapshot(next.questionVersions, next.questions[questionIndex]);
            const restored = {...structuredClone(version.question), updatedAt: new Date().toISOString()};
            next.questions[questionIndex] = restored;
            if (!next.folders.includes(restored.folder)) {
                next.folders.push(restored.folder);
            }
        });
        if (!accepted) {
            return false;
        }
        render();
        return true;
    }, '恢复');
}

async function restoreWorkspaceFile() {
    const file = await pickFile(native ? '.json,.zip' : '.json', false);
    if (!file) {
        return;
    }
    const bytes = native ? await file.arrayBuffer() : null;
    const data = native ? null : JSON.parse(await file.text());
    if (!native && !['questions', 'papers', 'attempts', 'folders'].every(key => Array.isArray(data[key]))) {
        throw Error('不是有效的备份');
    }
    openModal('恢复备份', '<p>替换当前题库、试卷、历史记录和录题草稿。桌面版会先保存当前工作区备份。</p>', async () => {
        if (native) {
            const result = await native.restoreBackup(bytes, recoveryDraftSnapshot());
            db = result.state;
            db.settings = {...defaults.settings, ...db.settings};
        } else if (!commitWorkspaceState({...data, formDrafts: data.formDrafts || {}, settings: {...defaults.settings, ...data.settings}, active: null})) {
            return false;
        }
        restoredWorkspaceView();
        toast('工作区已恢复');
        return true;
    }, '恢复');
}

function resetDemoWorkspace() {
    openModal('重置为示例数据', '<p>清除当前新增题目、试卷、作答记录和录题草稿。桌面版会先备份当前工作区。</p>', async () => {
        const next = {...structuredClone(defaults), formDrafts: {}};
        if (native) {
            const result = await native.restoreBackup(new TextEncoder().encode(JSON.stringify(next)), recoveryDraftSnapshot());
            db = result.state;
        } else if (!commitWorkspaceState(next)) {
            return false;
        }
        restoredWorkspaceView();
        return true;
    }, '重置');
}


// Central interaction handling.
document.addEventListener('click', async e => {
    const collapseButton = e.target.closest('[data-collapse]');
    if (collapseButton) {
        e.stopPropagation();
        const group = collapseButton.dataset.collapse;
        if (collapsed.has(group)) {
            collapsed.delete(group);
        } else {
            collapsed.add(group);
        }
        render();
        return;
    }
    const pageButton = e.target.closest('[data-page]');
    if (pageButton && !exam) {
        page = pageButton.dataset.page;
        if (page === 'wheatbay') {
            islandQuestionGoal = false;
            PaperdeskWheatbay.focusReward(pageButton.dataset.reward || '', pageButton.dataset.farmView);
        }
        if (page !== 'library') {
            batchMode = false;
            checkedQuestions.clear();
        }
        historyId = null;
        render();
        return;
    }
    const folderButton = e.target.closest('[data-folder]');
    if (folderButton && !exam) {
        page = 'library';
        folder = folderButton.dataset.folder;
        query = '';
        level = type = status = 'all';
        listPage = 0;
        tab = '题目';
        render();
        return;
    }
    const tabButton = e.target.closest('[data-tab]');
    if (tabButton) {
        if (tab !== tabButton.dataset.tab) {
            tab = tabButton.dataset.tab;
            fillDetail();
        }
        return;
    }
    const actionButton = e.target.closest('[data-a]');
    if (!actionButton) {
        const questionRow = e.target.closest('[data-q]');
        if (questionRow && !exam) {
            selected = questionRow.dataset.q;
            tab = questionSearchMatch(qget(selected))?.tab || '题目';
            fillList();
        }
        return;
    }
    if (actionButton.disabled) {
        return;
    }
    const [action, ...parts] = actionButton.dataset.a.split(':');
    const v = parts.join(':');
    try {
        switch (action) {
            case 'variant':
                variantView.action(parts);
                break;
            case 'retryGrading':
                PaperdeskAI.retry(db, historyId, openModal, mutateWorkspace, render);
                break;
            case 'recommendedStart':
                analyticsView.launch();
                break;
            case 'diagnoseHistory': {
                const attempt = db.attempts.find(item => item.id === v);
                if (attempt && !exam) {
                    openModal('考后诊断 · ' + attempt.title, PaperdeskDiagnosisUI(attempt, esc, mdHTML, db, mathTypeset), null, '', true);
                    $('#modalCancel').textContent = '关闭';
                }
                break;
            }
            case 'trainingStart':
                trainingView.start(v);
                break;
            case 'trainingSettings':
                trainingView.configure(v);
                break;
            case 'calculationSkip':
            case 'calculationNext':
                draftView = false;
                trainingView.advanceCalculation(action === 'calculationSkip');
                break;
            case 'trainingSkip':
            case 'trainingNext':
                draftView = false;
                trainingView.navigate(action === 'trainingSkip');
                break;
            case 'pauseExam':
                await setExamPaused(true);
                break;
            case 'resumeExam':
                await setExamPaused(false);
                break;
            case 'viewQuestionHistory':
                reviewView.prepare(parts[0], Number(parts[1]));
                page = 'history';
                historyId = parts[0];
                render();
                break;
case 'editSnippets': {
    const builtinRows = PaperdeskLatexSnippets.map(rule => {
        const trigger = rule.regex ? '/' + rule.trigger + '/' : rule.trigger;
        const replacement = rule.transform === 'identity' ? 'n × n 单位矩阵' : rule.replacement;
        const mode = rule.options.includes('t') ? '正文' : '数学';
        const activation = rule.options.includes('A') ? '自动' : 'Tab';
        return {trigger, replacement, mode, activation};
    });
    const body = `<label class="field"><span>自定义缩写</span><textarea id="snippetJSON" aria-label="公式缩写 JSON" style="width:100%;min-height:180px">${esc(JSON.stringify(db.settings.snippets || {}, null, 2))}</textarea></label>
        <details id="builtinSnippets"><summary>内置缩写（${builtinRows.length} 条）</summary>
            <label class="field"><input id="builtinSnippetQuery" aria-label="搜索内置缩写" placeholder="搜索缩写或公式"></label>
            <div class="doc" style="max-height:260px;overflow:auto" id="builtinSnippetRows"></div></details>`;
    openModal('数学公式缩写', body, () => {
        const snippets = JSON.parse($('#snippetJSON').value);
        if (!snippets || Array.isArray(snippets) || typeof snippets !== 'object') {
            throw Error('缩写配置无效');
        }
        const invalid = Object.entries(snippets).some(([key, value]) => !PaperdeskEditor.isValidTrigger(key) || typeof value !== 'string');
        if (invalid) {
            throw Error('缩写配置无效');
        }
        if (!mutateSettings(next => {
            next.settings.snippets = snippets;
        })) {
            return false;
        }
        toast('公式缩写已保存');
        return true;
    });
    function showBuiltinSnippets() {
        const query = $('#builtinSnippetQuery').value.toLowerCase();
        const rows = builtinRows.filter(row => (row.trigger + ' ' + row.replacement).toLowerCase().includes(query));
        $('#builtinSnippetRows').innerHTML = `<table><thead><tr><th>缩写</th><th>展开</th><th>触发</th></tr></thead><tbody>${rows.map(row => `<tr><td><code>${esc(row.trigger)}</code></td><td><code style="white-space:pre-wrap">${esc(row.replacement)}</code></td><td>${row.mode} · ${row.activation}</td></tr>`).join('')}</tbody></table>`;
    }
    $('#builtinSnippetQuery').oninput = showBuiltinSnippets;
    $('#builtinSnippets').ontoggle = event => {
        if (event.target.open) {
            showBuiltinSnippets();
        }
    };
    break;
}
case 'toggleBatch':batchMode=!batchMode;checkedQuestions.clear();render();break;
case 'batchAll':for(const q of filtered())checkedQuestions.add(q.id);fillList();break;
case 'batchPaper': {
    const questions = selectedLibraryQuestions();
    if (questions.length) {
        newPaperModal(null, questions);
    }
    break;
}
case 'batchMove': {
    batchQuestionModal('move');
    break;
}
case 'batchTags': {
    const questions = selectedLibraryQuestions();
    if (!questions.length) {
        toast('请先选择题目');
        break;
    }
    tagView.openPicker(questions.map(question => ({kind: 'library', id: question.id})), actionButton);
    break;
}
case 'batchDelete': {
    batchQuestionModal('delete');
    break;
}
case 'listPage':listPage+=Number(v);selected=null;fillList();break;
case 'saveFilter':if(!exam)openSaveFilter();break;
case 'useFilter':{const f=db.settings.savedFilters?.[+v];if(f)applyFilter(f);break}
case 'deleteFilter': {
    if (mutateWorkspace(next => next.settings.savedFilters.splice(Number(v), 1))) {
        render();
    }
    break;
}
case 'batchEdit': {
    batchQuestionModal('edit');
    break;
}
case 'questionVersions':{const q=qget(selected),versions=Array.isArray(db.questionVersions?.[q?.id])?db.questionVersions[q.id]:[];openModal('题目历史版本',versions.length?versions.map((ver,i)=>`<div class="paperrow"><div class="papertext"><strong>${esc(ver.question.title)}</strong><p>${esc(PaperdeskTime.dateTime(ver.time))}</p></div>${btn('查看','paper','previewVersion:'+i,'small')}${btn('恢复','history','restoreVersion:'+i,'small')}</div>`).reverse().join(''):'<p>还没有历史版本。显式编辑题目时会保留原版本。</p>',null);break}
case 'previewVersion':{const ver=db.questionVersions?.[selected]?.[+v];if(ver)openModal('历史题目预览',`<div class="doc">${mdHTML(ver.question.stem)}</div><div class="divider-h"></div><div class="doc">${mdHTML(ver.question.solution||'')}</div>`,null);break}
case 'restoreVersion': {
    restoreQuestionVersion(Number(v));
    break;
}
case 'folderManage':if(!shortcutFolders.has(folder))beginDirectoryName(folder.split('/').slice(0,-1).join('/'),folder);break;
case 'removeFolder':if(!shortcutFolders.has(folder)&&folder!=='待整理')openFolderDeletion(folder);break;
case 'clearSearch':listPage=0;query='';$('#qSearch').value='';showLibraryResults();fillList();$('#qSearch').focus();break;case 'fav': {
    if (mutateWorkspace(next => {
        const question = next.questions.find(item => item.id === v);
        question.fav = !question.fav;
    })) {
        render();
    }
    break;
}
case 'newFolder':beginDirectoryName('');break;case 'quickQuestion':quickQuestionModal();break;case 'dismissIslandGoal':islandQuestionGoal=false;render();break;case 'newQuestion':questionModal();break;case 'editQuestion':questionModal(qget(selected));break;case 'deleteQuestion': {
    deleteLibraryQuestion();
    break;
}
case 'trash':openModal('回收站',(db.trash||[]).map(q=>`<div class="checkrow"><span style="flex:1">${esc(q.title)}</span>${btn('恢复','check','restoreQuestion:'+q.id,'small')}</div>`).join('')||'<p>回收站为空</p>',null);break;
case 'restoreQuestion': {
    restoreTrashedQuestion(v);
    break;
}
case 'exportBank':if(await native?.exportBank(filtered().map(question => PaperdeskCorrections.exportQuestion(db, question))))toast('题库包已导出');break;case 'exportPaper':if(await native?.exportPaper(pget(v)))toast('试卷包已导出（不含题解）');break;case 'importQuestions':await importQuestions();break;case 'goLibrary':page='library';folder='all';render();break;case 'goFav':page='library';folder='fav';render();break;case 'goPapers':page='papers';render();break;case 'newPaper':newPaperModal();break;case 'editPaper':{let p=pget(v);closeModal();newPaperModal(p);break}case 'paperDetail':paperDetail(pget(v));break;case 'toggleSeal': {
    changePaperSeal(v);
    break;
}
case 'deletePaper': {
    deletePaperModal(v);
    break;
}
case 'resumeReview': {
    const [mode, questionIndex, ...attemptIdParts] = parts;
    historyId = attemptIdParts.join(':');
    reviewView.prepare(historyId, Number(questionIndex), mode);
    page = 'history';
    render();
    break;
}
case 'importPaper':importPaper();break;case 'startPaper':startPaper(pget(v));break;case 'practiceOne':{let q=qget(selected);if(q)beginExam([q],q.title,0,true,false,null);break}case 'practiceFiltered':{let qs=filtered();if(!qs.length){toast('没有可练习的题目');break}beginExam(qs,'连续练习 · '+(folder==='all'?'全部题目':folder==='fav'?'收藏':folder.split('/').at(-1)),0,true,false,null);break}case 'focusExam':focusExam=!focusExam;render();break;case 'draftView':draftView=v==='draft';render();break;
case 'jump':{draftView=false;let j=+v;if(j<0||j>=exam.questions.length||!sectionAllowed(j))break;exam.index=j;save();render();break}case 'answerMode':draftView=false;exam.modes[exam.index]=v;save();render();break;case 'markQuestion':exam.marks[exam.index]=!exam.marks[exam.index];save();render();break;case 'examOverview':openModal('全卷总览',exam.questions.map((q,i)=>`<div class="paperrow" style="padding:9px 10px"><div class="papertext"><strong style="font-size:12px">${i+1}. ${esc(q.title)}</strong><p>${q.score} 分 · ${q.minutes} 分钟 · ${isAnswered(i)?'已作答':'未作答'}</p></div><button class="btn small" data-a="overviewJump:${i}" ${sectionAllowed(i)?'':'disabled'}>前往</button></div>`).join(''),null);break;case 'overviewJump':if(!sectionAllowed(+v))break;closeModal();exam.index=+v;save();render();break;case 'practiceSolution':{
    if (!PaperdeskTutor.allowed(exam)) break;
    const current = exam;
    const index = exam.index;
    const q = exam.questions[index];
    if (native?.askTutor && (q.solution || q.explain)) {
        if (!await tutorView.recordSolution() || current !== exam || index !== exam.index) break;
    }
    openModal('参考答案',`<div class="doc">${mdHTML(q.solution||'暂无参考答案')}</div>${q.explain?'<div class="divider-h"></div><div class="doc">'+mdHTML(q.explain)+'</div>':''}`,null);break}case 'fullScreen':if (native?.toggleFullscreen) {
    actionButton.disabled = true;
    try {
        examFull = await native.toggleFullscreen();
    } finally {
        actionButton.disabled = false;
    }
    break;
}if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();break;case 'endSection':openModal('结束本分区','<p>结束后本区答案将锁定，未用时间不会转移到下一区。确认继续？</p>',()=>{nextSection();return true},'结束本区');break;case 'submitExam': confirmExamSubmission(); break;case 'attach': {
    const attemptId = exam?.id;
    const files = await pickFile('image/*,.pdf', true);
    await appendUploadFiles(Number(v), files, attemptId);
    break;
}
case 'pasteAttach': {
    await pasteUploadImage(Number(v));
    break;
}
case 'moveAttach':{if(exam?.stage!=='upload'||(!native&&Date.now()>=exam.uploadDeadline))break;const arr=exam.attachments[+parts[0]],j=+parts[1],k=j+(+parts[2]);if(k>=0&&k<arr.length){[arr[j],arr[k]]=[arr[k],arr[j]];save();render()}break}
case 'previewAttach':{const file=exam?.attachments?.[+parts[0]]?.[+parts[1]];if(file?.data?.startsWith('data:image/'))openModal(file.name,`<div class="image-preview"><img src="${esc(file.data)}" style="transform:rotate(${Number(file.rotation)||0}deg)" alt="${esc(file.name)}"></div>`,null,'',true);break}
case 'rotateAttach':{if(exam?.stage!=='upload'||(!native&&Date.now()>=exam.uploadDeadline))break;const f=exam.attachments[+parts[0]][+parts[1]];f.rotation=((f.rotation||0)+90)%360;save();render();break}
case 'removeAttach':if(!exam||exam.stage!=='upload'||(!native&&Date.now()>=exam.uploadDeadline))break;exam.attachments[+parts[0]].splice(+parts[1],1);save();render();break;case 'finalize':
    if (exam.training?.islandId && PaperdeskWheatbay.pendingItem(exam.training.islandId) && IslandStudy.submission(exam).length) {
        openModal('仍有原题未作答', islandSubmission(), () => {
            finalizeExam();
            return true;
        }, '仍然提交');
    } else {
        finalizeExam();
    }
    break;
case 'correctAttempt':reviewView.prepare(v, undefined, 'correction');page='history';historyId=v;render();break;case 'viewHistory':reviewView.prepare(v);page='history';historyId=v;render();break;case 'backHistory':historyId=null;render();break;case 'exportAttempt':exportAttempt(db.attempts.find(x=>x.id===v));break;case 'reveal':await native?.reveal();break;case 'exportZIP':{let at=db.attempts.find(x=>x.id===v);if(at&&await native.exportSubmission(PaperdeskCorrections.withAttempt(db, at),submissionMD(at)))toast('完整作答 ZIP 已保存');break}case 'collectQuestion': {
    let added = false;
    if (mutateWorkspace(next => {
        const attempt = next.attempts.find(item => item.id === parts[0]);
        added = PaperdeskPapers.collectAttemptQuestion(next, attempt, Number(parts[1]), normalizeQuestion, uid);
    })) {
        toast(added ? '已加入题库 / 待整理' : '此题已在题库中');
    }
    break;
}
case 'exportMD':{let at=db.attempts.find(x=>x.id===v);download(`${at.id}_submission_v2.md`,submissionMD(at));break}case 'exportJSON':{let at=db.attempts.find(x=>x.id===v);download(`${at.id}_submission_v2.json`,JSON.stringify(PaperdeskCorrections.withAttempt(db, at),null,2),'application/json');break}case 'downloadAttachment':{let at=db.attempts.find(x=>x.id===parts[0]),file=at.attachments[+parts[1]][+parts[2]];let link=document.createElement('a');link.href=file.data;link.download=file.name;link.click();break}case 'importSolution':await importSolution(db.attempts.find(x=>x.id===v));break;case 'importReport': {
    const file = await pickFile('.json,.md,.txt', false);
    if (file) {
        const report = await file.text();
        const next = structuredClone(db);
        const attempt = next.attempts.find(item => item.id === v);
        let draftKeys = [];
        if (/\.json$/i.test(file.name)) {
            const questionIds = PaperdeskGrading.importReview(attempt, JSON.parse(report));
            draftKeys = questionIds.map(id => `grading:${attempt.id}:${id}`);
        } else {
            attempt.report = report;
        }
        if (commitWorkspaceState(next, {draftKey: draftKeys.length ? draftKeys : undefined})) {
            reviewView.acceptImported(draftKeys);
            render();
            toast('批改已保存');
        }
    }
    break;
}
case 'retrySave':if(exam){save();if(recovery)toast('已发起重试；恢复稿可在历史记录或设置导出。')}break;case 'exportRecovery':if(recovery)download('paperdesk_recovery_v3.json',JSON.stringify(recovery,null,2),'application/json');break;case 'dismissRecovery':recovery=null;try{localStorage.removeItem('paperdesk-recovery-v3')}catch{}render();break;case 'backupZIP':if(await native?.backup(recoveryDraftSnapshot()))toast('完整备份已保存');break;case 'backup': {
    download('paperdesk_backup_v3.json', JSON.stringify(workspaceSnapshotWithRecovery(), null, 2), 'application/json');
    break;
}
case 'restore': {
    await restoreWorkspaceFile();
    break;
}
case 'resetDemo': {
    resetDemoWorkspace();
    break;
}
}}catch(err){toast('操作失败：'+err.message)}});
function logEvent(type){
    if (exam?.training?.trackFocus === false) {
        return;
    }
    if(native?.onExamEvent)return;if(!exam||exam.practice||exam.stage!=='exam'||PaperdeskTiming.isPaused(exam))return;exam.events.push({type,time:new Date().toISOString()});save();if($('#eventCount'))$('#eventCount').textContent=`考试事件 ${exam.events.length} 次`;if(exam.strict)toast('考试纪律：已记录 '+type)}window.addEventListener('blur',()=>{if(!wasBlur){wasBlur=true;logEvent('窗口失焦')}});window.addEventListener('focus',()=>{wasBlur=false});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!wasBlur){wasBlur=true;logEvent('页面隐藏')}if(!document.hidden)wasBlur=false});document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement){examFull=true}else if(examFull){examFull=false;logEvent('退出全屏')}});document.addEventListener('paste',e=>{if(exam?.stage==='exam'&&exam.strict){e.preventDefault();toast('严格考试：已阻止粘贴')}},true);document.addEventListener('drop',e=>{if(exam?.stage==='exam'&&exam.strict){e.preventDefault();toast('严格考试：已阻止拖入内容')}},true);window.addEventListener('beforeunload',()=>{if(native&&exam&&transport?.latest&&(transport.pending||transport.failure)){try{const r=native.saveActiveSync(transport.latest);if(!r?.accepted)retainRecovery(transport.latest,'关闭前保存被拒绝')}catch(err){retainRecovery(transport.latest,err.message)}}else if(!native)save()});document.addEventListener('keydown', event => {
    if (!exam && (event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        if (!$('#overlay').innerHTML) {
            quickQuestionModal();
        }
        return;
    }
    if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229 && $('#overlay').innerHTML) {
        closeModal();
    }
    const questionNavigation = exam?.stage === 'exam' && !PaperdeskTiming.isPaused(exam) && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && ['ArrowLeft', 'ArrowRight'].includes(event.key);
    if (!questionNavigation) {
        return;
    }
    const editing = event.target.closest('input, textarea, select, [contenteditable="true"]');
    if (editing || event.isComposing || $('#overlay').childElementCount) {
        return;
    }
    event.preventDefault();
    const nextIndex = exam.index + (event.key === 'ArrowLeft' ? -1 : 1);
    if (nextIndex >= 0 && nextIndex < exam.questions.length && sectionAllowed(nextIndex)) {
        draftView = false;
        exam.index = nextIndex;
        save();
        render();
    }
});
if (!native) {
    initializeBrowserDrafts();
}
if(!db.active)restoreReadingSession();
let externalComposition = false;
document.addEventListener('compositionstart', () => { externalComposition = true; });
document.addEventListener('compositionend', () => { externalComposition = false; });
native?.onPrepareExternal?.(async ({exam: flushExam} = {}) => {
    if (externalComposition || modalSession || $('.topic-name-input, .folder-inline-input, .tag-picker')) {
        return {ready: false, reason: '当前正在编辑，请完成输入或关闭编辑窗口后重试'};
    }
    if (!correctionEditors.flushAll()) {
        return {ready: false, reason: '订正尚未保存成功，请先重试保存'};
    }
    reviewView?.flushDraft();
    if (flushExam && exam) {
        save();
        if (transport && !await transport.flush()) {
            return {ready: false, reason: '当前答案尚未保存成功，请先重试保存'};
        }
    }
    if (Object.keys(unsavedDrafts).length) {
        return {ready: false, reason: '当前有未保存成功的草稿，请先重试保存'};
    }
    return {ready: true};
});
native?.onWorkspaceState?.(({state, folderChange, gradingStatus}) => {
    if (folderChange && (folder === folderChange.from || folder.startsWith(folderChange.from + '/'))) {
        folder = folderChange.deleted ? folderChange.to : folderChange.to + folder.slice(folderChange.from.length);
    }
    if (gradingStatus && page === 'wheatbay' && !exam && !modalSession && !state.snapshot?.active) {
        // 批改只更新资格和余额，保留正在使用的图鉴、镜头与试铺。
        db = hydrateWorkspace(state);
        db.settings = {...defaults.settings, ...db.settings};
        libraryIndex.clear();
        PaperdeskWheatbay.refresh();
    } else {
        acceptState(state);
    }
    if (gradingStatus) {
        const messages = {done: 'AI 批改完成', partial: 'AI 批改完成，部分题目待复核', failed: 'AI 批改失败，请在历史记录中查看'};
        toast(messages[gradingStatus]);
    }
});
document.addEventListener('click', event => {
    if (exam || !native || modalSession) return;
    const link = event.target.closest('[data-zy-page]');
    if (link) {
        native.openZhiyan(link.dataset.zyPage).catch(() => toast('无法打开知研，请检查应用是否已安装'));
    } else if (event.target.closest('[data-zy-edit]')) {
        const question = qget(selected);
        PaperdeskZhiyan.edit(question, {native, openModal, esc, commit(links) {
            if (question !== qget(question.id) || exam) throw Error('题目已变化，请重新打开');
            const ok = mutateWorkspace(state => {
                const target = state.questions.find(item => item.id === question.id);
                PaperdeskLibrary.snapshot(state.questionVersions ??= {}, target);
                target.zhiyanPages = links;
                target.updatedAt = new Date().toISOString();
            });
            if (ok) fillDetail();
            return ok;
        }});
    }
});
native?.onQuestionLink?.(target => {
    if (typeof target === 'string') {
        return openQuestionInLibrary(target);
    }
    if (exam || db.active || modalSession) {
        return toast('请先完成当前操作，再打开练习');
    }
    if (target.generate) {
        PaperdeskGenerate(target.generate, {
            native, esc, openModal, toast, mdHTML, mutateWorkspace, openQuestionInLibrary,
            getState: () => db, folders: knowledgeFolderPaths,
            setCleanup: cleanup => { modalCleanup = cleanup; }
        });
        return;
    }
    if (!target.questions.length) {
        return toast('此页面已没有关联题目');
    }
    const snapshot = db;
    PaperdeskZhiyan.practice(target.questions, {esc, openModal, start(items, name) {
        const questions = items.map(item => qget(item.id));
        const linked = questions.every(question => question?.zhiyanPages?.some(link => link.id === target.page));
        if (exam || db.active || db !== snapshot || !linked) {
            throw Error('题库或场次已变化，请从知研重新打开练习');
        }
        beginExam(questions, '知研 · ' + name, 0, true, false, null);
    }});
});
function openQuestionInLibrary(id) {
    if (exam || db.active) return;
    if (modalSession) return toast('请先完成当前操作，再打开题目');
    if (!qget(id)) return toast('题目不存在或已移入回收站');
    page = 'library';
    folder = level = type = status = 'all';
    selectedTags = [];
    query = '';
    selected = id;
    listPage = Math.floor(filtered().findIndex(question => question.id === id) / 100);
    tab = '题目';
    showLibraryResults();
    render();
    $$('.qrow').find(row => row.dataset.q === id)?.scrollIntoView({block: 'nearest'});
}
if(db.active){exam=db.active;examFull=!!exam.fullRequested;persistedActive=exam.id;lastTick=Date.now();ensureTransport();if(!native&&exam.stage==='exam'&&!PaperdeskTiming.isPaused(exam)&&!exam.practice&&exam.deadline<=Date.now()){finishExam(true)}else if(!native&&exam.stage==='upload'&&exam.uploadDeadline<=Date.now()){finalizeExam()}else render()}else render();window.addEventListener('load',()=>mathTypeset($('#app')),{once:true});native?.onExamEvent?.(event=>{if(exam?.stage!=='exam')return;if(!exam.events.some(x=>x.id===event.id))exam.events.push(event);if(event.type==='退出全屏')examFull=false;if($('#eventCount'))$('#eventCount').textContent=`考试事件 ${exam.events.length} 次`;if(exam.strict)toast('考试纪律：已记录 '+event.type)});native?.onClock?.(wall=>{clockAnchor={wall,mono:performance.now()}});native?.onSaveError?.(message=>{saveStatus('error');toast('本地服务保存失败：'+message)});native?.onExamState?.(preview=>{const state=hydrateWorkspace(preview);if(exam&&(state.active?.id===exam.id||state.attempts.some(a=>a.id===exam.id)))acceptState(state)});setInterval(updateTime,1000);
if (!native || freshWorkspace) {
    save();
}
})();
