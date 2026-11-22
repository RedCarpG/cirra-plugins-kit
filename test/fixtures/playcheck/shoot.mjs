// playcheck 的测试截图脚本：一页故意埋了毛病的页面（每种毛病一处），再加一页干净的。
// node --import ../../../lib/playcheck.mjs shoot.mjs <放截图的目录>
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(join(process.cwd(), "x.js"))("playwright");
const out = process.argv[2];

const BAD = `<!doctype html><meta charset=utf-8>
<style>body{margin:0;background:#202020;font-family:sans-serif}
#side{position:absolute;left:420px;top:10px;width:200px;background:#fff;color:#000;font-size:16px}
#tiny{font-size:9px}#faint{color:#ccc}#off{position:absolute;left:600px;top:40px;white-space:nowrap}
#clip{position:absolute;left:420px;top:200px;width:100px;height:20px;overflow:hidden;background:#fff}
#clip p{margin:0;margin-top:40px}</style>
<canvas id=c width=400 height=300 style="width:400px;height:300px"></canvas>
<div id=side><p>normal side text</p><p id=tiny>tiny dom text</p><p id=faint>faint dom text</p><p id=off>this line runs off the window edge</p></div>
<div id=clip><p>hidden by overflow</p></div>
<div id=card style="position:absolute;left:5px;top:230px;width:150px;height:40px;background:#eee;color:#000">card on top</div>
<script>
const g = document.getElementById("c").getContext("2d");
g.fillStyle = "#103"; g.fillRect(0, 0, 400, 300);
g.font = "20px sans-serif"; g.fillStyle = "#fff"; g.fillText("big white", 10, 40);
g.font = "8px sans-serif"; g.fillText("tiny canvas", 10, 70);
g.font = "20px sans-serif"; g.fillStyle = "#214"; g.fillText("dark on dark", 10, 110);
g.fillStyle = "#fff"; g.fillText("AAAAAAAA", 10, 150); g.fillText("BBBBBBBB", 14, 154);
// 像素字：离屏 10px 画，再放大 3 倍搬上来
const o = document.createElement("canvas"); o.width = 80; o.height = 14;
const og = o.getContext("2d"); og.font = "10px sans-serif"; og.fillStyle = "#ff0"; og.fillText("pixel x3", 1, 11);
g.imageSmoothingEnabled = false; g.drawImage(o, 10, 180, 240, 42);
// 画了又整块涂掉的字不算
g.fillStyle = "#fff"; g.fillText("under the card", 10, 255);
// 先 clip 再整屏涂：只涂了 clip 里那一块，clip 外的字还在（「只重画变了的格子」的画法）
g.fillStyle = "#fff"; g.fillText("outside the clip", 200, 40);
g.save(); g.beginPath(); g.rect(300, 120, 60, 40); g.clip(); g.fillStyle = "#103"; g.fillRect(0, 0, 400, 300); g.restore();
g.fillStyle = "#fff"; g.fillText("painted over", 200, 280); g.fillStyle = "#103"; g.fillRect(190, 255, 210, 40);
window.__S = { hero: { x: 1, y: NaN }, ok: 3 };
setTimeout(() => { throw new Error("boom from timeout"); }, 0);
console.error("console says no");
</script>`;

const GOOD = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#fff;color:#111;font:16px sans-serif}</style>
<p>clean page</p><canvas id=c width=200 height=60></canvas>
<script>const g=document.getElementById("c").getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,200,60);g.font="18px sans-serif";g.fillStyle="#000";g.fillText("clean canvas",5,30);window.__S={a:1}</script>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.setContent(BAD);
await page.waitForTimeout(100);
await page.screenshot({ path: join(out, "bad.png") });
const ctx = await browser.newContext({ viewport: { width: 400, height: 200 } });
const p2 = await ctx.newPage();
await p2.setContent(GOOD);
await p2.screenshot({ path: join(out, "good.png") });
await browser.close();
