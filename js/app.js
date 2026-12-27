/* ==========================================================================
   AI Tag 工坊 —— 交互层
   - 标签库：25 个分类 / 分组渲染、跨分类搜索、中英切换、R18 门控
   - 已选区：点击加入、拖拽排序、± 加权、删除、撤销
   - 输出：正面 / 负面提示词生成、模板套用、复制、本地持久化
   ========================================================================== */
(function () {
  "use strict";

  var CATS = window.AITAG_CATEGORIES || [];
  var TEMPLATES = window.AITAG_TEMPLATES || [];
  var NEGATIVES = window.AITAG_NEGATIVES || [];
  var COMBOS = window.AITAG_COMBOS || [];
  var LS_KEY = "aitag01.v2";

  var DEFAULT_NEG = (NEGATIVES[0] && NEGATIVES[0].text) ||
    "lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, " +
    "worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry, bad feet,";

  /* ---------------- 工具 ---------------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toast(msg, type) {
    var wrap = $("#toast-wrap");
    if (!wrap) return;
    var el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = msg;
    // 最多同时显示 3 条，连续点选时不会糊住画面
    while (wrap.children.length >= 3) wrap.removeChild(wrap.firstChild);
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = "opacity .25s, transform .25s";
      el.style.opacity = "0";
      el.style.transform = "translateY(-6px)";
      setTimeout(function () { el.remove(); }, 260);
    }, 1400);
  }

  function normPrompt(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .replace(/\s*,\s*/g, ", ")
      .replace(/(?:\s*,\s*)+/g, ", ")
      .replace(/^[\s,]+|[\s,]+$/g, "");
  }

  function isWrapped(t) {
    return (/^\{.*\}$/.test(t) || /^\(.*\)$/.test(t) || /^\[.*\]$/.test(t));
  }
  function unwrap(t) {
    return isWrapped(t) ? t.slice(1, -1) : t;
  }

  /* ---------------- 状态 ---------------- */

  var DEFAULTS = {
    catId: CATS.length ? CATS[0].id : "",
    query: "",
    selected: [],
    positive: "",
    negative: DEFAULT_NEG,
    negPreset: "general",
    theme: null,
    settings: {
      en: true,
      zh: true,
      minus: false,
      plus: false,
      del: true,
      weight: "brace" // brace -> { } ; paren -> ( )
    }
  };

  var state = loadState();
  var history = [];

  function loadState() {
    var base = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      for (var k in base) {
        if (saved[k] !== undefined) base[k] = saved[k];
      }
      base.settings = Object.assign({}, DEFAULTS.settings, saved.settings || {});
      if (!Array.isArray(base.selected)) base.selected = [];
      if (!Array.isArray(base.positive)) base.positive = String(base.positive || "");
      return base;
    } catch (e) {
      return base;
    }
  }

  var saveTimer = null;
  var COLAB_URL = "https://colab.research.google.com/drive/1I-nfNgjA0616sGz6vD8rbXpyDPWq8BWS?usp=sharing";
  var COLAB_MAX = 3000;   // 单个参数上限，避免 URL 过长打不开

  function clipParam(text) {
    var s = (text || "").trim();
    if (s.length <= COLAB_MAX) return s;
    return s.slice(0, COLAB_MAX);
  }

  /* Colab 链接：每次正/负面提示词变化就重建，保证打开时带的是当前内容 */
  function syncColab() {
    var a = $("#btn-colab");
    if (!a) return;
    var pos = clipParam($("#positive") ? $("#positive").value : state.positive);
    var neg = clipParam($("#negative") ? $("#negative").value : state.negative);
    a.href = COLAB_URL
      + "&Positive=" + encodeURIComponent(pos)
      + "&Negative=" + encodeURIComponent(neg);
    a.title = "把当前正面 / 负面提示词带到 Colab 生成（正面 " + pos.length + " 字，负面 " + neg.length + " 字）";
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式忽略 */ }
    }, 200);
  }

  function pushHistory() {
    history.push(JSON.stringify(state.selected));
    if (history.length > 40) history.shift();
    syncUndo();
  }
  function syncUndo() {
    var btn = $("#btn-undo");
    if (btn) btn.disabled = history.length === 0;
  }

  /* ---------------- 主题 ---------------- */

  function resolveTheme() {
    if (state.theme === "light" || state.theme === "dark") return state.theme;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", resolveTheme());
    var btn = $("#btn-theme");
    if (btn) btn.textContent = resolveTheme() === "dark" ? "浅色" : "深色";
  }

  /* ---------------- 渲染：分类页签 ---------------- */

  // 分类一律常驻显示；R18 的标签内容需先确认才渲染
  function catVisible() {
    return true;
  }

  function renderTabs() {
    var box = $("#cat-tabs");
    if (!box) return;
    var total = 0;
    box.innerHTML = CATS.filter(catVisible).map(function (c) {
      var n = 0;
      c.groups.forEach(function (g) { n += g.tags.length; });
      total += n;
      var on = (!state.query && c.id === state.catId) ? " on" : "";
      return '<button class="tab' + on + '" data-cat="' + esc(c.id) + '">' +
        esc(c.name) + '<span class="n">' + n + "</span></button>";
    }).join("");
    var libCount = $("#lib-count");
    if (libCount) libCount.textContent = (state.query ? "搜索" : "共 " + total + " 条");
  }

  /* ---------------- 渲染：标签 ---------------- */

  function renderTags() {
    var panel = $("#tag-panel");
    if (!panel) return;
    var q = state.query.trim().toLowerCase();

    if (q) { renderSearch(panel, q); return; }

    var cat = CATS.filter(function (c) { return c.id === state.catId; })[0] || CATS[0];
    if (!cat) { panel.innerHTML = '<div class="empty">还没有标签数据</div>'; return; }

    var html = "";
    if (cat.desc) {
      html += '<div class="empty" style="padding:10px 2px 2px;text-align:left;font-size:12px;color:var(--muted)">' +
        esc(cat.desc) + "</div>";
    }
    cat.groups.forEach(function (g) {
      html += '<div class="group"><div class="group-head">' + esc(g.name) +
        '<span class="count" style="font:500 10.5px/1 var(--mono);color:var(--muted)">' + g.tags.length + "</span>" +
        "</div><div class=\"tag-list\">";
      g.tags.forEach(function (t) {
        html += tagHtml(t, null);
      });
      html += "</div></div>";
    });
    panel.innerHTML = html;
    markSelected();
  }

  function renderSearch(panel, q) {
    var hits = [];
    var cap = 400;
    CATS.forEach(function (c) {
      if (!catVisible(c)) return;
      c.groups.forEach(function (g) {
        g.tags.forEach(function (t) {
          if (hits.length >= cap) return;
          if ((t.en + " " + t.zh).toLowerCase().indexOf(q) >= 0) {
            hits.push({ en: t.en, zh: t.zh, neg: t.neg, insert: t.insert, cat: c.name });
          }
        });
      });
    });
    if (!hits.length) {
      panel.innerHTML = '<div class="empty">没有匹配「' + esc(state.query) + "」的标签<br>" +
        '<span style="font-size:12px">试试英文 tag、中文释义，或换个关键词</span></div>';
      return;
    }
    panel.innerHTML = '<div class="group"><div class="group-head">搜索结果 · ' + hits.length +
      (hits.length >= cap ? "+" : "") + "</div><div class=\"tag-list\">" +
      hits.map(function (t) { return tagHtml(t, t.cat); }).join("") +
      "</div></div>";
    markSelected();
  }

  /* ---------------- 颜色色块：配色·色彩（mjcolor）分类前的小方块 ---------------- */

  var COLOR_BASE = {
    "white": "#ffffff", "gray": "#9aa0a6", "black": "#1c1d21", "brown": "#8b5a2b",
    "maroon": "#7b1d2b", "red": "#e53935", "scarlet": "#d32f2f", "orange": "#f57c00",
    "yellow": "#fdd835", "lime": "#9ccc65", "olive-green": "#6b8e23", "green": "#2e9e4f",
    "cyan": "#00acc1", "aqua": "#26c6da", "blue": "#1e88e5", "purple": "#8e24aa",
    "magenta": "#d81b60", "pink": "#f48fb1"
  };
  var COLOR_DIRECT = {
    "white": "#ffffff", "light-gray": "#c3c9d1", "dark-gray": "#5c6470",
    "scarlet": "#d32f2f", "olive-green": "#6b8e23", "aqua": "#26c6da"
  };
  var COLOR_EXTRA = {
    "Spectrum": "linear-gradient(90deg,#e53935,#f57c00,#fdd835,#43a047,#1e88e5,#8e24aa)",
    "Color Wheel": "conic-gradient(#e53935,#f57c00,#fdd835,#43a047,#00acc1,#1e88e5,#8e24aa,#e53935)",
    "Variegated": "linear-gradient(135deg,#e53935 0 25%,#fdd835 25% 50%,#43a047 50% 75%,#1e88e5 75% 100%)"
  };
  var COLOR_TAG_SET = null;

  function hexToHsl(hex) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    var rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return "#" + rgb.map(function (v) { var n = Math.round((v + m) * 255); return (n < 16 ? "0" : "") + n.toString(16); }).join("");
  }

  /** 返回标签对应的色块背景（十六进制或渐变），非颜色标签返回空串 */
  function colorSwatch(en) {
    if (COLOR_EXTRA[en]) return COLOR_EXTRA[en];
    var key = String(en || "").toLowerCase();
    if (COLOR_DIRECT[key]) return COLOR_DIRECT[key];
    var m = /^(dark|light|vivid)-(.+)$/.exec(key);
    if (!m) return "";
    var base = COLOR_BASE[m[2]];
    if (!base) return "";
    var hsl = hexToHsl(base), h = hsl[0], s = hsl[1], l = hsl[2];
    if (m[1] === "dark") { s = Math.min(100, s * 1.05); l = Math.max(6, l * 0.42); }
    else if (m[1] === "light") { l = l + (100 - l) * 0.55; s = s * 0.9; }
    else { s = Math.max(s, 88); l = Math.min(58, Math.max(46, l)); }
    return hslToHex(h, s, l);
  }

  function isColorCategoryTag(en) {
    if (!COLOR_TAG_SET) {
      COLOR_TAG_SET = {};
      CATS.forEach(function (c) {
        if (c.id !== "mjcolor") return;
        c.groups.forEach(function (g) { g.tags.forEach(function (t) { COLOR_TAG_SET[t.en] = 1; }); });
      });
    }
    return !!COLOR_TAG_SET[en];
  }

  function swatchHtml(en) {
    if (!isColorCategoryTag(en)) return "";
    var bg = colorSwatch(en);
    if (!bg) return "";
    return '<span class="swatch" style="background:' + bg + '" aria-hidden="true"></span>';
  }

  var ON_MAP = {};
  function tagHtml(t, catName) {
    var cls = "tag";
    if (t.neg) cls += " neg";
    if (t.insert) cls += " syntax";
    if (!t.neg && ON_MAP[t.en]) cls += " on";
    var en = '<span class="en">' + esc(t.en) + "</span>";
    var zh = state.settings.zh && t.zh ? '<span class="zh">' + esc(t.zh) + "</span>" : "";
    var badge = t.neg ? '<span class="badge">负</span>' : (t.insert ? '<span class="badge">语法</span>' : "");
    var cat = catName ? '<span class="cat">' + esc(catName) + "</span>" : "";
    if (!state.settings.en) en = "";
    return '<button class="' + cls + '" data-en="' + esc(t.en) + '" data-zh="' + esc(t.zh || "") +
      '"' + (t.neg ? ' data-neg="1"' : "") + (t.insert ? ' data-insert="1"' : "") +
      ' title="' + esc(t.en + (t.zh ? " · " + t.zh : "")) + '">' + swatchHtml(t.en) + en + zh + badge + cat + "</button>";
  }

  function markSelected() {
    ON_MAP = {};
    state.selected.forEach(function (t) { ON_MAP[t.en] = true; });
    $$("#tag-panel .tag").forEach(function (el) {
      el.classList.toggle("on", !!ON_MAP[el.getAttribute("data-en")]);
    });
  }

  /* ---------------- 已选区 ---------------- */

  function addTag(en, zh) {
    if (!en) return;
    if (state.selected.some(function (t) { return t.en === en; })) return;
    pushHistory();
    state.selected.push({ en: en, zh: zh || "" });
    commitSelection();
  }

  // 负面词库里的标签不进已选区，直接追加到负面提示词
  function addNegativeTag(en) {
    var ta = $("#negative");
    if (!ta) return;
    var cur = normPrompt(ta.value);
    if (cur.toLowerCase().indexOf(en.toLowerCase()) >= 0) { toast("负面词里已经有了", "warn"); return; }
    var next = normPrompt(cur ? cur + ", " + en : en);
    ta.value = next;
    state.negative = next;
    state.negPreset = "custom";
    var sel = $("#neg-preset");
    if (sel) sel.value = "custom";
    save();
    toast("已加入负面词 · " + en, "ok");
    renderStats(state.positive);
  }

  function removeTag(en) {
    var i = state.selected.findIndex(function (t) { return t.en === en; });
    if (i < 0) return;
    pushHistory();
    state.selected.splice(i, 1);
    commitSelection();
  }

  function toggleTag(en, zh) {
    if (ON_MAP[en]) removeTag(en); else addTag(en, zh);
  }

  function commitSelection() {
    renderSelected();
    markSelected();
    generatePositive(true);
    syncColab();
    save();
  }

  function weightPair() {
    return state.settings.weight === "paren" ? ["(", ")"] : ["{", "}"];
  }

  function applyWeight(en, mode) {
    var idx = state.selected.findIndex(function (t) { return t.en === en; });
    if (idx < 0) return;
    var cur = state.selected[idx].en;
    var next;
    if (mode === "plus") {
      var p = weightPair();
      next = (/^\[.*\]$/.test(cur) || /^\{.*\}$/.test(cur) || /^\(.*\)$/.test(cur)) ? unwrap(cur) : p[0] + cur + p[1];
    } else {
      next = (/^\{.*\}$/.test(cur) || /^\(.*\)$/.test(cur)) ? unwrap(cur) : (/^\[.*\]$/.test(cur) ? cur : "[" + cur + "]");
    }
    if (next === cur) return;
    pushHistory();
    state.selected[idx].en = next;
    commitSelection();
  }

  function moveChip(en, dir) {
    var i = state.selected.findIndex(function (t) { return t.en === en; });
    if (i < 0) return;
    var j = i + dir;
    if (j < 0 || j >= state.selected.length) return;
    pushHistory();
    var tmp = state.selected[i];
    state.selected[i] = state.selected[j];
    state.selected[j] = tmp;
    commitSelection();
  }

  function renderSelected() {
    var box = $("#selected");
    if (!box) return;
    var s = state.settings;
    if (!state.selected.length) {
      box.innerHTML = '<div class="hint">点左侧标签加入，拖拽可调整顺序；顺序越靠前权重越优先。</div>';
    } else {
      box.innerHTML = state.selected.map(function (t, i) {
        var zh = (s.zh && t.zh) ? '<span class="chip-zh">' + esc(t.zh) + "</span>" : "";
        var b = "";
        if (s.minus) b += '<button class="chip-b" data-act="minus" title="降权 [-]">−</button>';
        if (s.plus) b += '<button class="chip-b" data-act="plus" title="加权 { }">+</button>';
        b += '<button class="chip-b" data-act="left" title="前移">‹</button>';
        b += '<button class="chip-b" data-act="right" title="后移">›</button>';
        if (s.del) b += '<button class="chip-b del" data-act="del" title="删除">×</button>';
        return '<div class="chip" draggable="true" data-en="' + esc(t.en) + '" data-i="' + i + '">' +
          '<span class="chip-text">' + esc(t.en) + "</span>" + zh + b + "</div>";
      }).join("");
    }
    var cnt = $("#sel-count");
    if (cnt) cnt.textContent = state.selected.length ? state.selected.length + " 个" : "空";
    scheduleFit();
  }

  /* ---------------- 输出 ---------------- */

  function generatePositive(fill) {
    var text = normPrompt(state.selected.map(function (t) { return t.en; }).join(", "));
    if (fill) {
      var ta = $("#positive");
      if (ta) ta.value = text;
    }
    state.positive = text;
    renderStats(text);
  }

  function renderStats(text) {
    var meta = $("#positive-meta");
    if (!meta) return;
    var chars = String(text || "").length;
    meta.innerHTML = "<span>标签 " + state.selected.length + "</span><span>" +
      chars + " 字符</span><span>≈" + Math.max(0, Math.round(chars / 3.6)) + " tk</span>";
  }

  /* ---------------- 生成区高度分配 ----------------
     右侧卡片固定为「窗口高度 - 顶栏 - 页脚」，内部不滚动：
     已选区按内容量取高（限幅 78 ~ 42%），剩余高度按 55/45 分给正面与负面文本框；
     分配后若仍有溢出，再从负面文本框里扣，保证永不出滚动条。
  ---------------------------------------------------- */
  function fitComposer() {
    var body = $(".composer-body");
    var sel = $("#selected");
    var pos = $("#positive");
    var neg = $("#negative");
    if (!body || !sel || !pos || !neg) return;

    if (window.matchMedia("(max-width: 1080px)").matches) {
      [sel, pos, neg].forEach(function (el) {
        el.style.height = "";
        el.style.minHeight = "";
      });
      return;
    }

    var cs = window.getComputedStyle(body);
    var padV = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    var usable = body.clientHeight - padV;
    if (usable <= 0) return;

    var ext = $(".gen-ext", body);
    var unitGap = parseFloat(cs.rowGap || cs.gap) || 10;
    var gap = unitGap * (ext ? 3 : 2);   // 已选区 / 正面 / 负面 /（Colab 行）之间的间距
    var selBlock = $(".selected-block", body);
    var fields = $$(".field", body);
    var extChrome = ext ? ext.getBoundingClientRect().height : 0;

    // 两个字段里除 textarea 之外的高度（标题行 + 按钮行 + 边距）
    var fieldChrome = 0;
    fields.forEach(function (f) {
      var ta = f.querySelector("textarea");
      f.style.flex = "0 0 auto";
      if (ta) { ta.style.height = "0px"; ta.style.minHeight = "0px"; }
      fieldChrome += f.getBoundingClientRect().height;
    });
    // 量完把临时 min-height 还原，交给样式表控制
    fields.forEach(function (f) {
      var ta = f.querySelector("textarea");
      if (ta) ta.style.minHeight = "";
    });

    // 已选区里除 #selected 之外的高度（标题行）
    var selChrome = 0;
    if (selBlock) {
      sel.style.height = "0px";
      selChrome = selBlock.getBoundingClientRect().height - (parseFloat(getComputedStyle(sel).borderTopWidth) || 0);
    }

    // 已选区高度：按内容量，且不超过「留给文本框最少 88px」后的余量
    sel.style.height = "auto";
    var need = Math.round(sel.getBoundingClientRect().height);
    var budget = usable - gap - fieldChrome - extChrome - selChrome - 150;
    var maxSel = Math.max(96, Math.round(usable * 0.30));
    var selH = Math.min(Math.max(need, 78), maxSel, Math.max(56, budget));
    sel.style.height = Math.round(selH) + "px";

    var avail = usable - gap - fieldChrome - extChrome - selChrome - selH;

    // 正面略高于负面；空间极小时两者对半分（下限 40px，仍不足则由内部滚动兜住）
    var posH, negH;
    if (avail >= 140) {
      posH = Math.max(66, Math.round(avail * 0.55));
      negH = Math.max(66, avail - posH);
    } else {
      posH = Math.max(40, Math.round(avail / 2));
      negH = Math.max(40, avail - posH);
    }
    pos.style.height = posH + "px";
    neg.style.height = negH + "px";

    // 剩一点空间时继续撑开，保证右侧卡片底部不留空档
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    var lastField = ext || fields[fields.length - 1];
    if (lastField) {
      var slack = Math.round(body.getBoundingClientRect().bottom - padBottom - lastField.getBoundingClientRect().bottom);
      if (slack > 4) {
        var addNeg = Math.floor(slack * 0.6);
        posH += slack - addNeg;
        negH += addNeg;
        pos.style.height = posH + "px";
        neg.style.height = negH + "px";
      }
    }

    // 兜底：仍有溢出就依次从负面、正面里扣
    [
      [neg, "negH", 40],
      [pos, "posH", 40]
    ].forEach(function (item) {
      var el = item[0];
      var h = item[1] === "negH" ? negH : posH;
      var over = body.scrollHeight - body.clientHeight;
      if (over > 0 && h > item[2]) {
        var cut = Math.min(over + 1, h - item[2]);
        h -= cut;
        el.style.height = h + "px";
      }
      if (item[1] === "negH") negH = h; else posH = h;
    });
  }

  var fitTimer = null;
  function scheduleFit() {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fitComposer, 40);
  }

  /* ---------------- 渲染主流程 ---------------- */

  function renderAll() {
    renderTabs();
    renderTags();
    renderSelected();
    syncSettingsUI();
    syncUndo();
  }

  /* ---------------- 开关 UI ---------------- */

  var TOGGLE_KEYS = ["en", "zh", "minus", "plus", "del"];
  var SWITCH_TEXT = {
    en: "显示英文", zh: "显示中文", minus: "降权 −", plus: "加权 +",
    del: "删除 ×"
  };

  function buildSettings() {
    var grid = $("#settings-grid");
    if (!grid) return;
    var html = TOGGLE_KEYS.map(function (k) {
      return '<label class="toggle"><input type="checkbox" data-toggle="' + k + '">' +
        '<span class="switch"></span><span class="toggle-label">' + SWITCH_TEXT[k] + "</span></label>";
    }).join("");
    html += '<div class="seg" id="weight-seg">' +
      '<button data-weight="brace">{ } 加权</button>' +
      '<button data-weight="paren">( ) 加权</button></div>';
    grid.innerHTML = html;
  }

  function syncSettingsUI() {
    $$("#settings-grid [data-toggle]").forEach(function (el) {
      el.checked = !!state.settings[el.getAttribute("data-toggle")];
    });
    $$("#weight-seg button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-weight") === state.settings.weight);
    });
  }

  /* ---------------- 弹窗 ---------------- */

  function openModal(id) {
    var m = $(id);
    if (!m) return;
    m.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeModals() {
    $$(".modal.open").forEach(function (m) { m.classList.remove("open"); });
    document.body.style.overflow = "";
  }

  function renderTemplates() {
    var box = $("#tpl-grid");
    if (!box) return;

    var SECTIONS = [
      { key: "base", title: "基础模板", hint: "常见题材的成套起点" },
      { key: "s", title: "风格配方 · A1111 styles.csv", hint: "一句话换画风，正负成对" },
      { key: "p", title: "具名预设", hint: "影视 / 摄影圈常见叫法" },
      { key: "f", title: "结构框架", hint: "按题材拆格子，逐格填词" }
    ];

    function card(t) {
      return '<div class="tpl">' +
        "<h3>" + esc(t.name) + "</h3>" +
        "<p>" + esc(t.desc || "") + "</p>" +
        '<div class="tpl-tags">' + esc(t.tags.join(", ")) + "</div>" +
        '<div class="tpl-foot">' +
        '<button class="mini primary" data-tpl="' + esc(t.id) + '">套用</button>' +
        '<button class="mini" data-tpl-copy="' + esc(t.id) + '">只复制</button>' +
        "</div></div>";
    }

    var html = SECTIONS.map(function (sec) {
      var items = TEMPLATES.filter(function (t) {
        var id = String(t.id || "");
        return sec.key === "base" ? !/^(s-|p-|f-)/.test(id) : id.indexOf(sec.key + "-") === 0;
      });
      if (!items.length) return "";
      return '<div class="tpl-sec"><h2>' + esc(sec.title) + '</h2><span>' + esc(sec.hint) +
        " · " + items.length + " 个</span></div>" + items.map(card).join("");
    }).join("");

    html += COMBOS.map(function (c, i) {
      return '<div class="tpl">' +
        "<h3>" + esc(c.name) + "</h3>" +
        "<p>" + esc(c.desc || "") + "</p>" +
        '<div class="tpl-tags">' + esc(c.text) + "</div>" +
        '<div class="tpl-foot"><button class="mini" data-combo-copy="' + i + '">复制长串</button></div>' +
        "</div>";
    }).join("");

    box.innerHTML = html;
  }

  function applyTemplate(id) {
    var tpl = TEMPLATES.filter(function (t) { return t.id === id; })[0];
    if (!tpl) return;
    pushHistory();
    state.selected = tpl.tags.map(function (en) { return { en: en, zh: "" }; });
    var neg = NEGATIVES.filter(function (n) { return n.id === tpl.negative; })[0];
    if (neg) { state.negative = neg.text; state.negPreset = neg.id; syncNegativeUI(); }
    commitSelection();
    closeModals();
    toast("已套用「" + tpl.name + "」", "ok");
  }

  /* ---------------- 负面词 ---------------- */

  function syncNegativeUI() {
    syncColab();
    var ta = $("#negative");
    if (ta) ta.value = state.negative || "";
    var sel = $("#neg-preset");
    if (sel) sel.value = state.negPreset || "custom";
  }

  function buildNegativePresets() {
    var sel = $("#neg-preset");
    if (!sel) return;
    sel.innerHTML = NEGATIVES.map(function (n) {
      return '<option value="' + esc(n.id) + '">' + esc(n.name) + "</option>";
    }).join("") + '<option value="custom">自定义</option>';
  }

  /* ---------------- 复制 ---------------- */

  function copyText(text, label) {
    text = text == null ? "" : String(text);
    if (!text.trim()) { toast("内容是空的", "warn"); return; }
    var done = function () { toast((label || "已复制") + " · " + text.length + " 字符", "ok"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        done();
      } catch (e) { toast("复制失败，请手动选择文本", "err"); }
    }
  }

  /* ---------------- 事件绑定 ---------------- */

  function bind() {
    // 分类页签
    $("#cat-tabs").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.catId = btn.getAttribute("data-cat");
      state.query = "";
      $("#search-input").value = "";
      $("#search-clear").classList.remove("show");
      renderTabs();
      renderTags();
      save();
    });

    // 标签点击 / 已选区按钮
    $("#tag-panel").addEventListener("click", function (e) {
      var tag = e.target.closest(".tag");
      if (!tag) return;
      var en = tag.getAttribute("data-en");
      var zh = tag.getAttribute("data-zh") || "";
      if (tag.getAttribute("data-neg")) { addNegativeTag(en); return; }
      var had = !!ON_MAP[en];
      toggleTag(en, zh);
      // 标签增删本身在已选区里有即时反馈，这里不再弹气泡，避免连续点选时糊屏
      if (had) state.lastPulse = "removed"; else state.lastPulse = "added";
    });

    $("#selected").addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (!b) return;
      var chip = b.closest(".chip");
      var en = chip.getAttribute("data-en");
      var act = b.getAttribute("data-act");
      if (act === "del") removeTag(en);
      else if (act === "minus") applyWeight(en, "minus");
      else if (act === "plus") applyWeight(en, "plus");
      else if (act === "left") moveChip(en, -1);
      else if (act === "right") moveChip(en, 1);
    });

    // 拖拽排序
    var dragEl = null;
    var list = $("#selected");
    list.addEventListener("dragstart", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip) return;
      dragEl = chip;
      chip.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      try { e.dataTransfer.setData("text/plain", chip.getAttribute("data-en")); } catch (err) {}
    });
    list.addEventListener("dragend", function () {
      if (dragEl) dragEl.classList.remove("dragging");
      dragEl = null;
      list.classList.remove("drag-over");
    });
    list.addEventListener("dragover", function (e) {
      if (!dragEl) return;
      e.preventDefault();
      list.classList.add("drag-over");
    });
    list.addEventListener("dragleave", function () { list.classList.remove("drag-over"); });
    list.addEventListener("drop", function (e) {
      e.preventDefault();
      list.classList.remove("drag-over");
      var target = e.target.closest(".chip");
      if (!dragEl || !target || target === dragEl) return;
      var from = +dragEl.getAttribute("data-i");
      var to = +target.getAttribute("data-i");
      if (from === to) return;
      pushHistory();
      var item = state.selected.splice(from, 1)[0];
      state.selected.splice(to, 0, item);
      commitSelection();
    });

    // 搜索
    var input = $("#search-input");
    var clearBtn = $("#search-clear");
    input.addEventListener("input", function () {
      state.query = input.value.trim();
      clearBtn.classList.toggle("show", !!state.query);
      renderTabs();
      renderTags();
    });
    clearBtn.addEventListener("click", function () {
      input.value = "";
      state.query = "";
      clearBtn.classList.remove("show");
      input.focus();
      renderTabs();
      renderTags();
    });

    // 文本框
    $("#positive").addEventListener("input", function () {
      state.positive = this.value;
      renderStats(this.value);
      syncColab();
      save();
    });
    $("#negative").addEventListener("input", function () {
      state.negative = this.value;
      syncColab();
      state.negPreset = "custom";
      var sel = $("#neg-preset");
      if (sel) sel.value = "custom";
      save();
    });

    $("#neg-preset").addEventListener("change", function () {
      var id = this.value;
      state.negPreset = id;
      if (id === "custom") { save(); return; }
      var n = NEGATIVES.filter(function (x) { return x.id === id; })[0];
      if (n) {
        state.negative = n.text;
        $("#negative").value = n.text;
        toast("已套用「" + n.name + "」", "ok");
      }
      save();
    });

    // 顶部按钮
    $("#btn-settings").addEventListener("click", function () {
      $("#settings-panel").classList.toggle("open");
    });
    $("#btn-theme").addEventListener("click", function () {
      state.theme = resolveTheme() === "dark" ? "light" : "dark";
      applyTheme();
      save();
    });
    $("#btn-templates").addEventListener("click", function () {
      renderTemplates();
      openModal("#modal-tpl");
    });
    $("#btn-about").addEventListener("click", function () { openModal("#modal-about"); });
    function setAboutLang(zh) {
      var en = $("#about-en"), cn = $("#about-zh");
      if (!en || !cn) return;
      en.hidden = zh;
      cn.hidden = !zh;
    }
    var aboutModal = $("#modal-about");
    if (aboutModal) aboutModal.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.id) return;
      if (t.id === "about-lang-toggle") { e.preventDefault(); setAboutLang(true); }
      else if (t.id === "about-lang-toggle-zh") { e.preventDefault(); setAboutLang(false); }
    });

    document.addEventListener("click", function (e) {
      var closer = e.target.closest("[data-close]");
      if (closer) { closeModals(); return; }
      var m = e.target.closest(".modal");
      if (m && e.target === m) { closeModals(); }
    });

    // 弹窗内动作
    $("#modal-tpl").addEventListener("click", function (e) {
      var t = e.target.closest("[data-tpl]");
      if (t) { applyTemplate(t.getAttribute("data-tpl")); return; }
      var c = e.target.closest("[data-tpl-copy]");
      if (c) {
        var tp = TEMPLATES.filter(function (x) { return x.id === c.getAttribute("data-tpl-copy"); })[0];
        if (tp) copyText(tp.tags.join(", "), "模板已复制");
        return;
      }
      var cb = e.target.closest("[data-combo-copy]");
      if (cb) {
        var combo = COMBOS[+cb.getAttribute("data-combo-copy")];
        if (combo) copyText(combo.text, "组合已复制");
      }
    });

    // 操作按钮
    $("#btn-copy").addEventListener("click", function () { copyText($("#positive").value, "正面提示词已复制"); });
    $("#btn-clear").addEventListener("click", function () {
      if (!state.selected.length && !state.positive) return;
      pushHistory();
      state.selected = [];
      $("#positive").value = "";
      commitSelection();
      toast("已清空已选标签");
    });
    $("#btn-undo").addEventListener("click", function () {
      if (!history.length) return;
      state.selected = JSON.parse(history.pop());
      commitSelection();
      syncUndo();
      toast("已撤销");
    });
    $("#btn-copy-neg").addEventListener("click", function () { copyText($("#negative").value, "负面提示词已复制"); });
    $("#btn-default-neg").addEventListener("click", function () {
      state.negative = DEFAULT_NEG;
      state.negPreset = "general";
      syncNegativeUI();
    syncColab();
      save();
      toast("已恢复默认负面词");
    });
    $("#btn-clear-neg").addEventListener("click", function () {
      state.negative = "";
      state.negPreset = "custom";
      syncNegativeUI();
      save();
    });
    /* 点击 / 中键 / 键盘回车打开前，再按当前输入框重建一次链接，防止状态未同步或旧缓存 */
    var colabBtn = $("#btn-colab");
    if (colabBtn) {
      var preSync = function () { syncColab(); };
      colabBtn.addEventListener("pointerdown", preSync);
      colabBtn.addEventListener("click", preSync);
      colabBtn.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") preSync();
      });
    }
    $("#btn-export").addEventListener("click", function () {
      var pos = normPrompt($("#positive").value);
      var neg = normPrompt($("#negative").value);
      var text = "Positive:\n" + pos + "\n\nNegative:\n" + neg + "\n";
      var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      var d = new Date();
      var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
      a.href = URL.createObjectURL(blob);
      a.download = "aitag-" + stamp + ".txt";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast("已导出 txt", "ok");
    });

    // 开关
    $("#settings-grid").addEventListener("change", function (e) {
      var t = e.target.closest("[data-toggle]");
      if (!t) return;
      var k = t.getAttribute("data-toggle");
      state.settings[k] = t.checked;
      renderTabs();
      renderTags();
      renderSelected();
      save();
    });
    $("#settings-grid").addEventListener("click", function (e) {
      var w = e.target.closest("[data-weight]");
      if (!w) return;
      state.settings.weight = w.getAttribute("data-weight");
      syncSettingsUI();
      // 已选区里已经加过权的标签随开关一起换符号（只动整条被包裹的标签，避免改到 tag 内部的括号）
      state.selected.forEach(function (t) {
        if (!isWrapped(t.en)) return;
        var inner = unwrap(t.en);
        if (/^\[/.test(t.en)) { t.en = "[" + inner + "]"; return; }
        t.en = state.settings.weight === "paren" ? "(" + inner + ")" : "{" + inner + "}";
      });
      commitSelection();
      toast("加权符号已切换为 " + (state.settings.weight === "paren" ? "( )" : "{ }"));
    });

    // 键盘
    document.addEventListener("keydown", function (e) {
      if (document.body.classList.contains("pose-open")) return; // 姿势工坊打开时由它自己处理按键
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        $("#search-input").focus();
      } else if (e.key === "Escape") {
        closeModals();
        if ($("#search-input").value) { $("#search-input").value = ""; state.query = ""; renderTabs(); renderTags(); }
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        copyText($("#positive").value, "正面提示词已复制");
      }
    });

    // 系统主题跟随
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
        if (!state.theme) applyTheme();
      });
    }
  }

  /* ---------------- 对外接口（姿势工坊 pose/pose.js 联动） ---------------- */

  window.AITagApp = {
    // 把姿势工坊生成的标签串 / 姿势词加入已选区，随主提示词一起持久化与复制
    addPromptTag: function (en, zh) {
      en = normPrompt(en);
      if (!en) return false;
      if (state.selected.some(function (t) { return t.en === en; })) {
        toast("提示词里已经有了", "warn");
        return false;
      }
      pushHistory();
      state.selected.push({ en: en, zh: zh || "姿势" });
      commitSelection();
      toast("已加入已选标签 · " + en.length + " 字符", "ok");
      return true;
    },
    openPose: function () { var b = $("#btn-pose"); if (b) b.click(); }
  };

  /* ---------------- 标签悬停配图（IMGPrompt preview） ---------------- */

  var PV_MAP = null, pvEl = null, pvImg = null, pvOn = null, pvTimer = 0;

  function pvNorm(s) {
    return String(s == null ? "" : s).toLowerCase().replace(/[_\s\-]+/g, " ").trim();
  }

  function pvLookup(en) {
    if (!PV_MAP) {
      PV_MAP = {};
      var arr = window.AITAG_IMGPROMPT || [];
      for (var i = 0; i < arr.length; i++) {
        var t = arr[i];
        if (!t || !t[4]) continue;
        var k = pvNorm(t[0]);
        if (k && !PV_MAP[k]) PV_MAP[k] = t[4];
      }
    }
    return PV_MAP[pvNorm(en)] || "";
  }

  function pvHide() {
    clearTimeout(pvTimer);
    pvTimer = 0;
    if (pvEl) pvEl.hidden = true;
    pvOn = null;
  }

  function pvPlace(btn) {
    if (!pvEl || !btn) return;
    var r = btn.getBoundingClientRect();
    var w = pvEl.offsetWidth || 208, h = pvEl.offsetHeight || 240;
    var vw = window.innerWidth, vh = window.innerHeight;
    var left = r.right + 10;
    if (left + w > vw - 8) left = r.left - w - 10;
    if (left < 8) left = Math.max(8, Math.min(vw - w - 8, r.left));
    var top = r.top + r.height / 2 - h / 2;
    top = Math.max(8, Math.min(vh - h - 8, top));
    pvEl.style.left = Math.round(left) + "px";
    pvEl.style.top = Math.round(top) + "px";
  }

  function pvShow(btn) {
    var en = btn.getAttribute("data-en") || "";
    var url = pvLookup(en);
    if (!url) { pvHide(); return; }
    if (!pvEl) {
      pvEl = document.createElement("div");
      pvEl.className = "tag-preview";
      pvEl.hidden = true;
      pvEl.innerHTML = '<img alt="" referrerpolicy="no-referrer"><b></b><span></span>';
      document.body.appendChild(pvEl);
      pvImg = pvEl.querySelector("img");
      pvImg.addEventListener("error", pvHide);
      pvImg.addEventListener("load", function () { if (pvOn && pvEl && !pvEl.hidden) pvPlace(pvOn); });
    }
    if (pvOn !== btn) {
      pvOn = btn;
      pvImg.src = url;
      pvEl.querySelector("b").textContent = en;
      pvEl.querySelector("span").textContent = btn.getAttribute("data-zh") || "";
    }
    pvEl.hidden = false;
    pvPlace(btn);
  }

  function bindTagPreview() {
    var panel = $("#tag-panel");
    if (!panel) return;
    panel.addEventListener("mouseover", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest(".tag") : null;
      if (!btn || !panel.contains(btn) || btn === pvOn) return;
      clearTimeout(pvTimer);
      pvTimer = setTimeout(function () { pvShow(btn); }, 80);
    });
    panel.addEventListener("mouseout", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest(".tag") : null;
      if (!btn) return;
      if (e.relatedTarget && btn.contains(e.relatedTarget)) return;
      pvHide();
    });
    panel.addEventListener("scroll", pvHide, { passive: true });
    window.addEventListener("scroll", pvHide, { passive: true });
    window.addEventListener("resize", pvHide);
    document.addEventListener("pointerdown", pvHide, true);
  }

  /* ---------------- 启动 ---------------- */

  function boot() {
    if (!CATS.length) {
      $("#tag-panel").innerHTML = '<div class="empty">标签数据未加载（js/tags.js）</div>';
      return;
    }
    applyTheme();
    buildSettings();
    buildNegativePresets();
    renderAll();

    var pos = $("#positive");
    if (pos) {
      pos.value = state.positive || normPrompt(state.selected.map(function (t) { return t.en; }).join(", "));
      renderStats(pos.value);
    }
    syncNegativeUI();
    bind();
    bindTagPreview();
    fitComposer();
    window.addEventListener("resize", scheduleFit);
    window.addEventListener("orientationchange", function () { setTimeout(fitComposer, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitComposer);
    setTimeout(fitComposer, 300);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
