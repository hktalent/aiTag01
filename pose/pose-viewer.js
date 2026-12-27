/* ==========================================================================
   姿势工坊 —— 3D 人偶视口（three.js r160，本地 vendor）
   功能对应整合的开源项目：
     · open-pose-editor：关节选中 + 旋转编辑、OpenPose / 深度 / 法线图导出、撤销重做
     · pose-three：FK 拖拽旋转 + CCD IK 末端拖拽、骨骼层级与姿态序列化
     · PoseRef：16 关节骨架、24 套 Euler 预设、相机机位与 FOV / 画幅概念
   ========================================================================== */
import * as THREE from './vendor/three.module.min.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const PELVIS_Y = 0.94;

/* 每根骨骼对应的几何体参数（沿 -Y 延伸的胶囊：总长 total、半径 r、中心偏移 cy） */
const LIMB_DIM = {
  leftUpperArm: { total: 0.28, r: 0.052 }, rightUpperArm: { total: 0.28, r: 0.052 },
  leftForearm: { total: 0.26, r: 0.044 }, rightForearm: { total: 0.26, r: 0.044 },
  leftHand: { total: 0.16, r: 0.041 }, rightHand: { total: 0.16, r: 0.041 },
  leftThigh: { total: 0.40, r: 0.070 }, rightThigh: { total: 0.40, r: 0.070 },
  leftLowerLeg: { total: 0.42, r: 0.048 }, rightLowerLeg: { total: 0.42, r: 0.048 },
};

const BG = {
  light: { color: 0xe4e8ee, gridA: 0xaab3c2, gridB: 0xc3cad6, shadow: 0.10, hint: 'light' },
  white: { color: 0xffffff, gridA: 0xc9d0db, gridB: 0xe1e6ee, shadow: 0.10, hint: 'light' },
  dark: { color: 0x1a2231, gridA: 0x3a4761, gridB: 0x2a3550, shadow: 0.35, hint: 'dark' },
};

const OPENPOSE_LIMBS = [
  [1, 2, '#ff0000'], [2, 3, '#ff5500'], [3, 4, '#ffaa00'],
  [1, 5, '#ffff00'], [5, 6, '#aaff00'], [6, 7, '#00ff00'],
  [1, 8, '#00ff55'], [8, 9, '#00ffaa'], [9, 10, '#00ffff'],
  [1, 11, '#00aaff'], [11, 12, '#0055ff'], [12, 13, '#0000ff'],
  [0, 14, '#aa00ff'], [14, 16, '#ff00aa'], [15, 0, '#ff0055'], [15, 17, '#ff0000'],
];

function opposite(id) {
  if (id.indexOf('left') === 0) return 'right' + id.slice(4);
  if (id.indexOf('right') === 0) return 'left' + id.slice(5);
  return id;
}

export class PoseViewer {
  constructor(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.defs = opts.bones || [];
    this.defById = {};
    this.defs.forEach((b) => { this.defById[b.id] = b; });
    this.onPoseChange = opts.onPoseChange || function () {};
    this.onSelect = opts.onSelect || function () {};
    this.onCameraChange = opts.onCameraChange || function () {};
    this.onHistory = opts.onHistory || function () {};

    this.selectedId = null;
    this.pose = { bones: {}, root: [0, 0, 0], yaw: 0 };
    this.cam = { az: 35, el: 3, dist: 3.5, targetY: 0.95, fov: 45 };
    this.bgMode = 'light';
    this.gridOn = true;
    this.aspect = 768 / 1024;
    this.exportPx = { w: 768, h: 1024 };
    this.viewW = 400; this.viewH = 520;
    this.undoStack = [];
    this.redoStack = [];
    this._dragging = null;
    this._raf = 0;
    this._ready = false;

    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
    } catch (e) {
      this.renderer = null;
      return;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.cam.fov, this.aspect, 0.05, 60);

    this._buildLights();
    this._buildStage();
    this._buildCharacter();
    this._bindPointer();
    this._ready = true;
    this.setBackground(this.bgMode);
    this._applyCamera();
    this._emitPose();
  }

  /* ------------------------------------------------------------ 场景 */

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa6b8, 1.55);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(2.4, 4.6, 3.6);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xdfe9ff, 0.9);
    fill.position.set(-3.2, 2.2, -2.4);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.7);
    rim.position.set(0, 3.0, -4.0);
    this.scene.add(rim);
  }

  _buildStage() {
    this.helpers = new THREE.Group();
    this.scene.add(this.helpers);
    this.grid = new THREE.GridHelper(6, 12, 0xaab3c2, 0xc3cad6);
    this.grid.position.y = 0;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.9;
    this.helpers.add(this.grid);
    // 接地投影（简单椭圆软影，跟随角色）
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 40),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.1, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.003;
    this.shadow.scale.set(1, 0.7, 1);
    this.scene.add(this.shadow);
  }

  _boneMaterial() {
    return new THREE.MeshStandardMaterial({ color: 0xd2c8bd, roughness: 0.62, metalness: 0.02 });
  }

  _buildCharacter() {
    this.charRoot = new THREE.Group();
    this.scene.add(this.charRoot);

    this.bones = {};
    this.meshes = {};       // id -> [mesh]
    this.mats = {};         // id -> material
    this.handles = [];      // IK 末端手柄
    this.pickables = [];    // 可点选的骨骼网格

    this.defs.forEach((def) => {
      const g = new THREE.Group();
      g.name = def.id;
      const mat = this._boneMaterial();
      this.mats[def.id] = mat;
      this.meshes[def.id] = [];
      if (!def.parent) {
        g.position.set(def.offset[0], PELVIS_Y + def.offset[1], def.offset[2]);
        this.charRoot.add(g);
      } else {
        g.position.set(def.offset[0], def.offset[1], def.offset[2]);
        this.bones[def.parent].add(g);
      }
      this.bones[def.id] = g;
      this._buildBoneMesh(def, g, mat);
    });

    // IK 末端手柄：手（腕）+ 踝
    const hMat = new THREE.MeshBasicMaterial({ color: 0x2ea8ff, transparent: true, opacity: 0.42, depthWrite: false });
    const mk = (parentId, pos, ik) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), hMat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.userData = { ik: ik };
      this.bones[parentId].add(m);
      this.handles.push(m);
    };
    mk('leftHand', [0, -0.15, 0], 'leftHand');
    mk('rightHand', [0, -0.15, 0], 'rightHand');
    mk('leftLowerLeg', [0, -0.44, 0], 'leftAnkle');
    mk('rightLowerLeg', [0, -0.44, 0], 'rightAnkle');
  }

  _addMesh(boneId, group, geo, mat, pos, rot, scale) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    m.userData = { bone: boneId };
    group.add(m);
    this.meshes[boneId].push(m);
    this.pickables.push(m);
    return m;
  }

  _buildBoneMesh(def, g, mat) {
    const id = def.id;
    const kind = def.kind;
    const side = id.indexOf('left') === 0 ? 1 : -1;

    if (kind === 'pelvis') {
      this._addMesh(id, g, new THREE.SphereGeometry(0.145, 24, 16), mat, [0, 0.02, 0], null, [1.1, 0.78, 0.92]);
    } else if (kind === 'torso') {
      const geo = new THREE.CapsuleGeometry(0.145, 0.16, 8, 20);
      this._addMesh(id, g, geo, mat, [0, 0.2, 0], null, [1.16, 1, 0.76]);
      // 肩部块
      this._addMesh(id, g, new THREE.SphereGeometry(0.075, 16, 12), mat, [0.12, 0.375, 0], null, [1.1, 0.8, 0.9]);
      this._addMesh(id, g, new THREE.SphereGeometry(0.075, 16, 12), mat, [-0.12, 0.375, 0], null, [1.1, 0.8, 0.9]);
    } else if (kind === 'neck') {
      this._addMesh(id, g, new THREE.CapsuleGeometry(0.047, 0.04, 6, 14), mat, [0, 0.04, 0], null, [1, 1, 1]);
    } else if (kind === 'head') {
      this._addMesh(id, g, new THREE.SphereGeometry(0.112, 28, 20), mat, [0, 0.14, 0], null, [0.9, 1.12, 0.98]);
      // 鼻子：标识角色朝向 +Z
      this._addMesh(id, g, new THREE.SphereGeometry(0.022, 10, 8), mat, [0, 0.12, 0.108], null, [1, 1, 1.2]);
      // 耳朵
      this._addMesh(id, g, new THREE.SphereGeometry(0.026, 10, 8), mat, [0.098, 0.145, 0], null, [0.5, 1, 0.8]);
      this._addMesh(id, g, new THREE.SphereGeometry(0.026, 10, 8), mat, [-0.098, 0.145, 0], null, [0.5, 1, 0.8]);
    } else if (kind === 'clavicle') {
      this._addMesh(id, g, new THREE.CapsuleGeometry(0.05, 0.05, 6, 14), mat, [side * 0.07, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.9]);
    } else if (kind === 'limb') {
      const d = LIMB_DIM[id] || { total: 0.3, r: 0.05 };
      const geo = new THREE.CapsuleGeometry(d.r, Math.max(0.01, d.total - 2 * d.r), 8, 18);
      this._addMesh(id, g, geo, mat, [0, -d.total / 2, 0], null, [1, 1, 0.92]);
      if (id === 'leftLowerLeg' || id === 'rightLowerLeg') {
        // 脚（朝 +Z）
        this._addMesh(id, g, new THREE.SphereGeometry(0.07, 16, 12), mat, [0, -0.435, 0.07], null, [0.68, 0.42, 1.75]);
      }
    } else if (kind === 'hand') {
      const d = LIMB_DIM[id];
      const geo = new THREE.CapsuleGeometry(d.r, Math.max(0.01, d.total - 2 * d.r), 8, 16);
      this._addMesh(id, g, geo, mat, [0, -d.total / 2, 0], null, [1.1, 1, 0.58]);
    }
  }

  /* ------------------------------------------------------------ 相机 / 尺寸 / 背景 */

  _applyCamera() {
    const az = this.cam.az * DEG, el = this.cam.el * DEG;
    const t = new THREE.Vector3(0, this.cam.targetY, 0);
    this.camera.position.set(
      t.x + this.cam.dist * Math.cos(el) * Math.sin(az),
      t.y + this.cam.dist * Math.sin(el),
      t.z + this.cam.dist * Math.cos(el) * Math.cos(az)
    );
    this.camera.lookAt(t);
    this.camera.fov = this.cam.fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.requestRender();
  }

  setCamera(c) {
    Object.assign(this.cam, c);
    this._applyCamera();
    this.onCameraChange(this.cam);
  }

  setCameraPreset(pos, target) {
    const dx = pos[0] - target[0], dy = pos[1] - target[1], dz = pos[2] - target[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    this.cam.az = Math.atan2(dx, dz) * RAD;
    this.cam.el = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)) * RAD;
    this.cam.dist = dist;
    this.cam.targetY = target[1];
    this._applyCamera();
    this.onCameraChange(this.cam);
  }

  setFov(fov) { this.cam.fov = fov; this._applyCamera(); this.onCameraChange(this.cam); }

  setAspect(w, h) {
    this.aspect = w / h;
    this.exportPx = { w: w, h: h };
    this.fit(this._stageW || 400, this._stageH || 520);
    this.requestRender();
  }

  /** 在给定舞台尺寸里按当前画幅等比居中。 */
  fit(stageW, stageH) {
    this._stageW = stageW; this._stageH = stageH;
    const pad = 18;
    const aw = Math.max(120, stageW - pad * 2), ah = Math.max(120, stageH - pad * 2);
    let w, h;
    if (aw / ah > this.aspect) { h = ah; w = Math.round(h * this.aspect); }
    else { w = aw; h = Math.round(w / this.aspect); }
    this.viewW = w; this.viewH = h;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    if (this.renderer) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = this.aspect;
      this.camera.updateProjectionMatrix();
    }
    this.requestRender();
  }

  setBackground(mode) {
    if (!BG[mode]) mode = 'light';
    this.bgMode = mode;
    const bg = BG[mode];
    if (!this.renderer) return;
    this.scene.background = new THREE.Color(bg.color);
    this.grid.material.color.setHex(bg.gridA);
    this.grid.material.opacity = mode === 'dark' ? 0.55 : 0.85;
    this.shadow.material.opacity = bg.shadow;
    this.canvas.style.background = '#' + bg.color.toString(16).padStart(6, '0');
    this.requestRender();
  }

  setGrid(on) { this.gridOn = !!on; this.grid.visible = !!on; this.requestRender(); }

  /* ------------------------------------------------------------ 姿势读写 */

  setPose(pose, silent) {
    if (!pose) return;
    this.defs.forEach((def) => {
      const r = (pose.bones && pose.bones[def.id]) || [0, 0, 0];
      this.bones[def.id].rotation.set((+r[0] || 0) * DEG, (+r[1] || 0) * DEG, (+r[2] || 0) * DEG, 'XYZ');
    });
    const root = pose.root || [0, 0, 0];
    this.bones[this.rootBoneId()].position.set(+root[0] || 0, PELVIS_Y + (+root[1] || 0), +root[2] || 0);
    this.charRoot.rotation.y = (+pose.yaw || 0) * DEG;
    this._updateAllMatrix();
    this.requestRender();
    if (!silent) this._emitPose();
  }

  rootBoneId() {
    for (let i = 0; i < this.defs.length; i++) if (!this.defs[i].parent) return this.defs[i].id;
    return this.defs[0].id;
  }

  getPose() {
    const bones = {};
    const e = new THREE.Euler();
    this.defs.forEach((def) => {
      e.setFromQuaternion(this.bones[def.id].quaternion, 'XYZ');
      bones[def.id] = [round2(e.x * RAD), round2(e.y * RAD), round2(e.z * RAD)];
    });
    const h = this.bones[this.rootBoneId()].position;
    return {
      bones: bones,
      root: [round2(h.x), round2(h.y - PELVIS_Y), round2(h.z)],
      yaw: round2(this.charRoot.rotation.y * RAD),
    };
  }

  getBoneRotation(id) {
    const e = new THREE.Euler().setFromQuaternion(this.bones[id].quaternion, 'XYZ');
    return [round2(e.x * RAD), round2(e.y * RAD), round2(e.z * RAD)];
  }

  setBoneRotation(id, deg, silent) {
    this.bones[id].rotation.set((+deg[0] || 0) * DEG, (+deg[1] || 0) * DEG, (+deg[2] || 0) * DEG, 'XYZ');
    this._updateAllMatrix();
    this.requestRender();
    if (!silent) this._emitPose();
  }

  zeroBone(id) {
    this.bones[id].quaternion.identity();
    this._updateAllMatrix();
    this.requestRender();
    this._emitPose();
  }

  zeroPose() {
    this.setPose({
      bones: {},
      root: [0, 0, 0],
      yaw: 0,
    });
  }

  mirrorPose() {
    const cur = this.getPose();
    const out = {};
    this.defs.forEach((def) => {
      const r = cur.bones[opposite(def.id)] || [0, 0, 0];
      out[def.id] = [r[0], r[1] === 0 ? 0 : -r[1], r[2] === 0 ? 0 : -r[2]];
    });
    this.setPose({ bones: out, root: [cur.root[0] === 0 ? 0 : -cur.root[0], cur.root[1], cur.root[2]], yaw: cur.yaw });
  }

  setYaw(deg, silent) {
    this.charRoot.rotation.y = deg * DEG;
    this._updateAllMatrix();
    this.requestRender();
    if (!silent) this._emitPose();
  }

  /* ------------------------------------------------------------ 选中 / 高亮 */

  select(id) {
    if (this.selectedId === id) return;
    if (this.selectedId && this.mats[this.selectedId]) {
      this.mats[this.selectedId].color.setHex(0xd2c8bd);
      this.mats[this.selectedId].emissive.setHex(0x000000);
    }
    this.selectedId = id || null;
    if (id && this.mats[id]) {
      this.mats[id].color.setHex(0xf0b37c);
      this.mats[id].emissive.setHex(0x3d2200);
    }
    this.requestRender();
    this.onSelect(this.selectedId);
  }

  /* ------------------------------------------------------------ 撤销 / 重做 */

  snapshot() { return JSON.stringify(this.getPose()); }

  pushUndo() {
    const s = this.snapshot();
    if (this.undoStack[this.undoStack.length - 1] === s) return;
    this.undoStack.push(s);
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack.length = 0;
    this.onHistory(this.undoStack.length, this.redoStack.length);
  }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    this.setPose(JSON.parse(this.undoStack.pop()));
    this.onHistory(this.undoStack.length, this.redoStack.length);
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    this.setPose(JSON.parse(this.redoStack.pop()));
    this.onHistory(this.undoStack.length, this.redoStack.length);
    return true;
  }

  _emitPose() {
    const p = this.getPose();
    this.onPoseChange(p);
  }

  _updateAllMatrix() {
    this.charRoot.updateMatrixWorld(true);
  }

  /* ------------------------------------------------------------ 指针交互 */

  _ray(e) {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    return rc;
  }

  _hitTest(e) {
    const rc = this._ray(e);
    let hits = rc.intersectObjects(this.handles, false);
    if (hits.length) return { type: 'ik', ik: hits[0].object.userData.ik };
    hits = rc.intersectObjects(this.pickables, false);
    if (hits.length) return { type: 'bone', id: hits[0].object.userData.bone };
    return null;
  }

  _planePoint(e, anchor) {
    const rc = this._ray(e);
    const normal = new THREE.Vector3();
    this.camera.getWorldDirection(normal);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, anchor);
    const out = new THREE.Vector3();
    return rc.ray.intersectPlane(plane, out) ? out : null;
  }

  _bindPointer() {
    const c = this.canvas;
    const down = (e) => {
      if (e.button !== 0) return;
      c.setPointerCapture && c.setPointerCapture(e.pointerId);
      const hit = this._hitTest(e);
      if (hit && hit.type === 'ik') {
        const map = {
          leftHand: { chain: ['leftUpperArm', 'leftForearm'], end: 'leftHand', off: [0, -0.15, 0] },
          rightHand: { chain: ['rightUpperArm', 'rightForearm'], end: 'rightHand', off: [0, -0.15, 0] },
          leftAnkle: { chain: ['leftThigh', 'leftLowerLeg'], end: 'leftLowerLeg', off: [0, -0.44, 0] },
          rightAnkle: { chain: ['rightThigh', 'rightLowerLeg'], end: 'rightLowerLeg', off: [0, -0.44, 0] },
        }[hit.ik];
        const anchor = this.bones[map.end].localToWorld(new THREE.Vector3(map.off[0], map.off[1], map.off[2]));
        this.pushUndo();
        this.select(hit.ik.indexOf('Hand') > 0 ? hit.ik : ('left' === hit.ik.slice(0, 4) ? 'leftLowerLeg' : 'rightLowerLeg'));
        this._dragging = { type: 'ik', map: map, anchor: anchor, moved: false };
        this._beginDrag(e);
        return;
      }
      if (hit && hit.type === 'bone') {
        this.pushUndo();
        this.select(hit.id);
        this._dragging = { type: 'fk', id: hit.id, moved: false };
        this._beginDrag(e);
        return;
      }
      this._dragging = { type: 'orbit', x: e.clientX, y: e.clientY, moved: false };
      this._beginDrag(e);
    };
    const move = (e) => {
      if (!this._dragging) {
        const hit = this._hitTest(e);
        c.classList.toggle('over-bone', !!(hit && hit.type === 'bone'));
        return;
      }
      const d = this._dragging;
      d.moved = true;
      if (d.type === 'orbit') {
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        d.x = e.clientX; d.y = e.clientY;
        this.cam.az -= dx * 0.36;
        this.cam.el = Math.max(-58, Math.min(82, this.cam.el + dy * 0.3));
        this._applyCamera();
        this.onCameraChange(this.cam);
      } else if (d.type === 'fk') {
        const dx = e.movementX || 0, dy = e.movementY || 0;
        if (!dx && !dy) return;
        this._rotateBoneByDrag(d.id, dx, dy);
        this._emitPose();
      } else if (d.type === 'ik') {
        const target = this._planePoint(e, d.anchor);
        if (!target) return;
        this._ikSolve(d.map, target);
        this._updateAllMatrix();
        this.requestRender();
        this._emitPose();
      }
    };
    const up = (e) => {
      if (!this._dragging) return;
      const d = this._dragging;
      this._dragging = null;
      c.classList.remove('dragging');
      try { c.releasePointerCapture && c.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (!d.moved) { this.onHistory(this.undoStack.length, this.redoStack.length); return; }
      this.onHistory(this.undoStack.length, this.redoStack.length);
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => { c.classList.remove('over-bone'); });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const k = Math.exp((e.deltaY > 0 ? 1 : -1) * 0.09);
      this.cam.dist = Math.max(1.2, Math.min(11, this.cam.dist * k));
      this._applyCamera();
      this.onCameraChange(this.cam);
    }, { passive: false });
  }

  _beginDrag(e) {
    this.canvas.classList.add('dragging');
  }

  _rotateBoneByDrag(boneId, dx, dy) {
    const bone = this.bones[boneId];
    const parent = bone.parent || this.charRoot;
    const qp = new THREE.Quaternion();
    parent.getWorldQuaternion(qp).invert();
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);
    this._updateAllMatrix();

    // 把「关节 → 骨骼末端」投到屏幕上，让骨骼末端朝鼠标拖动方向转（直接操作感更强）
    const torso = { hips: 1, chest: 1, neck: 1, head: 1 }[boneId];
    const jpW = bone.getWorldPosition(new THREE.Vector3());
    const tipW = bone.localToWorld(new THREE.Vector3(0, torso ? 0.25 : -0.25, 0));
    const a = jpW.clone().project(this.camera);
    const b = tipW.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const sx = (b.x - a.x) * rect.width * 0.5;
    const sy = -(b.y - a.y) * rect.height * 0.5;

    let axisW, angle;
    if (Math.sqrt(sx * sx + sy * sy) > 10) {
      const tx = sx + dx, ty = sy + dy;
      angle = Math.atan2(sx * ty - sy * tx, sx * tx + sy * ty);
      angle = Math.max(-0.55, Math.min(0.55, angle));
      axisW = camFwd.clone();
    } else {
      // 骨骼几乎正对镜头时，退化为相机右手系旋转
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
      axisW = new THREE.Vector3(0, 1, 0).multiplyScalar(-dx).add(right.multiplyScalar(dy));
      if (axisW.lengthSq() < 1e-6) return;
      angle = 0.011 * axisW.length();
      axisW.normalize();
    }
    const axis = axisW.applyQuaternion(qp).normalize();
    bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
    bone.quaternion.normalize();
    this._updateAllMatrix();
    this.requestRender();
  }

  /* CCD IK：把末端（手/踝）拉向目标点（对应 pose-three 的 CCDIKSolver） */
  _ikSolve(map, target) {
    const iter = 8;
    for (let it = 0; it < iter; it++) {
      for (let i = map.chain.length - 1; i >= 0; i--) {
        const joint = this.bones[map.chain[i]];
        this._updateAllMatrix();
        const jp = new THREE.Vector3().setFromMatrixPosition(joint.matrixWorld);
        const ep = this.bones[map.end].localToWorld(new THREE.Vector3(map.off[0], map.off[1], map.off[2]));
        const v1 = ep.clone().sub(jp);
        const v2 = target.clone().sub(jp);
        if (v1.lengthSq() < 1e-8 || v2.lengthSq() < 1e-8) continue;
        let angle = v1.angleTo(v2);
        if (angle < 1e-4) continue;
        angle = Math.min(angle, 0.5);
        const axisW = new THREE.Vector3().crossVectors(v1, v2).normalize();
        const qp = new THREE.Quaternion();
        (joint.parent || this.charRoot).getWorldQuaternion(qp).invert();
        const axis = axisW.applyQuaternion(qp).normalize();
        joint.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
        joint.quaternion.normalize();
      }
    }
  }

  /* ------------------------------------------------------------ 渲染 */

  requestRender() {
    if (!this._ready) return;
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this.render();
    });
  }

  render() {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  _setHandlesVisible(v) {
    this.handles.forEach((h) => { h.visible = v; });
    this.grid.visible = v && this.gridOn;
    this.shadow.visible = v;
  }

  _renderAt(w, h, setup, teardown) {
    const prevPR = this.renderer.getPixelRatio();
    const prevAspect = this.camera.aspect;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    setup && setup();
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    teardown && teardown();
    this.renderer.setPixelRatio(prevPR);
    this.renderer.setSize(this.viewW, this.viewH, false);
    this.camera.aspect = prevAspect;
    this.camera.updateProjectionMatrix();
    this.setBackground(this.bgMode);
    this.render();
    return url;
  }

  /** 普通 3D 参考图（当前背景色），返回 { url, w, h } */
  exportPNG() {
    const w = this.exportPx.w, h = this.exportPx.h;
    return { url: this._renderAt(w, h), w: w, h: h };
  }

  /** 深度 / 法线图（黑底，去掉网格与手柄），返回 { url, w, h } */
  exportMap(kind) {
    const w = this.exportPx.w, h = this.exportPx.h;
    const prevBg = this.scene.background;
    const prevNear = this.camera.near, prevFar = this.camera.far;
    const url = this._renderAt(w, h, () => {
      this._setHandlesVisible(false);
      this.scene.background = new THREE.Color(0x000000);
      if (kind === 'depth') {
        // 把 near / far 收紧到人偶所在深度区间，否则整张图会接近全黑
        this.camera.near = Math.max(0.05, this.cam.dist - 0.95);
        this.camera.far = this.cam.dist + 0.95;
        this.camera.updateProjectionMatrix();
      }
      this.scene.overrideMaterial = kind === 'depth'
        ? new THREE.MeshDepthMaterial()
        : new THREE.MeshNormalMaterial();
    }, () => {
      this.scene.overrideMaterial = null;
      this.scene.background = prevBg;
      this.camera.near = prevNear;
      this.camera.far = prevFar;
      this.camera.updateProjectionMatrix();
      this._setHandlesVisible(true);
    });
    return { url: url, w: w, h: h };
  }

  /** OpenPose 18 关键点世界坐标（COCO-18 顺序） */
  openposePoints() {
    this._updateAllMatrix();
    const w = (id, x, y, z) => this.bones[id].localToWorld(new THREE.Vector3(x, y, z));
    const head = 'head', chest = 'chest';
    return {
      names: ['nose', 'neck', 'rShoulder', 'rElbow', 'rWrist', 'lShoulder', 'lElbow', 'lWrist',
        'rHip', 'rKnee', 'rAnkle', 'lHip', 'lKnee', 'lAnkle', 'rEye', 'lEye', 'rEar', 'lEar'],
      pts: [
        w(head, 0, 0.12, 0.11),
        w(chest, 0, 0.43, 0),
        w('rightUpperArm', 0, 0, 0),
        w('rightForearm', 0, 0, 0),
        w('rightHand', 0, 0, 0),
        w('leftUpperArm', 0, 0, 0),
        w('leftForearm', 0, 0, 0),
        w('leftHand', 0, 0, 0),
        w('rightThigh', 0, 0, 0),
        w('rightLowerLeg', 0, 0, 0),
        w('rightLowerLeg', 0, -0.43, 0),
        w('leftThigh', 0, 0, 0),
        w('leftLowerLeg', 0, 0, 0),
        w('leftLowerLeg', 0, -0.43, 0),
        w(head, -0.04, 0.165, 0.095),
        w(head, 0.04, 0.165, 0.095),
        w(head, -0.1, 0.145, 0),
        w(head, 0.1, 0.145, 0),
      ],
    };
  }

  _projectPoints(pts, w, h) {
    const prevAspect = this.camera.aspect;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    const rect = this.canvas.getBoundingClientRect();
    const out = pts.map((p) => {
      const v = p.clone().project(this.camera);
      return {
        x: (v.x * 0.5 + 0.5) * w,
        y: (1 - (v.y * 0.5 + 0.5)) * h,
        z: v.z,
      };
    });
    this.camera.aspect = prevAspect;
    this.camera.updateProjectionMatrix();
    return out;
  }

  /** OpenPose 骨架图（黑底彩线），返回 { canvas, url, w, h } */
  exportOpenPose() {
    const w = this.exportPx.w, h = this.exportPx.h;
    const data = this.openposePoints();
    const pts = this._projectPoints(data.pts, w, h);

    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const lineW = Math.max(2, Math.round(h / 105));
    const dotR = Math.max(2.5, h / 92);
    ctx.lineCap = 'round';
    OPENPOSE_LIMBS.forEach((L) => {
      const a = pts[L[0]], b = pts[L[1]];
      ctx.strokeStyle = L[2];
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
    ctx.fillStyle = '#fff';
    pts.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
      ctx.fill();
    });
    return { canvas: cv, url: cv.toDataURL('image/png'), w: w, h: h, points: pts };
  }

  /** OpenPose 关键点 JSON（像素坐标） */
  exportOpenPoseJSON() {
    const w = this.exportPx.w, h = this.exportPx.h;
    const data = this.openposePoints();
    const pts = this._projectPoints(data.pts, w, h);
    return {
      width: w,
      height: h,
      keypoints: pts.map((p, i) => ({ name: data.names[i], x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, confidence: 1 })),
      limbs: OPENPOSE_LIMBS.map((L) => [L[0], L[1]]),
    };
  }
}

function round2(v) { return Math.round(v * 100) / 100 || 0; }