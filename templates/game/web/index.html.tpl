<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>{{name}}</title>
    <!-- Cirra 主线给的小库：cirra.send / onMessage / onPause / onResume，颜色变量和 data-theme -->
    <script src="/_/window.js"></script>
    <style>
      html, body { margin: 0; height: 100%; }
      body { display: grid; place-items: center; font: 16px/1.5 system-ui, sans-serif; background: var(--bg, #fff); color: var(--fg, #222); }
    </style>
  </head>
  <body>
    <!-- 最小页面：点一下就「一局完了」，把分数发给后台。换成这个游戏真正的界面；main.js 只接线，逻辑放新的 wire-<名>.js -->
    <main>
      <p id="msg">{{name}}</p>
      <button id="done" type="button">点一下得 1 分</button>
    </main>
    <script>
      let points = 0;
      cirra.onMessage((m) => {
        if (m && m.type === "start") {
          points = 0;
          document.getElementById("msg").textContent = "开始！";
        }
      });
      document.getElementById("done").addEventListener("click", () => {
        points += 1;
        cirra.send({ type: "done", points });
        document.getElementById("msg").textContent = "得了 " + points + " 分";
      });
    </script>
  </body>
</html>
