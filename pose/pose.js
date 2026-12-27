/* ==========================================================================
   姿势工坊 —— 交互层
   · 3D 姿势编辑（pose-viewer.js：three.js 人偶 / FK·IK / OpenPose·深度·法线导出）
   · Shisei 姿势图库（286 套无脸素体线稿，5 机位，中英日名称与英文描述）
   · IMGPrompt 词库（5040 条中英双语词条 + 本地词库 JSON 导入）
   · 提示词生成（PoseRef 构图描述模板）：复制提示词 / 复制标签串 / 插入主提示词
   ========================================================================== */
import { PoseViewer } from './pose-viewer.js';

const POSE = window.AITAG_POSE || { bones: [], groups: [], presets: [], cameras: [], aspects: [] };
const SHISEI = window.AITAG_SHISEI || { angles: ['front', 'diag', 'side', 'above', 'below'], series: {}, poses: [] };
const IMGPROMPT = window.AITAG_IMGPROMPT || [];

const LS_KEY = 'aitag01.pose.v1';
const IMG_LIB_KEY = 'aitag01.pose.imglib';
const IMG_LIB_MAX = 2 * 1024 * 1024;
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

/* ---------------- 文案映射 ---------------- */

const GROUP_ZH = { standing: '站立', gesture: '手势', action: '动作', sitting: '坐卧' };
const PRESET_ZH = {
  tPose: 'T 字站姿', standing: '自然站立', handsOnHips: '双手叉腰', armsCrossed: '抱臂',
  handsBehindBack: '双手背后', modelPose: '模特站姿', lookingBack: '回眸',
  peaceSign: '比耶', waving: '挥手', pointing: '指向', thinking: '思考', salute: '敬礼',
  cheering: '举手欢呼', handsBehindHead: '双手抱头',
  walking: '行走', running: '奔跑', jumping: '跳跃', fightingPose: '战斗架势',
  sitting: '坐姿', kneeHug: '抱膝坐', kneeling: '单膝跪地', seiza: '正坐', crouching: '蹲下', lyingDown: '仰卧',
};
const ANGLE_ZH = { front: '正面', diag: '斜前', side: '侧面', above: '俯视', below: '仰视' };
const BG_LABEL = { light: '浅灰', white: '白', dark: '深色' };

const BASE_EN = 'Use the attached 3D reference image only as a reference for the pose, body orientation, camera angle, framing, and composition.\n\n' +
  "Do not reproduce the mannequin's character design, face, clothing, colors, or materials. Use only its pose and composition information.";
const BASE_ZH = '请仅将附带的 3D 参考图作为姿势、身体朝向、相机角度、取景与构图的参考。\n\n' +
  '不要复刻人偶的角色设计、面部、服装、颜色或材质，只参考其中的姿势与构图信息。';

/* ---------------- 小工具 ---------------- */

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round1 = (v) => Math.round(v * 10) / 10 || 0;

function toast(msg, type) {
  const wrap = $('#toast-wrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.textContent = msg;
  while (wrap.children.length >= 3) wrap.removeChild(wrap.firstChild);
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s, transform .25s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 260);
  }, 1500);
}

function copyText(text, label) {
  text = text == null ? '' : String(text);
  if (!text.trim()) { toast('内容是空的', 'warn'); return; }
  const done = () => toast((label || '已复制') + ' · ' + text.length + ' 字符', 'ok');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else fallback();
  function fallback() {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      done();
    } catch (e) { toast('复制失败，请手动选择文本', 'err'); }
  }
}

function downloadUrl(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
function downloadBlob(blob, filename) {
  const u = URL.createObjectURL(blob);
  downloadUrl(u, filename);
  setTimeout(() => URL.revokeObjectURL(u), 1500);
}
function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

/* ---------------- 数据索引 ---------------- */

const PRESET_BY_ID = {};
POSE.presets.forEach((p) => { PRESET_BY_ID[p.id] = p; });
const BONE_BY_ID = {};
POSE.bones.forEach((b) => { BONE_BY_ID[b.id] = b; });
const ASPECT_BY_ID = {};
POSE.aspects.forEach((a) => { ASPECT_BY_ID[a.id] = a; });
const SHISEI_BY_ID = {};
SHISEI.poses.forEach((p) => { SHISEI_BY_ID[p[0]] = p; });

function shiseiImgUrl(p, angleIdx) {
  const a = SHISEI.angles[angleIdx];
  return './pose/shisei/w600/' + p[1] + '_' + p[0] + '_' + a + '.webp';
}
function shiseiThumbUrl(p) {
  const idx = Math.max(0, p[8].indexOf(1));
  return './pose/shisei/w300/' + p[1] + '_' + p[0] + '_' + SHISEI.angles[idx] + '.webp';
}
function shiseiPromptEn(p) {
  return (p[5] || '') + (p[7] ? ': ' + p[7] : '');
}

/* ---------------- 状态 ---------------- */

function camFromPreset(id) {
  const c = POSE.cameras.filter((x) => x.id === id)[0] || POSE.cameras[0];
  if (!c) return { az: 35, el: 3, dist: 3.4, targetY: 0.95, fov: 45 };
  const dx = c.pos[0] - c.target[0], dy = c.pos[1] - c.target[1], dz = c.pos[2] - c.target[2];
  return {
    az: Math.atan2(dx, dz) * RAD,
    el: Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)) * RAD,
    dist: Math.sqrt(dx * dx + dy * dy + dz * dz),
    targetY: c.target[1],
    fov: 45,
  };
}

function presetPose(id) {
  const pr = PRESET_BY_ID[id] || POSE.presets[0];
  if (!pr) return { bones: {}, root: [0, 0, 0], yaw: 0 };
  const bones = {};
  POSE.bones.forEach((b) => { bones[b.id] = (pr.bones[b.id] || [0, 0, 0]).slice(); });
  return { bones: bones, root: (pr.root || [0, 0, 0]).slice(), yaw: 0 };
}

const DEFAULT_ASPECT = ASPECT_BY_ID['3:4'] || POSE.aspects[0] || { id: '3:4', w: 768, h: 1024 };

const S = {
  lang: 'en',
  presetId: 'standing',
  shisei: null,
  note: '',
  extra: [],
  aspect: DEFAULT_ASPECT.id,
  aspectPx: { w: DEFAULT_ASPECT.w, h: DEFAULT_ASPECT.h },
  bg: 'light',
  grid: true,
  camPreset: 'threeQuarter',
  cam: camFromPreset('threeQuarter'),
  pose: presetPose('standing'),
  selectedBone: null,
  ip: { object: '人物', attr: '', query: '' },
  lib: { series: 'all', query: '', adult: false, list: [] },
};
let localTags = [];

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.lang === 'en' || d.lang === 'zh') S.lang = d.lang;
    if (typeof d.presetId === 'string' && PRESET_BY_ID[d.presetId]) S.presetId = d.presetId;
    if (typeof d.shisei === 'string' && SHISEI_BY_ID[d.shisei]) S.shisei = d.shisei;
    if (typeof d.note === 'string') S.note = d.note;
    if (Array.isArray(d.extra)) S.extra = d.extra.filter((x) => typeof x === 'string').slice(0, 80);
    if (d.aspect && ASPECT_BY_ID[d.aspect]) { S.aspect = d.aspect; S.aspectPx = { w: ASPECT_BY_ID[d.aspect].w, h: ASPECT_BY_ID[d.aspect].h }; }
    if (d.bg === 'light' || d.bg === 'white' || d.bg === 'dark') S.bg = d.bg;
    if (typeof d.grid === 'boolean') S.grid = d.grid;
    if (d.pose && d.pose.bones) S.pose = { bones: Object.assign(presetPose(S.presetId).bones, d.pose.bones), root: d.pose.root || [0, 0, 0], yaw: +d.pose.yaw || 0 };
    if (d.cam && typeof d.cam.az === 'number') S.cam = Object.assign(S.cam, d.cam);
    if (typeof d.camPreset === 'string') S.camPreset = d.camPreset;
    if (typeof d.selectedBone === 'string' && BONE_BY_ID[d.selectedBone]) S.selectedBone = d.selectedBone;
    if (d.ip && typeof d.ip.object === 'string') S.ip = Object.assign(S.ip, d.ip);
  } catch (e) { /* 忽略损坏的本地状态 */ }
}

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const pose = viewer ? viewer.getPose() : S.pose;
      localStorage.setItem(LS_KEY, JSON.stringify({
        lang: S.lang, presetId: S.presetId, shisei: S.shisei, note: S.note, extra: S.extra,
        aspect: S.aspect, bg: S.bg, grid: S.grid, camPreset: S.camPreset, pose: pose, cam: S.cam,
        selectedBone: S.selectedBone, ip: S.ip,
      }));
    } catch (e) { /* 隐私模式忽略 */ }
  }, 180);
}

loadState();

/* ---------------- 提示词：构图描述（源自 PoseRef composition.ts） ---------------- */

function describeView(az) {
  const abs = Math.abs(az);
  const sideEn = az >= 0 ? 'left' : 'right';
  const sideZh = az >= 0 ? '左' : '右';
  if (abs < 22.5) return { en: 'front view', zh: '正面' };
  if (abs < 67.5) return { en: 'three-quarter front view from the character\u2019s ' + sideEn, zh: sideZh + '前方斜侧' };
  if (abs < 112.5) return { en: sideEn + ' side view', zh: sideZh + '侧面' };
  if (abs < 157.5) return { en: 'three-quarter back view from the character\u2019s ' + sideEn, zh: sideZh + '后方斜侧' };
  return { en: 'back view', zh: '背面' };
}
function describeAngle(el) {
  if (el > 55) return { en: 'overhead view', zh: '顶视（俯视）' };
  if (el > 20) return { en: 'high angle', zh: '高机位（俯拍）' };
  if (el < -35) return { en: 'extreme low angle', zh: '极低机位（仰拍）' };
  if (el < -8) return { en: 'low angle', zh: '低机位（仰拍）' };
  return { en: 'eye level', zh: '平视' };
}
function describeLens(fov) {
  if (fov <= 28) return { en: 'telephoto lens', zh: '长焦镜头' };
  if (fov <= 60) return { en: 'standard lens', zh: '标准镜头' };
  if (fov <= 90) return { en: 'wide-angle lens', zh: '广角镜头' };
  return { en: 'ultra wide-angle lens', zh: '超广角镜头' };
}

function describeComposition() {
  const cam = S.cam;
  const azR = cam.az * DEG, elR = cam.el * DEG;
  const dx = cam.dist * Math.cos(elR) * Math.sin(azR);
  const dy = cam.dist * Math.sin(elR);
  const dz = cam.dist * Math.cos(elR) * Math.cos(azR);
  const yaw = -(S.pose.yaw || 0) * DEG;
  const localX = dx * Math.cos(yaw) + dz * Math.sin(yaw);
  const localZ = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const azimuth = Math.atan2(localX, localZ) * RAD;
  const elevation = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)) * RAD;
  return {
    view: describeView(azimuth),
    angle: describeAngle(elevation),
    lens: describeLens(cam.fov),
    fov: Math.round(cam.fov),
    azimuth: round1(azimuth),
    elevation: round1(elevation),
  };
}

/* ---------------- 提示词生成 ---------------- */

function currentPoseInfo() {
  if (S.shisei && SHISEI_BY_ID[S.shisei]) {
    const p = SHISEI_BY_ID[S.shisei];
    return { en: p[5], zh: p[4], descEn: p[7], shisei: p };
  }
  const pr = PRESET_BY_ID[S.presetId];
  if (pr) return { en: pr.labelEn, zh: PRESET_ZH[pr.id] || pr.labelEn, descEn: '', preset: pr };
  return { en: 'Custom pose', zh: '自定义姿势', descEn: '' };
}

function buildPrompt() {
  const comp = describeComposition();
  const info = currentPoseInfo();
  const note = S.note.trim();
  const extra = S.extra.join(', ');
  if (S.lang === 'en') {
    let poseTxt = info.en;
    if (info.descEn) poseTxt += ', ' + info.descEn;
    if (note) poseTxt += ', ' + note;
    const detail = '[Composition] Pose: ' + poseTxt +
      ' / Camera: ' + comp.view.en + ', ' + comp.angle.en + ' (FOV ' + comp.fov + '\u00b0, ' + comp.lens.en + ')' +
      ' / Aspect ratio: ' + S.aspect;
    return BASE_EN + '\n\n' + detail + (extra ? '\n\n' + extra : '');
  }
  let poseTxtZh = info.zh + (info.shisei && info.shisei[3] ? '（' + info.shisei[3] + '）' : '');
  if (note) poseTxtZh += '，' + note;
  const detailZh = '【构图信息】姿势：' + poseTxtZh +
    ' / 相机：' + comp.view.zh + '·' + comp.angle.zh + '（FOV ' + comp.fov + '\u00b0·' + comp.lens.zh + '）' +
    ' / 画幅比例：' + S.aspect;
  return BASE_ZH + '\n\n' + detailZh + (extra ? '\n\n补充词：' + extra : '');
}

/** 可直接贴进标签式提示词（NovelAI / SD）的短词串 */
function buildTagLine() {
  const comp = describeComposition();
  const info = currentPoseInfo();
  const parts = [];
  if (info.shisei) parts.push(info.shisei[5]);
  else if (info.en) parts.push(info.en);
  parts.push(comp.view.en, comp.angle.en, comp.lens.en);
  const note = S.note.trim();
  if (note) parts.push(note);
  S.extra.forEach((t) => parts.push(t));
  const seen = {};
  return parts.filter((x) => {
    const k = String(x).toLowerCase().trim();
    if (!k || seen[k]) return false;
    seen[k] = 1;
    return true;
  }).join(', ');
}

function updatePrompt() {
  const ta = $('#pose-prompt');
  if (!ta) return;
  const text = buildPrompt();
  ta.value = text;
  const tags = buildTagLine();
  const meta = $('#pose-prompt-meta');
  if (meta) meta.textContent = '提示词 ' + text.length + ' 字符 · 标签串 ' + tags.length + ' 字符';
  const src = $('#pose-prompt-src');
  if (src) src.textContent = S.shisei && SHISEI_BY_ID[S.shisei] ? ('Shisei · ' + S.shisei) : ('预设 · ' + (PRESET_ZH[S.presetId] || '自定义'));
}

/* ---------------- 弹窗 / 面板开关 ---------------- */

let viewer = null;
let viewerFailed = false;
let modal, stageObs = null;

function ensureViewer() {
  if (viewer || viewerFailed) return viewer;
  const canvas = $('#pose-canvas');
  try {
    viewer = new PoseViewer(canvas, {
      bones: POSE.bones,
      onPoseChange: (p) => {
        S.pose = p;
        syncJointUI();
        updatePrompt();
        save();
      },
      onSelect: (id) => {
        S.selectedBone = id;
        syncJointUI();
        save();
      },
      onCameraChange: (c) => {
        S.cam = { az: c.az, el: c.el, dist: c.dist, targetY: c.targetY, fov: c.fov };
        const fo = $('#pose-fov');
        if (fo) fo.value = Math.round(c.fov);
        const fout = $('#pose-fov-out');
        if (fout) fout.textContent = Math.round(c.fov) + '\u00b0';
        updatePrompt();
        save();
      },
      onHistory: (u, r) => syncHistory(u, r),
    });
    if (!viewer.renderer) throw new Error('webgl unavailable');
    viewer.setBackground(S.bg);
    viewer.setGrid(S.grid);
    viewer.setPose(S.pose, true);
    viewer.setAspect(S.aspectPx.w, S.aspectPx.h);
    if (S.selectedBone) viewer.select(S.selectedBone);
    viewer.setCamera(S.cam);
  } catch (e) {
    viewer = null;
    viewerFailed = true;
    if (canvas) canvas.hidden = true;
    const fb = $('#pose-fallback');
    if (fb) fb.hidden = false;
  }
  return viewer;
}

function fitStage() {
  if (!viewer) return;
  const stage = $('#pose-stage');
  if (!stage) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w < 20 || h < 20) return;
  viewer.fit(w, h);
}

function syncHistory(u, r) {
  const bu = $('#pose-undo'), br = $('#pose-redo');
  if (bu) bu.disabled = !u;
  if (br) br.disabled = !r;
}

function openPose() {
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('pose-open');
  ensureViewer();
  requestAnimationFrame(() => {
    fitStage();
    viewer && viewer.render();
  });
  updatePrompt();
  syncJointUI();
  save();
}

function closePose() {
  closeShisei();
  hideIpPreview();
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('pose-open');
}

/* ---------------- 预设 ---------------- */

function renderPresets() {
  const box = $('#pose-presets');
  if (!box) return;
  let html = '';
  POSE.groups.forEach((g) => {
    const items = POSE.presets.filter((p) => p.group === g.id);
    if (!items.length) return;
    html += '<div class="preset-group"><h4>' + esc(GROUP_ZH[g.id] || g.label) + '</h4><div class="preset-items">' +
      items.map((p) => '<button class="preset-item' + (p.id === S.presetId && !S.shisei ? ' on' : '') +
        '" data-preset="' + esc(p.id) + '">' + esc(PRESET_ZH[p.id] || p.label) +
        '<small>' + esc(p.labelEn) + '</small></button>').join('') + '</div></div>';
  });
  box.innerHTML = html;
  const c = $('#pose-preset-count');
  if (c) c.textContent = POSE.presets.length;
}

function applyPreset(id) {
  const pr = PRESET_BY_ID[id];
  if (!pr) return;
  if (viewer) viewer.pushUndo();
  S.presetId = id;
  S.shisei = null;
  S.pose = presetPose(id);
  if (viewer) viewer.setPose(S.pose);
  renderPresets();
  updatePrompt();
  save();
}

/* ---------------- 关节选择 / 滑杆 ---------------- */

function buildBonePicker() {
  const box = $('#pose-bone-picker');
  if (!box) return;
  const center = ['hips', 'chest', 'neck', 'head'];
  let html = '<span class="bp-label">关节</span>';
  center.forEach((id) => {
    if (BONE_BY_ID[id]) html += '<button data-bone="' + id + '">' + esc(BONE_BY_ID[id].label) + '</button>';
  });
  const pairs = ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'LowerLeg'];
  pairs.forEach((k) => {
    const l = 'left' + k, r = 'right' + k;
    if (!BONE_BY_ID[l]) return;
    html += '<span class="bp-pair"><button data-bone="' + l + '">左' + esc(BONE_BY_ID[l].label.slice(1)) + '</button>' +
      '<button data-bone="' + r + '">右' + esc(BONE_BY_ID[r].label.slice(1)) + '</button></span>';
  });
  box.innerHTML = html;
}

function updateBonePicker() {
  $$('#pose-bone-picker [data-bone]').forEach((b) => {
    b.classList.toggle('on', b.getAttribute('data-bone') === S.selectedBone);
  });
}

function syncJointUI() {
  const id = S.selectedBone;
  const def = id && BONE_BY_ID[id];
  const inputs = $$('#pose-joint-sliders input');
  const outs = $$('#pose-joint-sliders output');
  const nameEl = $('#pose-joint-name');
  const selEl = $('#pose-selected');
  const resetBtn = $('#pose-joint-reset');
  if (!def) {
    inputs.forEach((i) => { i.disabled = true; });
    if (nameEl) nameEl.textContent = '选择关节（点击 3D 人偶或上方按钮）';
    if (selEl) selEl.textContent = '未选中关节';
    if (resetBtn) resetBtn.disabled = true;
    updateBonePicker();
    return;
  }
  const rot = viewer ? viewer.getBoneRotation(id) : ((S.pose.bones && S.pose.bones[id]) || [0, 0, 0]);
  inputs.forEach((inp, i) => {
    inp.disabled = false;
    const v = clamp(Math.round(rot[i] || 0), -180, 180);
    if (document.activeElement !== inp) inp.value = v;
    if (outs[i]) outs[i].textContent = Math.round(rot[i] || 0) + '\u00b0';
  });
  if (nameEl) nameEl.textContent = '关节：' + def.label + '（' + id + '）';
  if (selEl) selEl.textContent = '已选：' + def.label;
  if (resetBtn) resetBtn.disabled = false;
  updateBonePicker();
}

let sliderGesture = false;

function bindJointSliders() {
  const box = $('#pose-joint-sliders');
  if (!box) return;
  box.addEventListener('input', (e) => {
    const inp = e.target.closest('input[type="range"]');
    if (!inp) return;
    const id = S.selectedBone;
    if (!id) return;
    if (!sliderGesture) { if (viewer) viewer.pushUndo(); sliderGesture = true; }
    const vals = $$('#pose-joint-sliders input').map((x) => +x.value);
    S.pose.bones[id] = vals;
    if (viewer) viewer.setBoneRotation(id, vals);
    $$('#pose-joint-sliders output').forEach((o, i) => { o.textContent = Math.round(vals[i]) + '\u00b0'; });
    updatePrompt();
    save();
  });
  box.addEventListener('change', () => { sliderGesture = false; });
}

/* ---------------- 3D 工具栏 ---------------- */

function buildCamPresets() {
  const box = $('#pose-cam-presets');
  if (!box) return;
  box.innerHTML = POSE.cameras.map((c) =>
    '<button data-cam="' + esc(c.id) + '"' + (c.id === S.camPreset ? ' class="on"' : '') + '>' + esc(c.label) + '</button>').join('');
}

function setCamPreset(id) {
  const c = POSE.cameras.filter((x) => x.id === id)[0];
  if (!c) return;
  S.camPreset = id;
  $$('#pose-cam-presets button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-cam') === id));
  if (viewer) viewer.setCameraPreset(c.pos, c.target);
  else { S.cam = camFromPreset(id); updatePrompt(); save(); }
}

function buildAspects() {
  const box = $('#pose-aspects');
  if (!box) return;
  box.innerHTML = POSE.aspects.map((a) =>
    '<button data-aspect="' + esc(a.id) + '"' + (a.id === S.aspect ? ' class="on"' : '') + '>' + esc(a.label) + '</button>').join('');
}

function setAspect(id) {
  const a = ASPECT_BY_ID[id];
  if (!a) return;
  S.aspect = id;
  S.aspectPx = { w: a.w, h: a.h };
  $$('#pose-aspects button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-aspect') === id));
  if (viewer) viewer.setAspect(a.w, a.h);
  fitStageSoon();
  updatePrompt();
  save();
}

function setBg(mode) {
  if (mode !== 'light' && mode !== 'white' && mode !== 'dark') return;
  S.bg = mode;
  $$('#pose-bgs button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-bg') === mode));
  if (viewer) viewer.setBackground(mode);
  save();
}

function syncToolbarUI() {
  const fov = $('#pose-fov');
  if (fov) fov.value = Math.round(S.cam.fov);
  const fo = $('#pose-fov-out');
  if (fo) fo.textContent = Math.round(S.cam.fov) + '\u00b0';
  const g = $('#pose-grid-toggle');
  if (g) g.checked = !!S.grid;
  const lang = $$('#pose-lang-seg button');
  lang.forEach((b) => b.classList.toggle('on', b.getAttribute('data-lang') === S.lang));
}

let fitTimer = 0;
function fitStageSoon() {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(fitStage, 30);
}

/* ---------------- 导出 / 存档 ---------------- */

function needViewer() {
  if (viewer && viewer.renderer) return true;
  toast('3D 视口不可用，无法导出图像', 'err');
  return false;
}

function exportFileName(kind) {
  const info = currentPoseInfo();
  return 'pose-' + kind + '-' + stamp() + '.png';
}

function bindToolbar() {
  const on = (id, fn) => { const el = $('#' + id); if (el) el.addEventListener('click', fn); };

  on('pose-undo', () => { if (viewer && viewer.undo()) { toast('已撤销'); } });
  on('pose-redo', () => { if (viewer && viewer.redo()) { toast('已重做'); } });
  on('pose-mirror', () => { if (viewer) { viewer.pushUndo(); viewer.mirrorPose(); toast('已左右镜像', 'ok'); } });
  on('pose-zero', () => {
    if (viewer) viewer.pushUndo();
    S.presetId = '';
    S.shisei = null;
    S.pose = { bones: {}, root: [0, 0, 0], yaw: 0 };
    if (viewer) viewer.zeroPose();
    renderPresets();
    updatePrompt();
    save();
    toast('已重置姿势');
  });

  on('pose-export-png', () => {
    if (!needViewer()) return;
    const r = viewer.exportPNG();
    downloadUrl(r.url, exportFileName('3d'));
    toast('已导出 3D 参考图 PNG · ' + r.w + '×' + r.h, 'ok');
  });
  on('pose-export-openpose', () => {
    if (!needViewer()) return;
    const r = viewer.exportOpenPose();
    downloadUrl(r.url, exportFileName('openpose'));
    toast('已导出 OpenPose 骨架图 · ' + r.w + '×' + r.h, 'ok');
  });
  on('pose-export-openpose-json', () => {
    if (!needViewer()) return;
    const data = viewer.exportOpenPoseJSON();
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'pose-openpose-' + stamp() + '.json');
    toast('已导出 OpenPose 关键点 JSON（' + data.keypoints.length + ' 点）', 'ok');
  });
  on('pose-export-depth', () => {
    if (!needViewer()) return;
    const r = viewer.exportMap('depth');
    downloadUrl(r.url, exportFileName('depth'));
    toast('已导出深度图 · ' + r.w + '×' + r.h, 'ok');
  });
  on('pose-export-normal', () => {
    if (!needViewer()) return;
    const r = viewer.exportMap('normal');
    downloadUrl(r.url, exportFileName('normal'));
    toast('已导出法线图 · ' + r.w + '×' + r.h, 'ok');
  });
  on('pose-copy-image', () => {
    if (!needViewer()) return;
    const r = viewer.exportPNG();
    fetch(r.url).then((res) => res.blob()).then((blob) => {
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('no clipboard');
      return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    }).then(() => toast('已复制 3D 参考图到剪贴板', 'ok'))
      .catch(() => { downloadUrl(r.url, exportFileName('3d')); toast('浏览器不支持复制图片，已改为下载 PNG', 'warn'); });
  });

  on('pose-save-json', () => {
    const data = {
      app: 'aiTag01-pose', version: 1, savedAt: new Date().toISOString(),
      presetId: S.presetId, shisei: S.shisei, note: S.note, extra: S.extra, lang: S.lang,
      pose: viewer && viewer.renderer ? viewer.getPose() : S.pose,
      camera: { az: S.cam.az, el: S.cam.el, dist: S.cam.dist, targetY: S.cam.targetY, fov: S.cam.fov },
      camPreset: S.camPreset, aspect: S.aspect, bg: S.bg, grid: S.grid,
    };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'pose-' + stamp() + '.json');
    toast('已保存姿势 JSON', 'ok');
  });
  on('pose-load-json', () => { const f = $('#pose-load-file'); if (f) { f.value = ''; f.click(); } });
  const fileEl = $('#pose-load-file');
  if (fileEl) {
    fileEl.addEventListener('change', () => {
      const f = fileEl.files && fileEl.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const d = JSON.parse(String(reader.result));
          if (!d || typeof d !== 'object' || !d.pose) throw new Error('bad file');
          applyLoadedPose(d);
          toast('已载入姿势 JSON', 'ok');
        } catch (e) { toast('姿势 JSON 解析失败', 'err'); }
      };
      reader.readAsText(f);
    });
  }

  // 机位 / 画幅 / 背景 / 网格
  const camBox = $('#pose-cam-presets');
  if (camBox) camBox.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cam]');
    if (b) setCamPreset(b.getAttribute('data-cam'));
  });
  const aspBox = $('#pose-aspects');
  if (aspBox) aspBox.addEventListener('click', (e) => {
    const b = e.target.closest('[data-aspect]');
    if (b) setAspect(b.getAttribute('data-aspect'));
  });
  const bgBox = $('#pose-bgs');
  if (bgBox) bgBox.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bg]');
    if (b) setBg(b.getAttribute('data-bg'));
  });
  const fov = $('#pose-fov');
  if (fov) fov.addEventListener('input', () => {
    const v = +fov.value;
    S.cam.fov = v;
    const fo = $('#pose-fov-out');
    if (fo) fo.textContent = v + '\u00b0';
    if (viewer) viewer.setFov(v);
    updatePrompt();
    save();
  });
  const grid = $('#pose-grid-toggle');
  if (grid) grid.addEventListener('change', () => {
    S.grid = grid.checked;
    if (viewer) viewer.setGrid(S.grid);
    save();
  });
  const jr = $('#pose-joint-reset');
  if (jr) jr.addEventListener('click', () => {
    if (!S.selectedBone || !viewer) return;
    viewer.pushUndo();
    viewer.zeroBone(S.selectedBone);
    updatePrompt();
  });
}

function applyLoadedPose(d) {
  if (d.presetId !== undefined) S.presetId = (typeof d.presetId === 'string' && PRESET_BY_ID[d.presetId]) ? d.presetId : '';
  S.shisei = (typeof d.shisei === 'string' && SHISEI_BY_ID[d.shisei]) ? d.shisei : null;
  S.note = typeof d.note === 'string' ? d.note : '';
  if (Array.isArray(d.extra)) S.extra = d.extra.filter((x) => typeof x === 'string');
  if (d.lang === 'en' || d.lang === 'zh') S.lang = d.lang;
  const aspectId = (d.aspect && ASPECT_BY_ID[d.aspect]) ? d.aspect : S.aspect;
  S.aspect = aspectId;
  S.aspectPx = { w: ASPECT_BY_ID[aspectId].w, h: ASPECT_BY_ID[aspectId].h };
  if (d.bg === 'light' || d.bg === 'white' || d.bg === 'dark') S.bg = d.bg;
  if (typeof d.grid === 'boolean') S.grid = d.grid;
  if (d.camPreset) S.camPreset = d.camPreset;
  if (d.camera) S.cam = Object.assign(S.cam, {
    az: +d.camera.az || 0, el: +d.camera.el || 0, dist: +d.camera.dist || 3.4,
    targetY: +d.camera.targetY || 0.95, fov: +d.camera.fov || 45,
  });
  S.pose = { bones: Object.assign(presetPose(S.presetId || 'standing').bones, (d.pose && d.pose.bones) || {}), root: (d.pose && d.pose.root) || [0, 0, 0], yaw: +(d.pose && d.pose.yaw) || 0 };
  if (!viewer) ensureViewer();
  if (viewer) {
    viewer.setPose(S.pose, true);
    viewer.setAspect(S.aspectPx.w, S.aspectPx.h);
    viewer.setCamera(S.cam);
    viewer.setBackground(S.bg);
    viewer.setGrid(S.grid);
  }
  const noteEl = $('#pose-note');
  if (noteEl) noteEl.value = S.note;
  syncToolbarUI();
  renderPresets();
  renderIpSelected();
  renderIp();
  renderLibrary();
  fitStageSoon();
  syncJointUI();
  updatePrompt();
  save();
}

/* ---------------- Shisei 图库 ---------------- */

let lb = { id: null, angle: 0 };

function fillLibSeries() {
  const sel = $('#pose-lib-series');
  if (!sel) return;
  let html = '<option value="all">全部系列</option>';
  Object.keys(SHISEI.series).forEach((k) => { html += '<option value="' + esc(k) + '">' + esc(SHISEI.series[k]) + '</option>'; });
  sel.innerHTML = html;
  sel.value = S.lib.series;
}

function renderLibrary() {
  const grid = $('#pose-lib-grid');
  if (!grid) return;
  const q = S.lib.query.trim().toLowerCase();
  const list = SHISEI.poses.filter((p) => {
    if (S.lib.series !== 'all' && p[1] !== S.lib.series) return false;
    if (!q) return true;
    return (p[0] + ' ' + p[3] + ' ' + p[4] + ' ' + p[5] + ' ' + p[6] + ' ' + p[7]).toLowerCase().indexOf(q) >= 0;
  });
  S.lib.list = list;
  const cnt = $('#pose-lib-count');
  if (cnt) cnt.textContent = list.length + '/' + SHISEI.poses.length;
  const empty = $('#pose-lib-empty');
  if (empty) empty.hidden = list.length > 0;
  grid.innerHTML = list.map((p) => {
    const blur = p[2] === 'suggestive' && !S.lib.adult;
    return '<button class="lib-card' + (blur ? ' blur' : '') + '" data-pose="' + esc(p[0]) + '" title="' + esc(p[4] + ' · ' + p[5]) + '">' +
      '<img src="' + shiseiThumbUrl(p) + '" loading="lazy" alt="' + esc(p[4]) + '" width="300" height="400">' +
      '<span class="lib-id">' + esc(p[0]) + '</span>' +
      '<span class="lib-name">' + esc(p[4]) + '</span></button>';
  }).join('');
}

function openShisei(id, angleIdx) {
  const p = SHISEI_BY_ID[id];
  if (!p) return;
  let idx = angleIdx;
  if (idx == null) idx = Math.max(0, p[8].indexOf(1));
  lb = { id: id, angle: idx };
  const box = $('#shisei-box');
  if (!box) return;
  box.hidden = false;

  $('#shisei-img').src = shiseiImgUrl(p, idx);
  $('#shisei-img').alt = p[4] + ' · ' + p[5];

  $('#shisei-title').textContent = p[4] + '（' + p[0] + '）';
  $('#shisei-sub').textContent = (SHISEI.series[p[1]] || p[1]) + ' · ' + p[3] + ' · ' + p[5] + ' · ' + p[6];
  $('#shisei-desc').textContent = p[7] || '';

  const angles = $('#shisei-angles');
  angles.innerHTML = SHISEI.angles.map((a, i) => p[8][i]
    ? '<button data-angle="' + i + '"' + (i === idx ? ' class="on"' : '') + '>' + esc(ANGLE_ZH[a] || a) + '</button>' : '').join('');
}

function closeShisei() {
  const box = $('#shisei-box');
  if (box) box.hidden = true;
  lb.id = null;
}

function shiseiStep(dir) {
  if (!lb.id) return;
  const list = S.lib.list.length ? S.lib.list : SHISEI.poses;
  let i = -1;
  for (let k = 0; k < list.length; k++) if (list[k][0] === lb.id) { i = k; break; }
  if (i < 0) return;
  const next = list[(i + dir + list.length) % list.length];
  // 若整张图被成人向过滤模糊，翻页时显示未模糊版本（仅当前打开的详情）
  openShisei(next[0]);
}

function bindLibrary() {
  const tabs = $('#pose-ltabs');
  if (tabs) tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ltab]');
    if (!b) return;
    const key = b.getAttribute('data-ltab');
    $$('#pose-ltabs button').forEach((x) => x.classList.toggle('on', x === b));
    const pp = $('#pose-lpane-presets'), pl = $('#pose-lpane-library');
    if (pp) pp.hidden = key !== 'presets';
    if (pl) pl.hidden = key !== 'library';
    if (key === 'library' && !$('#pose-lib-grid').children.length) renderLibrary();
  });

  const q = $('#pose-lib-search');
  if (q) q.addEventListener('input', () => { S.lib.query = q.value; renderLibrary(); });
  const se = $('#pose-lib-series');
  if (se) se.addEventListener('change', () => { S.lib.series = se.value; renderLibrary(); });
  const ad = $('#pose-lib-adult');
  if (ad) ad.addEventListener('change', () => { S.lib.adult = ad.checked; renderLibrary(); });

  const grid = $('#pose-lib-grid');
  if (grid) grid.addEventListener('click', (e) => {
    const c = e.target.closest('[data-pose]');
    if (c) openShisei(c.getAttribute('data-pose'));
  });

  const box = $('#shisei-box');
  if (box) {
    box.addEventListener('click', (e) => {
      if (e.target === box) { closeShisei(); return; }
      const a = e.target.closest('[data-angle]');
      if (a && lb.id) { openShisei(lb.id, +a.getAttribute('data-angle')); return; }
    });
  }
  const on = (id, fn) => { const el = $('#' + id); if (el) el.addEventListener('click', fn); };
  on('shisei-close', closeShisei);
  on('shisei-prev', () => shiseiStep(-1));
  on('shisei-next', () => shiseiStep(1));
  on('shisei-download', () => {
    if (!lb.id) return;
    const p = SHISEI_BY_ID[lb.id];
    downloadUrl(shiseiImgUrl(p, lb.angle), 'shisei-' + p[0] + '-' + SHISEI.angles[lb.angle] + '.webp');
  });
  on('shisei-use', () => {
    if (!lb.id) return;
    const p = SHISEI_BY_ID[lb.id];
    S.shisei = lb.id;
    closeShisei();
    renderPresets();
    updatePrompt();
    save();
    toast('已选用 Shisei 姿势：' + p[4], 'ok');
  });
}

/* ---------------- IMGPrompt 词库 ---------------- */

let ALL_TAGS = IMGPROMPT.slice();
let ipShown = [];

function loadLocalLib() {
  try {
    const raw = localStorage.getItem(IMG_LIB_KEY);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) localTags = arr.filter((x) => Array.isArray(x) && x.length >= 4);
  } catch (e) { localTags = []; }
  if (localTags.length) ALL_TAGS = IMGPROMPT.concat(localTags);
}

/** 按 IMGPrompt 的本地词库规则解析（useLocalTagLibrary.ts / LocalTagLibrary.tsx） */
function parseLocalLibrary(text) {
  const data = JSON.parse(String(text).replace(/^\uFEFF/, ''));
  const arr = Array.isArray(data) ? data : (data && Array.isArray(data.tags) ? data.tags : null);
  if (!arr || !arr.length) throw new Error('Empty tag library');
  const seen = {};
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i];
    if (!e || typeof e !== 'object' || Array.isArray(e)) throw new Error('Invalid tag');
    const object = e.object, attribute = e.attribute, displayName = e.displayName;
    const langName = e.langName, description = e.description, preview = e.preview;
    if (typeof object !== 'string' || !object.trim() || typeof attribute !== 'string' || !attribute.trim() ||
      typeof displayName !== 'string' || !displayName.trim() || /，|, /.test(displayName) ||
      (langName !== undefined && typeof langName !== 'string') ||
      (description !== undefined && typeof description !== 'string') ||
      (preview !== undefined && typeof preview !== 'string')) throw new Error('Invalid tag fields');
    const key = JSON.stringify([object.trim(), attribute.trim(), displayName.trim()]);
    if (seen[key]) continue;
    seen[key] = 1;
    out.push([displayName.trim(), typeof langName === 'string' ? langName.trim() : '', object.trim(), attribute.trim(),
      typeof preview === 'string' ? preview.trim() : '']);
  }
  return out;
}

function ipObjects() {
  const seen = {};
  const list = [];
  ALL_TAGS.forEach((t) => { if (!seen[t[2]]) { seen[t[2]] = 1; list.push(t[2]); } });
  return list;
}
function ipAttrs(obj) {
  const seen = {};
  const list = [];
  ALL_TAGS.forEach((t) => { if (t[2] === obj && !seen[t[3]]) { seen[t[3]] = 1; list.push(t[3]); } });
  return list;
}

function fillIpSelects() {
  const os = $('#ip-object'), as = $('#ip-attr');
  if (!os || !as) return;
  const objs = ipObjects();
  if (objs.indexOf(S.ip.object) < 0) S.ip.object = objs[0] || '';
  os.innerHTML = objs.map((o) => '<option value="' + esc(o) + '">' + esc(o) + '</option>').join('');
  os.value = S.ip.object;
  const attrs = ipAttrs(S.ip.object);
  if (S.ip.attr && attrs.indexOf(S.ip.attr) < 0) S.ip.attr = '';
  as.innerHTML = '<option value="">全部子类</option>' + attrs.map((a) => '<option value="' + esc(a) + '">' + esc(a) + '</option>').join('');
  as.value = S.ip.attr;
}

function renderIpSelected() {
  const box = $('#ip-selected');
  if (!box) return;
  box.innerHTML = S.extra.map((t, i) =>
    '<span class="ip-chip">' + esc(t) + '<button data-ip-rm="' + i + '" title="移除">×</button></span>').join('');
}

function renderIp() {
  hideIpPreview();
  const box = $('#ip-tags');
  if (!box) return;
  const q = S.ip.query.trim().toLowerCase();
  const out = [];
  const cap = 240;
  if (q) {
    for (let i = 0; i < ALL_TAGS.length && out.length < cap; i++) {
      const t = ALL_TAGS[i];
      if ((t[0] + ' ' + t[1]).toLowerCase().indexOf(q) >= 0) out.push(i);
    }
  } else {
    for (let i = 0; i < ALL_TAGS.length && out.length < cap; i++) {
      const t = ALL_TAGS[i];
      if (t[2] !== S.ip.object) continue;
      if (S.ip.attr && t[3] !== S.ip.attr) continue;
      out.push(i);
    }
  }
  ipShown = out;
  const extraSet = {};
  S.extra.forEach((x) => { extraSet[x] = 1; });
  if (!out.length) {
    box.innerHTML = '<div class="ip-status">没有匹配的词条</div>';
  } else {
    box.innerHTML = out.map((i) => {
      const t = ALL_TAGS[i];
      return '<button class="ip-tag' + (extraSet[t[0]] ? ' on' : '') + '" data-ipidx="' + i + '" title="' + esc(t[2] + ' / ' + t[3]) + '">' +
        esc(t[0]) + (t[1] ? '<small>' + esc(t[1]) + '</small>' : '') + '</button>';
    }).join('');
  }
  const cnt = $('#ip-count');
  if (cnt) cnt.textContent = ALL_TAGS.length + ' 条';
  const st = $('#ip-status');
  if (st) {
    st.textContent = '内置 ' + IMGPROMPT.length + ' 条' + (localTags.length ? ' + 本地词库 ' + localTags.length + ' 条' : '') +
      (out.length >= cap ? ' · 结果较多，仅显示前 ' + cap + ' 条，可输入关键词缩小范围' : '');
  }
  const cl = $('#ip-clear-local');
  if (cl) cl.hidden = !localTags.length;
}

function toggleExtra(en) {
  const i = S.extra.indexOf(en);
  if (i >= 0) S.extra.splice(i, 1);
  else {
    if (S.extra.length >= 60) { toast('补充词最多 60 个', 'warn'); return; }
    S.extra.push(en);
  }
  renderIpSelected();
  renderIp();
  updatePrompt();
  save();
}

/* 悬停词条显示配图（与 IMGPrompt 一致：词条自带的 preview 图） */
let ipPrevEl = null, ipPrevImg = null, ipPrevOn = null;

function ensureIpPreview() {
  if (ipPrevEl) return;
  ipPrevEl = document.createElement('div');
  ipPrevEl.className = 'ip-preview';
  ipPrevEl.hidden = true;
  ipPrevEl.innerHTML = '<img alt="" referrerpolicy="no-referrer"><b></b><span></span>';
  document.body.appendChild(ipPrevEl);
  ipPrevImg = ipPrevEl.querySelector('img');
  ipPrevImg.addEventListener('error', () => hideIpPreview());
  ipPrevImg.addEventListener('load', () => {
    if (ipPrevOn && !ipPrevEl.hidden) placeIpPreview(ipPrevOn);
  });
}

function hideIpPreview() {
  if (ipPrevEl) ipPrevEl.hidden = true;
  ipPrevOn = null;
}

function placeIpPreview(btn) {
  const r = btn.getBoundingClientRect();
  const W = ipPrevEl.offsetWidth || 226, H = ipPrevEl.offsetHeight || 240;
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = r.left + r.width / 2 - W / 2;
  left = Math.max(8, Math.min(vw - W - 8, left));
  let top = r.top - H - 8;
  if (top < 8) top = Math.min(vh - H - 8, r.bottom + 8);
  top = Math.max(8, top);
  ipPrevEl.style.left = Math.round(left) + 'px';
  ipPrevEl.style.top = Math.round(top) + 'px';
}

function showIpPreview(btn) {
  const t = ALL_TAGS[+btn.getAttribute('data-ipidx')];
  const url = t && t[4];
  if (!url) { hideIpPreview(); return; }
  ensureIpPreview();
  if (ipPrevOn !== btn) {
    ipPrevOn = btn;
    ipPrevImg.hidden = false;
    ipPrevImg.src = url;
    ipPrevEl.querySelector('b').textContent = t[0];
    ipPrevEl.querySelector('span').textContent = t[1] || t[3] || '';
  }
  ipPrevEl.hidden = false;
  placeIpPreview(btn);
}

function bindImgPrompt() {
  const os = $('#ip-object');
  if (os) os.addEventListener('change', () => {
    S.ip.object = os.value;
    S.ip.attr = '';
    fillIpSelects();
    renderIp();
    save();
  });
  const as = $('#ip-attr');
  if (as) as.addEventListener('change', () => { S.ip.attr = as.value; renderIp(); save(); });
  const q = $('#ip-search');
  if (q) q.addEventListener('input', () => { S.ip.query = q.value; renderIp(); });

  const tags = $('#ip-tags');
  if (tags) tags.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ipidx]');
    if (!b) return;
    const t = ALL_TAGS[+b.getAttribute('data-ipidx')];
    if (t) toggleExtra(t[0]);
  });
  if (tags) {
    tags.addEventListener('mouseover', (e) => {
      const b = e.target.closest && e.target.closest('[data-ipidx]');
      if (b) showIpPreview(b);
    });
    tags.addEventListener('mouseout', (e) => {
      const b = e.target.closest && e.target.closest('[data-ipidx]');
      if (!b) return;
      if (!e.relatedTarget || !b.contains(e.relatedTarget)) hideIpPreview();
    });
    tags.addEventListener('scroll', hideIpPreview, { passive: true });
  }
  const rightPane = document.querySelector('.pose-right');
  if (rightPane) rightPane.addEventListener('scroll', hideIpPreview, { passive: true });
  const sel = $('#ip-selected');
  if (sel) sel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ip-rm]');
    if (!b) return;
    S.extra.splice(+b.getAttribute('data-ip-rm'), 1);
    renderIpSelected();
    renderIp();
    updatePrompt();
    save();
  });

  const impBtn = $('#ip-import-btn');
  const impFile = $('#ip-import-file');
  if (impBtn && impFile) {
    impBtn.addEventListener('click', () => { impFile.value = ''; impFile.click(); });
    impFile.addEventListener('change', () => {
      const f = impFile.files && impFile.files[0];
      if (!f) return;
      if (f.size > IMG_LIB_MAX) { toast('词库文件超过 2MB 上限', 'err'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        let parsed;
        try { parsed = parseLocalLibrary(reader.result); }
        catch (e) { toast('词库 JSON 格式不正确（需要 object / attribute / displayName）', 'err'); return; }
        try { localStorage.setItem(IMG_LIB_KEY, JSON.stringify(parsed)); }
        catch (e) { toast('本地存储空间不足，词库未保存', 'err'); return; }
        localTags = parsed;
        ALL_TAGS = IMGPROMPT.concat(localTags);
        fillIpSelects();
        renderIpSelected();
        renderIp();
        toast('已导入本地词库 ' + parsed.length + ' 条', 'ok');
      };
      reader.readAsText(f);
    });
  }
  const cl = $('#ip-clear-local');
  if (cl) cl.addEventListener('click', () => {
    try { localStorage.removeItem(IMG_LIB_KEY); } catch (e) { /* ignore */ }
    localTags = [];
    ALL_TAGS = IMGPROMPT.slice();
    fillIpSelects();
    renderIp();
    toast('已移除本地词库', 'ok');
  });
}

/* ---------------- 提示词按钮 / 顶栏 / 弹窗 ---------------- */

function bindPromptActions() {
  const langSeg = $('#pose-lang-seg');
  if (langSeg) langSeg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    S.lang = b.getAttribute('data-lang');
    syncToolbarUI();
    updatePrompt();
    save();
  });
  const note = $('#pose-note');
  if (note) {
    note.value = S.note;
    note.addEventListener('input', () => { S.note = note.value; updatePrompt(); save(); });
  }
  const on = (id, fn) => { const el = $('#' + id); if (el) el.addEventListener('click', fn); };
  on('pose-copy-prompt', () => copyText($('#pose-prompt').value, '提示词已复制'));
  on('pose-copy-tags', () => copyText(buildTagLine(), '标签串已复制'));
  on('pose-insert-prompt', insertToMain);
  on('pose-top-insert', insertToMain);
  on('pose-close', closePose);
}

function insertToMain() {
  const tags = buildTagLine();
  if (!tags) { toast('没有可插入的标签', 'warn'); return; }
  if (window.AITagApp && window.AITagApp.addPromptTag) {
    window.AITagApp.addPromptTag(tags, '姿势');
  } else {
    copyText(tags, '已复制标签串（主界面未就绪）');
  }
}

function bindKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (!modal || !modal.classList.contains('open')) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if (e.key === 'Escape') {
      if (!$('#shisei-box').hidden) { closeShisei(); e.stopPropagation(); return; }
      closePose();
      return;
    }
    if (!$('#shisei-box').hidden) {
      if (e.key === 'ArrowLeft') { shiseiStep(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { shiseiStep(1); e.preventDefault(); }
      return;
    }
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) { if (viewer && viewer.redo()) toast('已重做'); }
      else if (viewer && viewer.undo()) toast('已撤销');
    }
  });
}

/* ---------------- 初始化 ---------------- */

function init() {
  modal = $('#modal-pose');
  if (!modal) return;

  loadLocalLib();

  // 左栏
  renderPresets();
  fillLibSeries();
  renderLibrary();
  $('#pose-presets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (b) applyPreset(b.getAttribute('data-preset'));
  });
  bindLibrary();

  // 中栏
  buildBonePicker();
  buildCamPresets();
  buildAspects();
  bindJointSliders();
  bindToolbar();
  $('#pose-bone-picker').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bone]');
    if (!b) return;
    const id = b.getAttribute('data-bone');
    if (viewer) viewer.select(id);
    else { S.selectedBone = id; syncJointUI(); }
  });

  // 右栏
  bindPromptActions();
  fillIpSelects();
  renderIpSelected();
  renderIp();
  bindImgPrompt();

  // 顶栏按钮 + Esc
  const btn = $('#btn-pose');
  if (btn) btn.addEventListener('click', openPose);
  bindKeyboard();

  // 舞台尺寸变化
  const stage = $('#pose-stage');
  if (stage && window.ResizeObserver) {
    stageObs = new ResizeObserver(() => { if (modal.classList.contains('open')) fitStage(); });
    stageObs.observe(stage);
  }
  window.addEventListener('resize', () => { if (modal.classList.contains('open')) fitStageSoon(); });
  window.addEventListener('orientationchange', () => { if (modal.classList.contains('open')) setTimeout(fitStage, 200); });

  // 主题变化时刷新 3D 视口提示（网格/地面颜色由背景模式控制，与主题无关，这里只需保持渲染）
  syncToolbarUI();
  updatePrompt();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

/* 给自检脚本与外部调用留的入口 */
window.AITagPose = {
  open: openPose,
  close: closePose,
  getState: () => ({ presetId: S.presetId, shisei: S.shisei, extra: S.extra.slice(), lang: S.lang, aspect: S.aspect, bg: S.bg, cam: S.cam }),
  getViewer: () => viewer,
  buildPrompt: buildPrompt,
  buildTagLine: buildTagLine,
};