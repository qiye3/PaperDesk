// Main-process authority for exam lifecycle. Inject clock in tests.
const {validateState}=require('./storage.cjs');
const Corrections = require('../shared/corrections.js');
const Behavior = require('./behavior.cjs');
const copy=structuredClone;
const Sections=require('../shared/sections.js');
const FormDrafts = require('../shared/form-drafts.js');
const Timing = require('../shared/exam-timing.js');
const PaperOrder = require('../shared/paper-order.js');
const Tutor = require('../shared/tutor.js');
const Training = require('../shared/training.js');
const Coding = require('../shared/coding.js');
function createExamService(store,clock=Date.now,random=Math.random){
 let state=store.load();
 const sessionId = require('node:crypto').randomUUID();
 let version = 0;
 const getVersion = () => sessionId + ':' + version;
 const get=()=>state;
 function persist(next){store.save(next);state=next;version++;return state}
 function persistActive(next){store.saveActive?store.saveActive(next):store.save(next);state=next;version++;return state}
 // 切换阶段时只会修改本次作答，以及归档时追加的历史记录。
 function examSnapshot() {
  return {...state, active: copy(state.active), attempts: state.attempts.slice()};
 }
 function persistExam(next) {
  store.save(next, state);
  state = next;
  version++;
  return state;
 }
 function archive(workspace, now) {
  const attempt = workspace.active;
  Training.gradeCalculations(attempt);
  if (attempt.behavior) {
   attempt.behavior.rows.length = attempt.questions.length;
  }
  if (attempt.training?.autoGrade && (attempt.training.kind === 'variant'
      || (!attempt.practice && ['mock', 'rush'].includes(attempt.training.kind)))) {
   const {model, effort} = attempt.training.autoGrade;
   attempt.aiGrading = {id: require('node:crypto').randomUUID(), status: 'queued', model, effort};
  }
  attempt.stage = 'done';
  attempt.finishTime = new Date(now).toISOString();
  attempt.report ||= '';
  workspace.attempts.push(attempt);
  workspace.active = null;
  return workspace;
 }
 function submit(workspace, now, auto) {
  const attempt = workspace.active;
  const at = auto ? attempt.deadline : now;
  Behavior.select(attempt, at, 'submit');
  Sections.finish(attempt, at, auto ? 'timeout' : 'submitted');
  attempt.elapsed = Timing.elapsed(attempt, at);
  attempt.submitTime = new Date(at).toISOString();
  attempt.autoSubmit = auto;
  if (attempt.modes.some(mode => mode === 'mixed' || mode === 'paper')) {
   attempt.stage = 'upload';
   attempt.uploadDeadline = at + attempt.uploadMinutes * 60000;
   if (attempt.uploadDeadline <= now) {
    archive(workspace, attempt.uploadDeadline);
   }
  } else {
   archive(workspace, at);
  }
  return workspace;
 }
 function tick(now = clock()) {
  const attempt = state?.active;
  if (!attempt || (attempt.stage === 'exam' && Timing.isPaused(attempt))) {
   return false;
  }
  if (attempt.stage === 'exam' && Sections.active(attempt) && now >= attempt.sectionDeadline) {
   const next = examSnapshot();
   while (next.active?.stage === 'exam' && now >= next.active.sectionDeadline) {
    const at = next.active.sectionDeadline;
    if (!Sections.advance(next.active, at, 'timeout')) {
     persistExam(submit(next, now, true));
     return true;
    }
    Behavior.select(next.active, at, 'timeout');
   }
   persistActive(next);
   return true;
  }
  if (attempt.stage === 'exam' && !attempt.practice && now >= attempt.deadline) {
   persistExam(submit(examSnapshot(), now, true));
   return true;
  }
  if (attempt.stage === 'upload' && now >= attempt.uploadDeadline) {
   persistExam(archive(examSnapshot(), attempt.uploadDeadline));
   return true;
  }
  return false;
 }
 function startExam(active, settings, dailyQuestions, mcpEpoch) {
  if (!state || state.active || !active) {
   throw Error('考试状态已变化，请重新打开工作区');
  }
  const incoming = {...state, active: copy(active), settings: copy(settings), mcpEpoch};
  if (active.dailyDate) {
   incoming.dailyQuestions = copy(dailyQuestions);
  }
  const result = commit(incoming, false, false, true);
  if (result.accepted) {
   return {accepted: true, state: {active: state.active}};
  }
  return result;
 }
 function commit(incoming, trustedActive = false, replaceDrafts = false, starting = false) {
  // 草稿由主进程单独提交，普通界面快照不能覆盖更新的草稿。
  if (!replaceDrafts && state?.formDrafts !== undefined) {
   incoming = {...incoming, formDrafts: state.formDrafts};
  }
  if (!trustedActive) {
   validateState(incoming);
   if ((incoming.mcpEpoch || 0) !== (state?.mcpEpoch || 0)) {
    return {accepted: false, state, reason: '工作区已由 MCP 更新，请基于最新内容重试'};
   }
  }
  const now = clock();
  if (tick(now)) {
   return {accepted: false, state};
  }
  const current = state?.active;
  const proposal = incoming.active;
  if (current) {
   const changedSection = current.stage === 'exam' && Sections.active(current) && current.sectionIndex !== proposal?.sectionIndex;
   if (Timing.isPaused(current) || !proposal || current.id !== proposal.id || current.stage !== proposal.stage || changedSection) {
    return {accepted: false, state};
   }
   if (Number.isSafeInteger(proposal.revision) && proposal.revision <= (current.revision || 0)) {
    return {accepted: true, revision: current.revision || 0};
   }
   const next = {...state, active: {...current}};
   const attempt = next.active;
   const speedRound = current.training?.kind === 'calc';
   if (speedRound && proposal.answers.length > current.questions.length) {
    // 保存可能跨过多个尚未确认的版本，按题号补齐题目，忽略客户端传入的题干。
    attempt.questions = current.questions.slice();
    attempt.attachments = current.attachments.slice();
    while (attempt.questions.length < proposal.answers.length) {
     attempt.questions.push(Training.calculation(current.training, attempt.questions.length));
     attempt.attachments.push([]);
    }
   }
   const count = attempt.questions.length;
   if (current.stage === 'exam') {
    for (const field of ['answers', 'modes', 'marks', 'times']) {
     if (!Array.isArray(proposal[field]) || proposal[field].length !== count) {
      throw Error('作答数组不完整');
     }
    }
    const updateAllowed = (field, transform) => proposal[field].map((value, index) => Sections.allowed(current, index) ? transform(value, index) : current[field][index]);
    attempt.answers = updateAllowed('answers', String);
    attempt.modes = speedRound ? Array(count).fill('electronic') : updateAllowed('modes', mode => ['electronic', 'paper', 'mixed'].includes(mode) ? mode : 'electronic');
    attempt.marks = updateAllowed('marks', Boolean);
    attempt.times = updateAllowed('times', (time, index) => Math.max(current.times[index] || 0, Math.min(Math.max(0, Number(time) || 0), Timing.elapsed(current, now))));
    attempt.index = Math.max(0, Math.min(count - 1, Math.trunc(Number(proposal.index) || 0)));
    if (!Sections.allowed(current, attempt.index)) {
     attempt.index = current.index;
    }
    attempt.drafts = current.drafts || Array(count).fill('');
    if (Array.isArray(proposal.drafts) && proposal.drafts.length === count) {
     attempt.drafts = updateAllowed('drafts', String);
    }
    if (proposal.codeAnswers !== undefined) {
     if (!Array.isArray(proposal.codeAnswers) || proposal.codeAnswers.length !== count) {
      throw Error('代码作答数组不完整');
     }
     attempt.codeAnswers = proposal.codeAnswers.map((answer, index) => {
      if (!Sections.allowed(current, index)) {
       return current.codeAnswers[index];
      }
      if (current.questions[index].type !== '代码题') {
       return null;
      }
      Coding.validateAnswer(answer);
      return copy(answer);
     });
    }
    Behavior.update(current, attempt, now);
   } else if (current.stage === 'upload') {
    if (!Array.isArray(proposal.attachments) || proposal.attachments.length !== count) {
     throw Error('附件数组不完整');
    }
    attempt.attachments = proposal.attachments.map((files, index) => {
     if (!Array.isArray(files)) {
      throw Error('附件结构错误');
     }
     return current.modes[index] === 'electronic' ? current.attachments[index] : files;
    });
   }
   if (Number.isSafeInteger(proposal.revision) && proposal.revision > 0) {
    attempt.revision = proposal.revision;
   }
   persistActive(next);
   return {accepted: true, revision: attempt.revision || 0};
  }
  if (proposal) {
   if (state?.attempts.some(attempt => attempt.id === proposal.id)) {
    return {accepted: false, state};
   }
   if (proposal.stage !== 'exam' || !proposal.questions.length) {
    throw Error('无效的考试开始请求');
   }
   const next = starting ? incoming : copy(incoming);
   const attempt = next.active;
   const paper = !attempt.practice && next.papers.find(item => item.id === attempt.paperId);
   if (paper) {
    attempt.questionOrder = PaperOrder.validate(paper.questionOrder);
    attempt.questions = PaperOrder.prepare(paper, next.questions, random);
    attempt.sectionTiming = copy(paper.sectionTiming || []);
    attempt.minutes = paper.minutes;
   }
   const count = attempt.questions.length;
   attempt.pausedAt = null;
   attempt.pausedMilliseconds = 0;
   attempt.sectionPausedMilliseconds = 0;
   attempt.start = now;
   attempt.deadline = attempt.practice ? null : now + Math.max(1, Math.min(1440, Number(attempt.minutes) || 1)) * 60000;
   if (Tutor.allowed(attempt)) attempt.tutorTracked = true;
   attempt.uploadMinutes = Math.max(1, Math.min(60, Number(next.settings?.uploadMinutes) || 5));
   attempt.answers = Array(count).fill('');
   Coding.initialize(attempt);
   attempt.drafts = Array(count).fill('');
   attempt.modes = Array(count).fill(attempt.training?.defaultMode || 'electronic');
   attempt.marks = Array(count).fill(false);
   attempt.times = Array(count).fill(0);
   attempt.attachments = Array.from({length: count}, () => []);
   attempt.events = [];
   attempt.revision = 0;
   attempt.index = 0;
   attempt.elapsed = 0;
   Sections.initialize(attempt, now);
   Behavior.initialize(attempt);
   if (starting) {
    persistExam(next);
   } else {
    persist(next);
   }
   return {accepted: true, state};
  }
  persist(copy(incoming));
  return {accepted: true};
 }
 // 仅更新当前作答或一条归档记录，保留作答版本和人工评分。
 function appendTutor({attemptId, review, index}, entry) {
  const source = review ? state.attempts.find(a => a.id === attemptId) : state.active;
  const tutoring = {...source.tutoring};
  const rows = [...(tutoring[index] || []), entry];
  tutoring[index] = rows;
  const updated = {...source, tutoring};
  if (review) {
   persistExam({...state, attempts: state.attempts.map(a => a === source ? updated : a)});
  } else {
   persistActive({...state, active: updated});
  }
  return rows;
 }
 function commitActive(delta) {
  if (!state?.active || delta.id !== state.active.id) {
   return {accepted: false, state};
  }
  const active = {...state.active, ...delta};
  if (!Object.hasOwn(delta, 'revision')) {
   delete active.revision;
  }
  return commit({...state, active}, true);
 }
 function recordEvent(type) {
  const now = clock();
  if (tick(now) || !state?.active || state.active.practice || state.active.stage !== 'exam' || Timing.isPaused(state.active)) {
   return null;
  }
  if (state.active.training?.trackFocus === false && /窗口失焦|窗口恢复焦点|退出全屏/.test(type)) {
   return null;
  }
  const event = {id: require('node:crypto').randomUUID(), type: String(type), time: new Date(now).toISOString()};
  const next = {...state, active: {...state.active, events: [...(state.active.events || []), event]}};
  persistActive(next);
  return event;
 }
 function transitionSection(id, expected) {
  const now = clock();
  tick(now);
  const attempt = state?.active;
  if (!attempt || attempt.id !== id || attempt.stage !== 'exam' || Timing.isPaused(attempt) || !Sections.active(attempt) || attempt.sectionIndex !== expected) {
   return state;
  }
  const next = examSnapshot();
  if (Sections.advance(next.active, now, 'manual')) {
   Behavior.select(next.active, now);
   return persistActive(next);
  }
  return persistExam(submit(next, now, false));
 }
 function transition(id, expected) {
  const now = clock();
  tick(now);
  const attempt = state?.active;
  if (!attempt || attempt.id !== id || attempt.stage !== expected || Timing.isPaused(attempt)) {
   return state;
  }
  const next = examSnapshot();
  return persistExam(expected === 'exam' ? submit(next, now, false) : archive(next, now));
 }
 function setPaused(id, paused, fullscreen = false) {
  const now = clock();
  tick(now);
  const current = state?.active;
  if (!current || current.id !== id || current.stage !== 'exam' || Timing.isPaused(current) === paused) {
   return state;
  }
  const next = {...state, active: copy(current)};
  if (paused) {
   if (current.training?.allowPause === false) {
    throw Error('本场训练禁止暂停');
   }
   next.active.pauseFullscreen = fullscreen;
  }
  Timing.setPaused(next.active, paused, now);
  next.active.events.push({id: require('node:crypto').randomUUID(), type: paused ? '暂停考试' : '继续考试', time: new Date(now).toISOString()});
  return persistActive(next);
 }
 // V1 in-progress attempts did not freeze the upload interval; migrate that property without altering their deadline.
 if(state?.active&&!state.active.uploadMinutes){const s=copy(state);s.active.uploadMinutes=Math.max(1,Math.min(60,Number(s.settings?.uploadMinutes)||5));persist(s)}tick();
 function commitPreferences(settings, epoch, dailyQuestions, variantSets) {
  if (!state || state.active || (state.mcpEpoch || 0) !== (epoch || 0)) {
   throw Error('工作区已变化，请刷新后再保存设置');
  }
  const next = {...state, settings};
  if (variantSets !== undefined) {
   next.variantSets = variantSets;
  }
  if (dailyQuestions !== undefined) {
   next.dailyQuestions = dailyQuestions;
  }
  validateState(next);
  store.savePreferences(next);
  state = next;
  version++;
  return true;
 }
 function commitCorrection(metadata, content, completed, epoch) {
  if (!state || state.active || (state.mcpEpoch || 0) !== (epoch || 0)) {
   throw Error('工作区已变化，请刷新后再保存订正');
  }
  // 只复制将修改的记录，写入失败时原记录和草稿仍可恢复。
  const corrections = (state.corrections || []).map(item => item.id === metadata.id ? {...item} : item);
  const next = {...state, corrections, formDrafts: {...state.formDrafts}};
  const record = Corrections.save(next, metadata, content, completed);
  delete next.formDrafts[record.id];
  persistExam(next);
  return record.updatedAt;
 }
 function commitForm(incoming, draftKey) {
  if (state?.active || incoming.active) {
   throw Error('考试期间不能保存题库或试卷表单');
  }
  const drafts = {...state?.formDrafts};
  for (const key of Array.isArray(draftKey) ? draftKey : [draftKey]) {
   delete drafts[key];
  }
  // 正式内容与草稿消费由同一个 SQLite 事务提交。
  return commit({...incoming, formDrafts: drafts}, false, true);
 }
 function replaceFormDrafts(drafts) {
  store.saveFormDrafts(drafts);
  state = {...state, formDrafts: copy(drafts)};
  version++;
 }
 function commitFolderChange(incoming, change) {
  if (state?.active || incoming.active) {
   throw Error('考试期间不能调整知识目录');
  }
  // 使用主进程最新草稿，与目录变更一次提交，避免界面旧快照覆盖新编辑。
  const drafts = FormDrafts.remapFolders(state.formDrafts || {}, change);
  return commit({...incoming, formDrafts: drafts}, false, true);
 }
 function restoreWorkspace(next) {
  const restored = {...next, formDrafts: next.formDrafts || {}};
  // 备份中的待办不能替用户发起新的云端请求。
  for (const attempt of restored.attempts) {
   if (attempt.aiGrading?.status === 'queued') {
    attempt.aiGrading = {...attempt.aiGrading, status: 'failed', message: '备份中的任务需手动重试'};
   }
  }
  if (state?.mcpEpoch !== undefined) {
   restored.mcpEpoch = state.mcpEpoch;
  } else {
   delete restored.mcpEpoch;
  }
  return commit(restored, false, true);
 }
 function commitExternal(change, expectedVersion) {
  if (state?.active) {
   throw Error('存在进行中的作答，完成后才能通过 MCP 修改工作区');
  }
  if (expectedVersion !== getVersion()) {
   throw Error('VERSION_CONFLICT: 工作区已变化，请重新读取 version 后重试');
  }
  const next = copy(state);
  const result = change(next);
  next.mcpEpoch = (state.mcpEpoch || 0) + 1;
  validateState(next);
  persist(next);
  return result;
 }
 return {get,appendTutor,startExam,commitCorrection,commitPreferences,getVersion,commitExternal,commit,commitActive,setPaused,transition,transitionSection,tick,recordEvent,replaceFormDrafts,restoreWorkspace,commitForm,commitFolderChange};
}
module.exports={createExamService};
