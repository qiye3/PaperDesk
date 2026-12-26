const {app,BrowserWindow,ipcMain,dialog,shell,powerMonitor,Menu,clipboard,systemPreferences}=require('electron');
const {setImmediate: nextTurn} = require('node:timers/promises');
// 单窗口由 Paperdesk 从工作区恢复，避免 AppKit 再尝试还原上次的原生窗口。
if (process.platform === 'darwin') {
 systemPreferences.registerDefaults({
  ApplePersistenceIgnoreState: true,
  NSQuitAlwaysKeepsWindows: false,
 });
}
const path=require('node:path'),fs=require('node:fs');
const {openStore}=require('./storage.cjs');
const {createExamService}=require('./exam.cjs');
const {readZip,writeZip,submissionEntries,bankEntries,paperEntries}=require('./archive.cjs');
const {encodeBackup,decodeBackup,atomicWrite,safetyBackup,validateRestorableState}=require('./backup.cjs');
const {guardedClock}=require('./clock.cjs');
const Timing = require('../shared/exam-timing.js');
const Corrections = require('../shared/corrections.js');
const {createWorkspaceApi} = require('../mcp/workspace-api.cjs');
const {startBridge} = require('../mcp/bridge.cjs');
const {createCodeRunner} = require('./code-runner.cjs');
const {catalog, createSession, setProfileReader} = require('./codex-grader.cjs');
const {createQueue} = require('./grading-queue.cjs');
const variants = require('./variants.cjs');
const zhiyan = require('./zhiyan.cjs');
zhiyan.register(app);
let variantJob;
let cancelZhiyanGeneration;
let islandJob;
let tutor;
let gradingQueue;
let questionGrader;
let gradingTimer;
let studyReports;
let examReports;
let codeRunner;
let mcpBridge;
const mcpPreparations = new Map();
let win,store,service,timer,dir,blurAt=null,lastClockJump=null,layoutTimer;const now=guardedClock(Date.now,undefined,j=>{lastClockJump=j});const lock=app.requestSingleInstanceLock();if(!lock)app.quit();
function emit(channel,data){if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send(channel,data)}
function prepareMcpWrite({exam = false} = {}) {
 if (!win || win.isDestroyed()) {
  return Promise.resolve();
 }
 return new Promise((resolve, reject) => {
  const id = require('node:crypto').randomUUID();
  const timeout = setTimeout(() => {
   mcpPreparations.delete(id);
   reject(Error('界面尚未就绪，请稍后重试 MCP 修改'));
  }, 3000);
  mcpPreparations.set(id, {resolve, reject, timeout});
  if (win.webContents.isLoadingMainFrame()) {
   win.webContents.once('did-finish-load', () => emit('pd:prepare-external', {id, exam}));
  } else {
   emit('pd:prepare-external', {id, exam});
  }
 });
}
function setExamPaused(id, paused) {
 if (paused) {
  codeRunner?.cancel();
 }
 const before = service.get()?.active;
 const fullscreen = Boolean(win?.isFullScreen());
 const state = service.setPaused(id, paused, fullscreen);
 const active = state?.active;
 if (fullscreen && active?.stage !== 'exam') {
  win.setFullScreen(false);
 } else if (active?.id === id && Timing.isPaused(before) !== Timing.isPaused(active)) {
  win?.setFullScreen(!paused && Boolean(active.pauseFullscreen));
 }
 return state;
}
function publishState(){const s=service.get();if(s.active?.stage!=='exam'&&win?.isFullScreen())win.setFullScreen(false);emit('pd:exam-state',store.preview(s))}
function advance(){try{const effective=now();if(service.tick())publishState();codeRunner?.cancelIfInactive();tutor?.check();if(lastClockJump){const j=lastClockJump;lastClockJump=null;event('系统时间变化 '+Math.round(j.skew_ms/1000)+' 秒',true)}if(service.get()?.active)emit('pd:clock',effective)}catch(err){console.error('考试状态保存失败',err);emit('pd:save-error',err.message)}}
function event(type,skipAdvance=false){try{if(!skipAdvance)advance();const prev=service.get()?.active;const entry=service.recordEvent(type);if(entry)emit('pd:exam-event',entry);else if(prev&&(service.get()?.active?.id!==prev.id||service.get()?.active?.stage!==prev.stage||service.get()?.active?.sectionIndex!==prev.sectionIndex))publishState()}catch(err){console.error('考试事件保存失败',err);emit('pd:save-error',err.message)}}
function readWindowBounds(){try{const o=JSON.parse(fs.readFileSync(path.join(dir,'window.json'),'utf8'));if(Number.isFinite(o.width)&&Number.isFinite(o.height))return {width:Math.max(900,Math.min(4000,o.width)),height:Math.max(620,Math.min(3000,o.height))};}catch{}return {width:1440,height:940}}
function rememberWindow(){clearTimeout(layoutTimer);if(!win||win.isDestroyed()||win.isFullScreen()||win.isMaximized())return;const {width,height}=win.getBounds();layoutTimer=setTimeout(()=>{try{atomicWrite(path.join(dir,'window.json'),JSON.stringify({width,height}))}catch(err){console.warn('窗口尺寸保存失败',err.message)}},250)}
function createWindow(){
 win=new BrowserWindow({...readWindowBounds(),show:false,minWidth:900,minHeight:620,title:'Paperdesk',titleBarStyle:process.platform==='darwin'?'hiddenInset':'default',backgroundColor:'#f7f8fa',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,devTools:false}});
 win.once('ready-to-show', () => {
  win.maximize();
  win.show();
  const active = service.get()?.active;
  if (active?.stage === 'exam' && !Timing.isPaused(active) && !active.practice && active.fullRequested) {
   win.setFullScreen(true);
  }
 });
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.session.setPermissionRequestHandler((_w,_p,cb)=>cb(false));
 win.webContents.on('before-input-event', (event, input) => {
  const paste = input.type === 'keyDown' && (input.meta || input.control) && !input.alt && !input.shift && input.key.toLowerCase() === 'v';
  if (paste && service.get()?.active?.stage === 'upload') {
   event.preventDefault();
   emit('pd:paste-image');
  }
 });
 // 页面焦点可能留在嵌套的农场视图中，以桌面窗口的实际焦点为准。
 win.on('focus', () => emit('pd:window-focus', true));
 win.on('blur', () => emit('pd:window-focus', false));
 win.on('blur',()=>{blurAt=now();event('窗口失焦')});win.on('focus',()=>{if(blurAt!==null){const ms=Math.max(0,now()-blurAt);blurAt=null;event('窗口恢复焦点（离开 '+Math.round(ms/1000)+' 秒）')}});win.on('resize',rememberWindow);win.on('enter-full-screen', () => emit('pd:fullscreen-state', true));
 win.on('leave-full-screen', () => {
  emit('pd:fullscreen-state', false);
  event('退出全屏');
 });win.on('close',()=>event('关闭考试窗口'));win.on('closed',()=>{win=null});
 win.loadFile(path.join(__dirname,'../renderer/index.html'));
}
function allowed(e){if(!win||e.sender!==win.webContents)throw Error('无效的请求来源')}
function handle(channel,fn){ipcMain.handle(channel,(e,...a)=>{allowed(e);return fn(...a)})}
function sync(channel,fn){ipcMain.on(channel,(e,...a)=>{try{allowed(e);e.returnValue={ok:true,value:fn(...a)}}catch(err){e.returnValue={ok:false,error:err.message}}})}
async function saveArchive(defaultPath,entries){const result=await dialog.showSaveDialog(win,{title:'保存 Paperdesk 文件包',defaultPath,filters:[{name:'ZIP 文件包',extensions:['zip']}]});if(result.canceled||!result.filePath)return false;atomicWrite(result.filePath,writeZip(entries));return true}
const safeName=s=>String(s||'paperdesk').replace(/[^\w-]/g,'_').slice(0,120);
if(lock)app.whenReady().then(async()=>{
 // 先让系统完成启动事件，再同步打开 SQLite，避免占住原生窗口恢复回调。
 await nextTurn();
 dir=path.join(app.getPath('userData'),'workspace');store=openStore(path.join(dir,'exam.sqlite'));service=createExamService(store,now);
 setProfileReader(() => service.get()?.settings?.codexDirectory);
 codeRunner = createCodeRunner(() => service.get());
 handle('pd:run-code', request => {
  advance();
  return codeRunner.run(request);
 });
 handle('pd:stop-code', () => codeRunner.cancel());
 handle('pd:pick-code-runtime', async () => {
  const result = await dialog.showOpenDialog(win, {title: '选择 Python 或 C++ 编译器', properties: ['openFile']});
  return result.canceled ? null : result.filePaths[0];
 });
 ipcMain.on('pd:external-prepared', (event, id, result) => {
  allowed(event);
  const pending = mcpPreparations.get(id);
  if (!pending) {
   return;
  }
  clearTimeout(pending.timeout);
  mcpPreparations.delete(id);
  if (result.ready) {
   pending.resolve();
  } else {
   pending.reject(Error(result.reason || '当前有未完成的编辑，请保存或关闭后重试'));
  }
 });
 // Command+M 用于编辑器数学环境；缩小窗口仍可使用窗口菜单。
 const menus = [
  ...(process.platform === 'darwin' ? [{role: 'appMenu'}] : []),
  {label: '文件', submenu: [{role: 'close'}]},
  {role: 'editMenu'},
  {role: 'viewMenu', submenu: [{role: 'togglefullscreen'}]},
  {role: 'windowMenu', submenu: [
   {role: 'minimize', accelerator: null},
   {role: 'zoom'},
   ...(process.platform === 'darwin' ? [{type: 'separator'}, {role: 'front'}] : []),
  ]},
 ];
 Menu.setApplicationMenu(Menu.buildFromTemplate(menus));
 handle('pd:dictation', () => {
  const active = service.get()?.active;
  if (!win.isFocused() || active?.stage === 'upload' || (active && Timing.isPaused(active))) {
   throw Error('请先回到可编辑的输入框');
  }
  // 使用 macOS「编辑 → 开始听写」，音频和识别结果均不经过 IPC。
  Menu.sendActionToFirstResponder('startDictation:');
 });
 handle('pd:clipboard-image', () => {
  advance();
  if (service.get()?.active?.stage !== 'upload') {
   throw Error('仅可在图片补交阶段粘贴答题图片');
  }
  const image = clipboard.readImage();
  if (image.isEmpty()) {
   return null;
  }
  const bytes = image.toPNG();
  if (bytes.length > 10 * 1024 * 1024) {
   throw Error('单个附件限制 10 MB');
  }
  return {name: '剪贴板-' + Date.now() + '.png', bytes};
 });
 // 旧版独立草稿只迁移一次；之后草稿与工作区共同备份、恢复。
 if (service.get() && !Object.hasOwn(service.get(), 'formDrafts')) {
  const drafts = {};
  const legacyDirectory = path.join(dir, 'drafts');
  if (fs.existsSync(legacyDirectory)) {
   for (const name of fs.readdirSync(legacyDirectory)) {
    if (name.endsWith('.json')) {
     const key = decodeURIComponent(name.slice(0, -5));
     drafts[key] = JSON.parse(fs.readFileSync(path.join(legacyDirectory, name), 'utf8'));
    }
   }
  }
  service.replaceFormDrafts(drafts);
 }
 sync('pd:load-form-draft', key => service.get()?.formDrafts?.[key] || null);
 sync('pd:save-form-draft', (key, draft) => {
  service.replaceFormDrafts({...service.get().formDrafts, [key]: draft});
 });
 sync('pd:delete-form-draft', key => {
  const drafts = {...service.get().formDrafts};
  delete drafts[key];
  service.replaceFormDrafts(drafts);
 });
 handle('pd:toggle-fullscreen', () => {
  const fullscreen = !win.isFullScreen();
  return new Promise(resolve => {
   win.once(fullscreen ? 'enter-full-screen' : 'leave-full-screen', () => resolve(fullscreen));
   win.setFullScreen(fullscreen);
  });
 });
 tutor = require('./tutor.cjs').createTutor(service, chunk => emit('pd:tutor-chunk', chunk));
 handle('pd:tutor', request => tutor.ask(request));
 handle('pd:cancel-tutor', () => tutor.cancel(true));
 sync('pd:preview', () => {
  service.tick();
  const state = service.get();
  return state ? store.preview(state) : null;
 });
 sync('pd:resolve-field', store.resolveField);
 sync('pd:start-exam', (...args) => {
  const result = service.startExam(...args);
  if (result.accepted) {
   cancelZhiyanGeneration();
   variantJob?.abort();
   islandJob?.abort();
   tutor.cancel();
   questionGrader.cancel();
  }
  return result;
 });
 handle('pd:island-album', (dates) => {
  if (service.get().active) {
   throw Error('考试中无法查看图鉴');
  }
  return require('./island-item.cjs').albumRecords(path.join(dir, 'island-items'), dates);
 });
 handle('pd:design-island-item', async request => {
  if (islandJob) {
   return islandJob.result;
  }
  const controller = new AbortController();
  islandJob = controller;
  try {
   const folder = path.join(dir, 'island-items');
   const isolated = app.getPath('userData') !== path.join(app.getPath('appData'), 'paperdesk');
   controller.result = require('./island-item.cjs').daily(service.get(), request, controller.signal, folder,
    isolated ? {root: ''} : {});
   return await controller.result;
  } finally {
   islandJob = null;
  }
 });
 handle('pd:generate-variants', async request => {
  if (variantJob) throw Error('已有变式任务正在运行');
  const controller = new AbortController();
  variantJob = controller;
  try {
   const state = service.get();
   const set = await variants.generate(state, request, controller.signal, () => emit('pd:variant-review'));
   if (service.get().active || controller.signal.aborted) throw Error('生成已取消');
   return set;
  } finally {
   variantJob = null;
  }
 });
 sync('pd:cancel-variants', () => {
  variantJob?.abort();
  return true;
 });
 sync('pd:correction', service.commitCorrection);
 sync('pd:preferences', service.commitPreferences);
 sync('pd:load',()=>{service.tick();return service.get()});sync('pd:save', (state, draftKey, folderChange) => {
  if (folderChange) {
   return service.commitFolderChange(state, folderChange);
  }
  if (draftKey) {
   return service.commitForm(state, draftKey);
  }
  return service.commit(state);
 });sync('pd:save-active',delta=>service.commitActive(delta));
 function transition(id,expected){const s=service.transition(id,expected);if(s.active?.stage!=='exam'&&win?.isFullScreen())win.setFullScreen(false);return s}
 sync('pd:transition',transition);sync('pd:path',()=>dir);handle('pd:save-active-async',delta=>service.commitActive(delta));handle('pd:transition-async', (id, stage) => store.preview(transition(id, stage)));handle('pd:advance-section',(id,index)=>{const s=service.transitionSection(id,index);if(s.active?.stage!=='exam'&&win?.isFullScreen())win.setFullScreen(false);return store.preview(s)});
 handle('pd:set-paused', (id, paused) => {
  return store.preview(setExamPaused(id, paused));
 });
 handle('pd:backup', async (recoveryDrafts = {}) => {
  const state = service.get();
  if (state?.active) {
   throw Error('请先完成考试');
  }
  const snapshot = {...state, formDrafts: {...state.formDrafts, ...recoveryDrafts}};
  const bytes = encodeBackup(snapshot);
  const result = await dialog.showSaveDialog(win, {
   title: '保存完整工作区备份',
   defaultPath: 'paperdesk_backup_v3.zip',
   filters: [{name: 'Paperdesk 备份', extensions: ['zip']}],
  });
  if (result.canceled || !result.filePath) {
   return false;
  }
  atomicWrite(result.filePath, bytes);
  return true;
 });
 handle('pd:restore-backup', (bytes, recoveryDrafts = {}) => {
  const state = service.get();
  if (state?.active) {
   throw Error('考试期间不能恢复工作区');
  }
  const buffer = Buffer.from(bytes);
  if (buffer.length > 288 * 1024 * 1024) {
   throw Error('备份文件过大');
  }
  const zip = buffer[0] === 0x50 && buffer[1] === 0x4b;
  const next = zip ? decodeBackup(buffer) : JSON.parse(buffer.toString('utf8'));
  validateRestorableState(next);
  const snapshot = {...state, formDrafts: {...state.formDrafts, ...recoveryDrafts}};
  const backup = safetyBackup(dir, snapshot);
  variantJob?.abort();
  islandJob?.abort();
  tutor.cancel();
  questionGrader.cancel();
  const result = service.restoreWorkspace(next);
  if (!result.accepted) {
   throw Error('恢复未完成');
  }
  return {state: service.get(), backup};
 });
 const gradeInSession = createSession(path.join(dir, 'grading-session'));
 gradingQueue = createQueue({
  run: gradeInSession,
  service,
  prepare: prepareMcpWrite,
  progress: id => emit('pd:grading-progress', id),
  publish: attempt => emit('pd:workspace-state', {state: store.preview(service.get()), gradingStatus: attempt.aiGrading.status}),
 });
 questionGrader = require('./question-grader.cjs').createQuestionGrader(service, gradeInSession);
 handle('pd:grade-question', request => questionGrader.suggest(request));
 handle('pd:cancel-question-grade', () => questionGrader.cancel());
 sync('pd:grading-models', catalog);
 sync('pd:grading-running', () => gradingQueue.running() || null);
 studyReports = require('./study-report.cjs').createReports({
  service, directory: dir, publish: () => emit('pd:study-report-updated'),
 });
 sync('pd:study-report', () => studyReports.read());
 handle('pd:retry-study-report', () => studyReports.poll(true));
 examReports = require('./exam-reports.cjs').createExamReports({
  service, directory: dir, publish: id => emit('pd:exam-report-updated', id),
 });
 sync('pd:exam-report', id => examReports.read(id));
 handle('pd:retry-exam-report', id => examReports.request(id));
 gradingTimer = setInterval(() => {
  examReports.poll();
  studyReports.poll();
  gradingQueue.poll().catch(error => console.error('保存自动批改结果失败', error.message));
 }, 1500);
 timer=setInterval(advance,500);powerMonitor.on('suspend',()=>event('系统休眠'));powerMonitor.on('resume',()=>{advance();event('系统恢复')});
 ipcMain.handle('pd:fullscreen',(e,flag)=>{allowed(e);win.setFullScreen(!!flag);return true});
 ipcMain.handle('pd:reveal',async e=>{allowed(e);return shell.openPath(dir)});
 ipcMain.handle('pd:read-zip',async(e,bytes)=>{allowed(e);const files=readZip(bytes);return Array.from(files,([name,data])=>({name,text:/\.(md|markdown|json|ya?ml|txt)$/i.test(name)?data.toString('utf8'):null,data:/\.(png|jpe?g|gif|webp)$/i.test(name)?`data:image/${/\.jpe?g$/i.test(name)?'jpeg':name.split('.').pop().toLowerCase()};base64,${data.toString('base64')}`:null}))});
 ipcMain.handle('pd:export-submission',async(e,at,markdown)=>{allowed(e);const record=service.get()?.attempts.find(a=>a.id===at.id);if(!record)throw Error('作答尚未归档');return saveArchive(`${safeName(record.id)}_submission_v2.zip`,submissionEntries(Corrections.withAttempt(service.get(),record),markdown))});
 ipcMain.handle('pd:export-bank',async(e,questions)=>{allowed(e);if(service.get()?.active)throw Error('考试期间不能导出题库');return saveArchive('paperdesk_questions_v2.zip',bankEntries(questions))});
 ipcMain.handle('pd:export-paper',async(e,paper)=>{allowed(e);if(service.get()?.active)throw Error('考试期间不能导出试卷');const p=service.get()?.papers.find(x=>x.id===paper.id);if(!p||p.sealed)throw Error('仅可导出未封存的试卷');return saveArchive(`${safeName(p.id)}_exam_v2.zip`,paperEntries(p))});
 const api = createWorkspaceApi({
  service, directory: dir, prepareWrite: prepareMcpWrite,
  onChanged: change => emit('pd:workspace-state', {...change, state: store.preview(change.state)}),
  setPaused: (id, paused) => {
   setExamPaused(id, paused);
   publishState();
  },
 });
 mcpBridge = await startBridge({directory: dir, api});
 cancelZhiyanGeneration = zhiyan.install({
  app, shell, handle, directory: dir, getState: () => service.get(), emit,
  focus() {
   if (!win) createWindow();
   if (win.isMinimized()) win.restore();
   win.show();
   win.focus();
  },
 });
 createWindow();app.on('activate',()=>{if(!win)createWindow()});
}).catch(err=>{dialog.showErrorBox('Paperdesk 启动失败',err.message);app.quit()});
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});app.on('will-quit',()=>{mcpBridge?.close();clearInterval(timer);clearTimeout(layoutTimer);store?.close()});

app.on('before-quit', () => {
 islandJob?.abort();
 clearInterval(gradingTimer);
 variantJob?.abort();
 tutor?.cancel();
 questionGrader?.cancel();
 studyReports?.stop();
 examReports?.stop();
 gradingQueue?.stop();
 codeRunner?.cancel();
});
