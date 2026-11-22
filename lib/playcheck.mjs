// playcheck：截演示页、验收图的同时，量一遍「人一眼看得出、测试抓不到」的毛病。
//
//   cirra-kit playcheck [--out <目录>] [--min-px 12] [--min-contrast 3] [--state <页面里的表达式>] -- <截图脚本> [它的参数…]
//   （等于 PLAYCHECK=1 node --import <这个文件的 file:// URL> <截图脚本> …，参数走环境变量 PLAYCHECK_*；
//    Windows 上 --import 后面要写 file:// URL，不能写 C:\ 路径，所以用 cirra-kit playcheck 省事）
//
// 不改截图脚本：用 --import 先装进同一个进程，改它拿到的 playwright（chromium.launch → 每个新页面）。
// 页面开之前装一段脚本，记下 canvas 上 fillText / strokeText 画的每一串字（跟着 drawImage 从离屏 canvas 搬到屏幕上的也算，
// 最多搬 8 手；clearRect、fillRect 只抹掉矩形 clip 里面的字）、页面报错；脚本每调一次 page.screenshot，先在页面里量一遍，再照常截。
//
// 每张图量这些（都是观察，不下结论；超没超阈值只是标出来，阈值你定）：
//   errors    页面报错（pageerror、console.error、window error、未处理的 Promise 拒绝），按条去重
//   text      每一串看得到的字：在哪（窗口里的 CSS 像素）、多大（字号的 CSS 像素）、和背后的对比度（WCAG）
//             背后：每张图多截一张不存盘的整窗口图（CSS 像素），取字框外面一圈像素亮度的中位数（DOM 字只在最近一个
//             不透明底色的祖先里取）；对比度两种算法取高的：字声明的颜色、字框里实际像素的第 90 百分位（描边、阴影算上）
//             不算：被不透明（或毛玻璃、大半不透明）的东西盖住的字、CSS 模糊滤镜下有意做虚的字（汇总里报跳过多少）、
//             被 overflow 整块裁掉的字；禁用的控件照记，不算 low
//   small     字高小于 --min-px（默认 12）     low       对比度低于 --min-contrast（默认 3）
//   outside   字框伸出窗口超过 1 像素           overlap   两串字的框交叠超过小的那个的 1/4（描边、阴影那种同一串字的重画不算）
//   nonfinite --state 给了表达式（比如 window.__S）时：遍历它（4 层、每层前 200 个键），找 NaN / Infinity 的路径
// 量不了的写 not_assessed 和原因，不当通过：比如 canvas 被跨域图弄脏了读不了像素、WebGL 画的字。
//
// 产物：<out>/playcheck.json（每张图的全部行）、<out>/playcheck.tsv（一行一个发现）；结束时打印汇总。
// 退出码照截图脚本自己的，playcheck 不因为发现问题改退出码（它只报观察）。
// 想法来自 Donchitos/Claude-Code-Game-Studios 的 .claude/scripts/one-shot-driver.js（MIT），这里按 Playwright 重写。
//
// 量不到的（要人看）：字画成图片（不是 fillText）、CSS 动画中间的样子、真桌面上的点穿和窗口、字被别的图盖住。

import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { inflateSync } from "node:zlib";

const env = process.env;
const OUT = resolve(env.PLAYCHECK_OUT || "playcheck");
const MIN_PX = Number(env.PLAYCHECK_MIN_PX) > 0 ? Number(env.PLAYCHECK_MIN_PX) : 12;
const MIN_CONTRAST = Number(env.PLAYCHECK_MIN_CONTRAST) > 0 ? Number(env.PLAYCHECK_MIN_CONTRAST) : 3;
const STATE = env.PLAYCHECK_STATE || "";

/** 装进页面的记录脚本（字符串化后 addInitScript；不能引用外面的变量）。 */
function instrument() {
  if (window.__playcheck) return;
  const pc = (window.__playcheck = { errors: [], texts: new WeakMap(), canvases: new Set() });
  addEventListener("error", (e) => pc.errors.push(`error: ${e.message || e.type}${e.filename ? ` @ ${e.filename}:${e.lineno}` : ""}`));
  addEventListener("unhandledrejection", (e) => pc.errors.push(`unhandledrejection: ${e.reason && (e.reason.stack || e.reason.message) || e.reason}`));

  // 每块画布一个 Map：同一串字画在同一处只留最新的一条（每帧重画、每帧整块搬运都不会越记越多）
  const list = (c) => {
    let l = pc.texts.get(c);
    if (!l) pc.texts.set(c, (l = new Map())), c instanceof HTMLCanvasElement && pc.canvases.add(new WeakRef(c));
    return l;
  };
  const put = (l, t) => {
    const k = `${t.text}|${Math.round(t.box[0])},${Math.round(t.box[1])},${Math.round(t.box[2])},${Math.round(t.box[3])}`;
    l.delete(k);
    l.set(k, t);
    if (l.size > 2000) l.delete(l.keys().next().value);
  };
  const tf = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  const boxOf = (m, x0, y0, x1, y1) => {
    const p = [tf(m, x0, y0), tf(m, x1, y0), tf(m, x0, y1), tf(m, x1, y1)];
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const P = CanvasRenderingContext2D.prototype;
  for (const kind of ["fillText", "strokeText"]) {
    const orig = P[kind];
    P[kind] = function (text, x, y, ...rest) {
      try {
        const s = String(text);
        if (s.trim()) {
          const mt = this.measureText(s);
          const m = this.getTransform();
          const box = boxOf(m, x - mt.actualBoundingBoxLeft, y - mt.actualBoundingBoxAscent, x + mt.actualBoundingBoxRight, y + mt.actualBoundingBoxDescent);
          const em = Number((/(\d+(?:\.\d+)?)px/.exec(this.font) || [])[1]) || mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent;
          const style = kind === "fillText" ? this.fillStyle : this.strokeStyle;
          put(list(this.canvas), { text: s, box, px: em * Math.hypot(m.c, m.d), color: typeof style === "string" ? style : null, alpha: this.globalAlpha, kind, hops: 0 });
        }
      } catch {}
      return orig.call(this, text, x, y, ...rest);
    };
  }
  // 裁剪：clearRect、fillRect 在 clip 里只动 clip 里面的像素（「只重画变了的格子」的画法就是先 clip 再整块擦、整屏背景重放），
  // 所以要知道当前 clip 多大。只认矩形路径（rect）裁出来的；裁剪路径里有别的形状就记成「不知道」，那时不删任何字。
  const clipState = new WeakMap();
  const st = (g) => {
    let s = clipState.get(g);
    if (!s) clipState.set(g, (s = { clip: null, stack: [], path: null, odd: false }));
    return s;
  };
  const meet = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  const hook = (name, fn) => {
    const orig = P[name];
    if (typeof orig !== "function") return;
    P[name] = function (...a) {
      try { fn.call(this, st(this), a); } catch {}
      return orig.apply(this, a);
    };
  };
  hook("save", (s) => s.stack.push(s.clip));
  hook("restore", (s) => { if (s.stack.length) s.clip = s.stack.pop(); });
  hook("reset", (s) => { s.clip = null; s.stack = []; s.path = null; s.odd = false; });
  hook("beginPath", (s) => { s.path = null; s.odd = false; });
  hook("rect", function (s, [x, y, w, h]) {
    const b = boxOf(this.getTransform(), x, y, x + w, y + h);
    s.path = s.path ? [Math.min(s.path[0], b[0]), Math.min(s.path[1], b[1]), Math.max(s.path[2], b[2]), Math.max(s.path[3], b[3])] : b;
  });
  for (const name of ["moveTo", "lineTo", "arc", "arcTo", "ellipse", "roundRect", "bezierCurveTo", "quadraticCurveTo"]) hook(name, (s) => { s.odd = true; });
  hook("clip", (s, a) => {
    const known = !a.some((v) => typeof Path2D === "function" && v instanceof Path2D) && !s.odd && s.path;
    s.clip = s.clip === "unknown" || !known ? "unknown" : s.clip ? meet(s.clip, s.path) : s.path;
  });
  // 盖住的：清掉或整块涂掉的地方（和 clip 相交的那块），里面原来的字作废
  for (const kind of ["clearRect", "fillRect"]) {
    const orig = P[kind];
    P[kind] = function (x, y, w, h) {
      try {
        const l = pc.texts.get(this.canvas);
        if (l && l.size && (kind === "clearRect" || (this.globalAlpha >= 1 && this.globalCompositeOperation === "source-over" && typeof this.fillStyle === "string"))) {
          let b = boxOf(this.getTransform(), x, y, x + w, y + h);
          const c = st(this).clip;
          if (c === "unknown") b = null;
          else if (c) b = meet(b, c);
          if (b) for (const [k, t] of l) if (t.box[0] >= b[0] - 0.5 && t.box[1] >= b[1] - 0.5 && t.box[2] <= b[2] + 0.5 && t.box[3] <= b[3] + 0.5) l.delete(k);
        }
      } catch {}
      return orig.apply(this, arguments);
    };
  }
  // 搬运：离屏 canvas 上的字跟着 drawImage 到目标上
  const drawImage = P.drawImage;
  P.drawImage = function (src, ...a) {
    try {
      const l = src && pc.texts.get(src);
      if (l && l.size) {
        const sw0 = src.width, sh0 = src.height;
        let sx = 0, sy = 0, sw = sw0, sh = sh0, dx, dy, dw, dh;
        if (a.length >= 8) [sx, sy, sw, sh, dx, dy, dw, dh] = a;
        else if (a.length >= 4) [dx, dy, dw, dh] = a;
        else [dx, dy] = a, dw = sw0, dh = sh0;
        const kx = dw / sw, ky = dh / sh, m = this.getTransform();
        const to = list(this.canvas);
        for (const t of l.values()) {
          if (t.hops >= 8) continue;
          const [x0, y0, x1, y1] = t.box;
          if (x1 < sx || y1 < sy || x0 > sx + sw || y0 > sy + sh) continue;
          const box = boxOf(m, dx + (x0 - sx) * kx, dy + (y0 - sy) * ky, dx + (x1 - sx) * kx, dy + (y1 - sy) * ky);
          put(to, { ...t, box, px: t.px * Math.abs(ky) * Math.hypot(m.c, m.d), alpha: t.alpha * this.globalAlpha, hops: t.hops + 1 });
        }
      }
    } catch {}
    return drawImage.call(this, src, ...a);
  };
  // 改 width / height 会清空画布
  for (const prop of ["width", "height"])
    for (const C of [HTMLCanvasElement, typeof OffscreenCanvas === "function" ? OffscreenCanvas : null].filter(Boolean)) {
      const d = Object.getOwnPropertyDescriptor(C.prototype, prop);
      if (!d || !d.set) continue;
      Object.defineProperty(C.prototype, prop, { ...d, set(v) { pc.texts.delete(this); return d.set.call(this, v); } });
    }
}

/** 截图前在页面里量（page.evaluate 的参数：{ clip, state }）。 */
function measure({ clip, state }) {
  const pc = window.__playcheck;
  const vw = innerWidth, vh = innerHeight;
  const parse = (c) => {
    if (!c) return null;
    const ctx = (measure.ctx ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true }));
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const inClip = (b) => !clip || (b[2] > clip.x && b[0] < clip.x + clip.width && b[3] > clip.y && b[1] < clip.y + clip.height);

  /** (cx, cy) 那一点上，在 target 前面、自己带不透明底色（或是图、画布、视频）的元素：有就是被盖住了。 */
  const covered = (target, cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= vw || cy >= vh) return false;
    for (const e of document.elementsFromPoint(cx, cy)) {
      if (e === target || target.contains(e) || e.contains(target)) return false;
      if (/^(IMG|CANVAS|VIDEO|SVG)$/i.test(e.tagName)) return true;
      const st = getComputedStyle(e);
      // 不透明底色，或者毛玻璃（backdrop-filter）、大半不透明的底色：后面的字本来就看不清，是有意盖住的
      if (st.backdropFilter && st.backdropFilter !== "none") return true;
      const c = parse(st.backgroundColor);
      if (c && c[3] >= 0.6) return true;
    }
    return false;
  };
  /** 自己或祖先带 CSS 模糊滤镜：有意做虚的（比如开着对话框时后面的棋盘），不量字号、对比度、交叠。 */
  const blurred = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (/blur\(/.test(getComputedStyle(e).filter)) return true;
    return false;
  };
  const texts = [];
  let blurredCount = 0;
  const add = (row, target) => {
    if (!inClip(row.box)) return;
    const cx = (row.box[0] + row.box[2]) / 2, cy = (row.box[1] + row.box[3]) / 2;
    if (covered(target, cx, cy)) return;
    if (blurred(target)) return void blurredCount++;
    row.box = row.box.map((v) => Math.round(v * 10) / 10);
    row.px = Math.round(row.px * 10) / 10;
    row.text = row.text.slice(0, 60);
    texts.push(row);
  };

  // canvas 上的字
  for (const ref of pc ? [...pc.canvases] : []) {
    const cv = ref.deref();
    if (!cv) { pc.canvases.delete(ref); continue; }
    if (!cv.isConnected) continue;
    const r = cv.getBoundingClientRect();
    const cs = getComputedStyle(cv);
    if (!r.width || !r.height || cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) continue;
    const kx = r.width / cv.width, ky = r.height / cv.height;
    const seen = new Map();
    for (const t of (pc.texts.get(cv) || new Map()).values()) seen.set(`${t.text}|${t.box.map(Math.round).join(",")}`, t);
    for (const t of seen.values()) {
      const fg = parse(t.color);
      add({ where: "canvas", text: t.text, box: [r.left + t.box[0] * kx, r.top + t.box[1] * ky, r.left + t.box[2] * kx, r.top + t.box[3] * ky], px: t.px * ky, kind: t.kind, fg: fg && [fg[0], fg[1], fg[2], fg[3] * t.alpha], within: [r.left, r.top, r.right, r.bottom] }, cv);
    }
  }

  // DOM 里的字
  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode()); ) {
    const s = n.nodeValue.replace(/\s+/g, " ").trim();
    if (!s) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript,template")) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== "visible" || Number(cs.opacity) === 0) continue;
    let hidden = false, alpha = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const o = Number(getComputedStyle(e).opacity);
      if (o === 0) { hidden = true; break; }
      alpha *= o;
    }
    if (hidden) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5);
    if (!rects.length) continue;
    // 被 overflow 裁掉、整块看不到的不算
    let clipBox = null;
    for (let e = el; e && e.nodeType === 1 && e !== document.body; e = e.parentElement) {
      const o = getComputedStyle(e);
      if (/(hidden|clip|auto|scroll)/.test(o.overflow + o.overflowX + o.overflowY)) {
        const q = e.getBoundingClientRect();
        clipBox = clipBox ? [Math.max(clipBox[0], q.left), Math.max(clipBox[1], q.top), Math.min(clipBox[2], q.right), Math.min(clipBox[3], q.bottom)] : [q.left, q.top, q.right, q.bottom];
      }
    }
    const fg = parse(cs.color);
    // 背后取色只在最近一个带不透明底色的祖先里取（贴着边的字不会取到外面去）
    let within = null;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c[3] > 0.95) { const q = e.getBoundingClientRect(); within = [q.left, q.top, q.right, q.bottom]; break; }
    }
    // 禁用的控件（WCAG 也不要求它的对比度）：照记，不算 low
    const disabled = !!el.closest(':disabled,[aria-disabled="true"],[inert]');
    for (const q of rects) {
      let b = [q.left, q.top, q.right, q.bottom];
      if (clipBox) {
        if (b[2] <= clipBox[0] || b[0] >= clipBox[2] || b[3] <= clipBox[1] || b[1] >= clipBox[3]) continue;
        // 只算看得见的那一截（被 overflow 裁掉的不算交叠、不算伸出窗口）
        b = [Math.max(b[0], clipBox[0]), Math.max(b[1], clipBox[1]), Math.min(b[2], clipBox[2]), Math.min(b[3], clipBox[3])];
      }
      add({ where: "dom", text: s, box: b, px: parseFloat(cs.fontSize), kind: el.tagName.toLowerCase(), fg: fg && [fg[0], fg[1], fg[2], fg[3] * alpha], within, ...(disabled ? { disabled } : {}) }, el);
    }
  }

  // 伸出窗口
  for (const t of texts) if (t.box[0] < -1 || t.box[1] < -1 || t.box[2] > vw + 1 || t.box[3] > vh + 1) t.outside = true;

  let nonfinite = null;
  if (state) {
    nonfinite = [];
    let root;
    try { root = (0, eval)(state); } catch (e) { nonfinite = { notAssessed: `--state 表达式出错：${e.message}` }; }
    const walk = (v, path, depth, seen) => {
      if (typeof v === "number" && !Number.isFinite(v)) nonfinite.push(path);
      if (!v || typeof v !== "object" || depth >= 4 || seen.has(v) || nonfinite.length > 50) return;
      seen.add(v);
      for (const k of Object.keys(v).slice(0, 200)) {
        let x;
        try { x = v[k]; } catch { continue; }
        walk(x, `${path}.${k}`, depth + 1, seen);
      }
    };
    if (Array.isArray(nonfinite)) {
      if (root === undefined) nonfinite = { notAssessed: `--state ${state} 是 undefined` };
      else walk(root, state, 0, new WeakSet());
    }
  }
  return { errors: pc ? pc.errors.splice(0) : ["not_assessed: 记录脚本没装上（页面在装之前就开了？）"], texts, blurred: blurredCount, nonfinite, viewport: [vw, vh] };
}

// ---- node 这一半：改 playwright ----

function findPlaywright() {
  const tries = [join(process.cwd(), "x.js"), import.meta.url, join(process.execPath, "..", "..", "lib", "node_modules", "x.js"), join(process.execPath, "..", "node_modules", "x.js")];
  for (const t of tries) {
    try {
      return createRequire(t)("playwright");
    } catch {}
  }
  return null;
}

/** 解 Chromium 截的 PNG（8 位、RGB 或 RGBA、不隔行），回 { w, h, px: Uint8Array RGBA }。 */
export function decodePng(buf) {
  let p = 8, w = 0, h = 0, type = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), tag = buf.toString("latin1", p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (tag === "IHDR") {
      w = d.readUInt32BE(0), h = d.readUInt32BE(4), type = d[9];
      if (d[8] !== 8 || d[12] !== 0 || (type !== 2 && type !== 6)) throw new Error(`PNG 格式不支持（位深 ${d[8]}、颜色类型 ${type}、隔行 ${d[12]}）`);
    } else if (tag === "IDAT") idat.push(d);
    else if (tag === "IEND") break;
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = type === 6 ? 4 : 3, stride = w * bpp;
  const cur = Buffer.alloc(stride), prev = Buffer.alloc(stride);
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      px[o] = cur[x * bpp], px[o + 1] = cur[x * bpp + 1], px[o + 2] = cur[x * bpp + 2], px[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    cur.copy(prev);
  }
  return { w, h, px };
}

const lum = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** 截图上字框外面一圈（圈宽约字高的 1/4，2–6 像素）的亮度中位数像素；框里多半是字自己。 */
export function ringBackground(img, box, within = null) {
  const ring = Math.min(6, Math.max(2, Math.round((box[3] - box[1]) / 4)));
  const [wx0, wy0, wx1, wy1] = within || [0, 0, img.w, img.h];
  const x0 = Math.max(0, Math.floor(wx0), Math.floor(box[0]) - ring), y0 = Math.max(0, Math.floor(wy0), Math.floor(box[1]) - ring);
  const x1 = Math.min(img.w, Math.ceil(wx1), Math.ceil(box[2]) + ring), y1 = Math.min(img.h, Math.ceil(wy1), Math.ceil(box[3]) + ring);
  const px = [];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (x >= box[0] && x < box[2] && y >= box[1] && y < box[3]) continue;
      const o = (y * img.w + x) * 4;
      px.push([img.px[o], img.px[o + 1], img.px[o + 2]]);
    }
  if (!px.length) return null;
  px.sort((p, q) => lum(p) - lum(q));
  return px[px.length >> 1];
}

/** 字框里实际画出来的像素和背景的对比度：取第 90 百分位（字的笔画、描边、阴影都算上；零星几个杂点不算）。 */
export function renderedContrast(img, box, bg) {
  const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1]));
  const x1 = Math.min(img.w, Math.ceil(box[2])), y1 = Math.min(img.h, Math.ceil(box[3]));
  const r = [];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const o = (y * img.w + x) * 4;
      r.push(ratio([img.px[o], img.px[o + 1], img.px[o + 2]], bg));
    }
  if (!r.length) return null;
  r.sort((a, b) => a - b);
  return r[Math.min(r.length - 1, Math.floor(r.length * 0.9))];
}

/** 用截图补上对比度，合并同一串字的重画（描边、阴影：同字、位置差 6 像素以内，取对比度高的），再找交叠。 */
export function settle(got, img) {
  const texts = [];
  for (const t of got.texts || []) {
    if (img && t.fg) {
      const bg = ringBackground(img, t.box, t.within);
      if (bg) {
        // 两种算法取高的：按字声明的颜色算；按截图上字框里实际的像素算（带描边、阴影的字靠这个）
        const fg = [0, 1, 2].map((i) => t.fg[i] * t.fg[3] + bg[i] * (1 - t.fg[3]));
        const declared = ratio(fg, bg), rendered = renderedContrast(img, t.box, bg);
        t.contrast = Math.round(Math.max(declared, rendered ?? 0) * 100) / 100;
        t.contrastDeclared = Math.round(declared * 100) / 100;
        if (rendered != null) t.contrastRendered = Math.round(rendered * 100) / 100;
        t.bg = `rgb(${bg.join(",")})`;
      } else t.contrast = null, t.why = "字框不在截图里";
    } else t.contrast = null, t.why = img ? "字的颜色是渐变或图案" : "没截到用来取背景的图";
    delete t.fg;
    delete t.within;
    const twin = texts.find((u) => u.text === t.text && Math.abs(u.box[0] - t.box[0]) <= 6 && Math.abs(u.box[1] - t.box[1]) <= 6);
    if (twin) {
      if (t.contrast != null && (twin.contrast == null || t.contrast > twin.contrast)) twin.contrast = t.contrast, twin.bg = t.bg, delete twin.why;
      continue;
    }
    texts.push(t);
  }
  const area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const overlaps = [];
  for (let i = 0; i < texts.length && overlaps.length < 200; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], c = texts[j];
      const ov = area([Math.max(a.box[0], c.box[0]), Math.max(a.box[1], c.box[1]), Math.min(a.box[2], c.box[2]), Math.min(a.box[3], c.box[3])]);
      if (ov > 0 && ov >= 0.25 * Math.min(area(a.box), area(c.box))) overlaps.push({ a: a.text, b: c.text, boxA: a.box, boxB: c.box });
    }
  return { ...got, texts, overlaps };
}

const shots = [];
let counter = 0;

function wrapPage(page) {
  if (page.__playcheck) return page;
  page.__playcheck = true;
  const nodeErrors = [];
  page.on("pageerror", (e) => nodeErrors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && nodeErrors.push(`console.error: ${m.text()}`));
  const shot = page.screenshot.bind(page);
  page.screenshot = async (opts = {}) => {
    const name = opts.path ? basename(opts.path) : `shot-${++counter}`;
    let got;
    try {
      got = await page.evaluate(measure, { clip: opts.clip || null, state: STATE });
      // 取背景用的图：整个窗口、CSS 像素（和字框同一套坐标），不写文件
      let img = null;
      try {
        img = decodePng(await shot({ scale: "css", type: "png" }));
      } catch {}
      got = settle(got, img);
    } catch (e) {
      got = { notAssessed: `量不了：${e.message.split("\n")[0]}` };
    }
    const errors = [...new Set([...nodeErrors.splice(0), ...(got.errors || [])])];
    shots.push({ name, url: page.url(), clip: opts.clip || null, ...got, errors });
    return shot(opts);
  };
  return page;
}

function install(pw) {
  const launch = pw.chromium.launch.bind(pw.chromium);
  pw.chromium.launch = async (...args) => {
    const browser = await launch(...args);
    const newPage = browser.newPage.bind(browser);
    browser.newPage = async (...o) => {
      const page = await newPage(...o);
      await page.addInitScript(instrument);
      return wrapPage(page);
    };
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (...o) => {
      const ctx = await newContext(...o);
      await ctx.addInitScript(instrument);
      const ctxPage = ctx.newPage.bind(ctx);
      ctx.newPage = async () => wrapPage(await ctxPage());
      return ctx;
    };
    return browser;
  };
}

/** 一张图的发现，整理成 TSV 的行。 */
export function findings(s, { minPx = MIN_PX, minContrast = MIN_CONTRAST } = {}) {
  const rows = [];
  if (s.notAssessed) return [[s.name, "not_assessed", "", s.notAssessed]];
  for (const e of s.errors) rows.push([s.name, "error", "", e.slice(0, 300)]);
  for (const t of s.texts || []) {
    const at = `${t.where} ${t.box.join(",")}`;
    if (t.px < minPx) rows.push([s.name, "small", `${t.px}px`, `${at} ${t.text}`]);
    if (t.contrast != null && t.contrast < minContrast && !t.disabled) rows.push([s.name, "low", `${t.contrast}:1 on ${t.bg}`, `${at} ${t.text}`]);
    if (t.outside) rows.push([s.name, "outside", `${s.viewport.join("x")}`, `${at} ${t.text}`]);
  }
  for (const o of s.overlaps || []) rows.push([s.name, "overlap", "", `「${o.a}」${o.boxA.join(",")} × 「${o.b}」${o.boxB.join(",")}`]);
  if (s.nonfinite?.notAssessed) rows.push([s.name, "not_assessed", "nonfinite", s.nonfinite.notAssessed]);
  else for (const p of s.nonfinite || []) rows.push([s.name, "nonfinite", "", p]);
  const unknown = (s.texts || []).filter((t) => t.contrast == null).length;
  if (s.blurred) rows.push([s.name, "skipped", "blurred", `${s.blurred} 串字在 CSS 模糊滤镜下（有意做虚的），没量`]);
  if (unknown) rows.push([s.name, "not_assessed", "contrast", `${unknown} 串字的对比度量不了（${[...new Set(s.texts.filter((t) => t.contrast == null).map((t) => t.why))].join("；")}）`]);
  return rows;
}

function report() {
  if (!shots.length) {
    console.log("\nplaycheck：这次没截图，什么也没量（截图脚本用的是这个 playwright 吗？）");
    return;
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "playcheck.json"), JSON.stringify({ minPx: MIN_PX, minContrast: MIN_CONTRAST, state: STATE || null, shots }, null, 1));
  const rows = shots.flatMap((s) => findings(s));
  writeFileSync(join(OUT, "playcheck.tsv"), ["shot\tkind\tvalue\twhere/what", ...rows.map((r) => r.join("\t"))].join("\n") + "\n");
  const count = (k) => rows.filter((r) => r[1] === k).length;
  const texts = shots.reduce((n, s) => n + (s.texts?.length || 0), 0);
  console.log(`\nplaycheck：${shots.length} 张图、${texts} 串字。阈值：字高 < ${MIN_PX}px 记 small，对比度 < ${MIN_CONTRAST}:1 记 low。`);
  console.log(`  error ${count("error")} · small ${count("small")} · low ${count("low")} · outside ${count("outside")} · overlap ${count("overlap")}${STATE ? ` · nonfinite ${count("nonfinite")}` : ""} · not_assessed ${count("not_assessed")}${count("skipped") ? ` · 有意做虚没量 ${shots.reduce((n, s) => n + (s.blurred || 0), 0)} 串` : ""}`);
  // 同一类发现归成一组（同种、同值、同处：canvas 或 dom），按条数排，列几串字当例子
  const groups = new Map();
  for (const r of rows) {
    if (r[1] === "not_assessed" || r[1] === "skipped") continue;
    const where = r[3].split(" ")[0];
    const key = r[1] === "small" ? `small ${r[2]} ${where}` : r[1] === "low" ? `low ${r[2].split(" ")[0]} ${where}` : r[1];
    const g = groups.get(key) || { n: 0, shots: new Set(), eg: new Set() };
    g.n++, g.shots.add(r[0]);
    if (g.eg.size < 6) g.eg.add(r[1] === "small" || r[1] === "low" ? r[3].split(" ").slice(2).join(" ") : r[3].slice(0, 80));
    groups.set(key, g);
  }
  const top = [...groups].sort((a, b) => b[1].n - a[1].n).slice(0, 12);
  if (top.length) console.log(`  归类（条数 · 几张图 · 例子）：\n${top.map(([k, g]) => `    ${k}  ${g.n} 条 · ${g.shots.size} 张 · ${[...g.eg].join(" | ")}`).join("\n")}`);
  console.log(`  全部在 ${join(OUT, "playcheck.tsv")}（逐条）和 playcheck.json（每串字的位置、字高、对比度）`);
}

// 只在 PLAYCHECK=1 时改 playwright（cirra-kit playcheck 会设；测试 import 这个文件只用里面的函数）
if (env.PLAYCHECK === "1") {
  const pw = findPlaywright();
  if (!pw) console.error("playcheck：找不到 playwright（本仓库、NODE_PATH、Node 全局目录都没有），这次不量");
  else {
    install(pw);
    process.on("exit", report);
  }
}
