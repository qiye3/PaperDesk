const {contextBridge,ipcRenderer}=require('electron');
function sync(ch,...args){const r=ipcRenderer.sendSync(ch,...args);if(!r?.ok)throw Error(r?.error||'本地服务调用失败');return r.value}
contextBridge.exposeInMainWorld('paperdesk',Object.freeze({load:()=>sync('pd:load'),save:(state,draftKey,folderChange)=>sync('pd:save',state,draftKey,folderChange),saveActive:s=>ipcRenderer.invoke('pd:save-active-async',s),saveActiveSync:s=>sync('pd:save-active',s),transition:(id,stage)=>ipcRenderer.invoke('pd:transition-async',id,stage),onExamState:fn=>{ipcRenderer.on('pd:exam-state',(_event,state)=>fn(state))},advanceSection:(id,index)=>ipcRenderer.invoke('pd:advance-section',id,index),onClock:fn=>ipcRenderer.on('pd:clock',(_e,t)=>fn(t)),onSaveError:fn=>ipcRenderer.on('pd:save-error',(_event,message)=>fn(message)),onExamEvent:fn=>{ipcRenderer.on('pd:exam-event',(_event,event)=>fn(event))},loadFormDraft: key => sync('pd:load-form-draft', key),
 zhiyanSource: id => ipcRenderer.invoke('pd:zy-source', id),
 generateZhiyan: request => ipcRenderer.invoke('pd:zy-generate', request),
 cancelZhiyan: () => ipcRenderer.invoke('pd:zy-cancel'),
 searchZhiyan: query => ipcRenderer.invoke('pd:zhiyan-search', query),
 openZhiyan: id => ipcRenderer.invoke('pd:zhiyan-open', id),
 onQuestionLink: fn => {
  ipcRenderer.on('pd:open-question', (_event, id) => fn(id));
  return ipcRenderer.invoke('pd:question-ready');
 },
 startExam: (active, settings, daily, epoch) => sync('pd:start-exam', active, settings, daily, epoch),
 ...(process.platform === 'darwin' ? {dictate: () => ipcRenderer.invoke('pd:dictation')} : {}),
 preview: () => sync('pd:preview'),
 resolveField: token => sync('pd:resolve-field', token),
 saveCorrection: (metadata, content, completed, epoch) => sync('pd:correction', metadata, content, completed, epoch),
 savePreferences: (settings, epoch, daily, variants) => sync('pd:preferences', settings, epoch, daily, variants),
 saveFormDraft: (key, draft) => sync('pd:save-form-draft', key, draft),
 deleteFormDraft: key => sync('pd:delete-form-draft', key),
 toggleFullscreen: () => ipcRenderer.invoke('pd:toggle-fullscreen'),
 runCode: request => ipcRenderer.invoke('pd:run-code', request),
 stopCode: () => ipcRenderer.invoke('pd:stop-code'),
 pickCodeRuntime: () => ipcRenderer.invoke('pd:pick-code-runtime'),
 setPaused: (id, paused) => ipcRenderer.invoke('pd:set-paused', id, paused),
 clipboardImage: () => ipcRenderer.invoke('pd:clipboard-image'),
 onPasteImage: callback => ipcRenderer.on('pd:paste-image', callback),
 onWindowFocus: callback => ipcRenderer.on('pd:window-focus', (_event, focused) => callback(focused)),
 onFullscreen: callback => ipcRenderer.on('pd:fullscreen-state', (_event, fullscreen) => callback(fullscreen)),
 askTutor: request => ipcRenderer.invoke('pd:tutor', request),
 cancelTutor: () => ipcRenderer.invoke('pd:cancel-tutor'),
 onTutorChunk: callback => ipcRenderer.on('pd:tutor-chunk', (_event, chunk) => callback(chunk)),
 islandAlbum: dates => ipcRenderer.invoke('pd:island-album', dates),
 designIslandItem: request => ipcRenderer.invoke('pd:design-island-item', request),
 generateVariants: request => ipcRenderer.invoke('pd:generate-variants', request),
 cancelVariants: () => sync('pd:cancel-variants'),
 onVariantReview: callback => ipcRenderer.on('pd:variant-review', () => callback()),
 gradeQuestion: request => ipcRenderer.invoke('pd:grade-question', request),
 cancelQuestionGrade: () => ipcRenderer.invoke('pd:cancel-question-grade'),
 examReport: id => sync('pd:exam-report', id),
 retryExamReport: id => ipcRenderer.invoke('pd:retry-exam-report', id),
 onExamReport: callback => ipcRenderer.on('pd:exam-report-updated', (_, id) => callback(id)),
 studyReport: () => sync('pd:study-report'),
 retryStudyReport: () => ipcRenderer.invoke('pd:retry-study-report'),
 onStudyReport: callback => ipcRenderer.on('pd:study-report-updated', () => callback()),
 gradingModels: () => sync('pd:grading-models'),
 runningGrading: () => sync('pd:grading-running'),
 onGradingProgress: callback => ipcRenderer.on('pd:grading-progress', (_event, id) => callback(id)),
 onWorkspaceState: callback => ipcRenderer.on('pd:workspace-state', (_event, change) => callback(change)),
 onPrepareExternal: callback => ipcRenderer.on('pd:prepare-external', async (_event, request) => {
  try {
   ipcRenderer.send('pd:external-prepared', request.id, await callback(request));
  } catch (error) {
   ipcRenderer.send('pd:external-prepared', request.id, {ready: false, reason: error.message});
  }
 }),
 setFullscreen:flag=>ipcRenderer.invoke('pd:fullscreen',!!flag),exportBank:questions=>ipcRenderer.invoke('pd:export-bank',questions),exportPaper:paper=>ipcRenderer.invoke('pd:export-paper',paper),workspace:()=>sync('pd:path'),reveal:()=>ipcRenderer.invoke('pd:reveal'),backup:recoveryDrafts=>ipcRenderer.invoke('pd:backup',recoveryDrafts),restoreBackup:(bytes,recoveryDrafts)=>ipcRenderer.invoke('pd:restore-backup',bytes,recoveryDrafts),readZip:bytes=>ipcRenderer.invoke('pd:read-zip',bytes),exportSubmission:(attempt,markdown)=>ipcRenderer.invoke('pd:export-submission',attempt,markdown)}));
