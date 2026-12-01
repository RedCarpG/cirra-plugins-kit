#!/usr/bin/env node
// cirra-kit：Cirra 插件仓库共用的命令。在仓库根目录跑（npm run 就是在那跑的）。
//
//   cirra-kit build [<id>...]                  编到 dist/<id>/
//   cirra-kit build --watch [<id>...]          改了就重编（dev 也是它）
//   cirra-kit pack [<id>...]                   dist/<id>/ 打成 packages/<id>-<版本>.cirraplugin
//   cirra-kit dist --out <目录> [--only a,b] [--remove x,y] [--repo o/name]   发布准备（不往外推）
//   cirra-kit new plugin|game <id> [--name 中文名]                            多插件仓库里起一个新插件
//   cirra-kit sync-api [--from <cirra-deskpet>]                                复制主线接口到工具包的 api/（只在工具包仓库里）
//   cirra-kit check-api [--from <cirra-deskpet>]                               比工具包的 api/ 和主线一样不一样
//   cirra-kit scan [--links]                                                   查仓库里有没有不该公开的东西（lib/scan.mjs）
//   cirra-kit version                                                          工具包版本和接口版本
//   cirra-kit playcheck [--out 目录] [--min-px 12] [--min-contrast 3] [--state 表达式] -- <截图脚本> [参数…]
//                                                                              截图时顺便量字号、对比度、交叠、报错（lib/playcheck.mjs）

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const HELP = `cirra-kit <命令>
  build [<id>...] [--watch]   编到 dist/<id>/
  dev [<id>...]               同 build --watch
  pack [<id>...]              打成 packages/<id>-<版本>.cirraplugin
  dist --out <目录> [--only a,b] [--remove x,y] [--repo o/name]
  new plugin|game <id> [--name 中文名]
  sync-api [--from <目录>]    （只在 cirra-plugins-kit 仓库里）
  check-api [--from <目录>]
  scan [--links]              查仓库里有没有不该公开的东西
  version
  playcheck [--out 目录] [--min-px 12] [--min-contrast 3] [--state 表达式] -- <截图脚本> [参数…]`;

const [cmd, ...args] = process.argv.slice(2);
const root = process.cwd();

async function main() {
  const { KIT } = await import("../lib/layout.mjs");
  switch (cmd) {
    case "build":
    case "dev": {
      const { buildAll, watchAll } = await import("../lib/build.mjs");
      const only = args.filter((a) => !a.startsWith("--"));
      if (cmd === "dev" || args.includes("--watch")) return watchAll(root, only);
      const done = await buildAll(root, only);
      console.log(done.length ? done.map((d) => `${d.id} ${d.version}`).join("\n") : "这个仓库里还没有插件");
      return;
    }
    case "pack": {
      const { packAll } = await import("../lib/pack.mjs");
      const files = packAll(root, args);
      console.log(files.length ? files.map((f) => relative(root, f)).join("\n") : "dist/ 里还没有插件");
      return;
    }
    case "dist": {
      const { distAll, parseDistArgs, privateStringsFromEnv } = await import("../lib/dist.mjs");
      const opts = parseDistArgs(args);
      if (opts.out) opts.out = resolve(opts.out);
      const { index, plugins, commands, others, removed } = await distAll({ ...opts, root, privateStrings: privateStringsFromEnv() });
      for (const p of plugins) {
        console.log(`${p.id} ${p.version}  ${(p.size / 1024).toFixed(1)} KB  sha256 ${p.sha256.slice(0, 12)}…${p.isNew ? "  新" : ""}`);
        if (p.packages.length) console.log(`  打进去的依赖：${p.packages.join("、")}`);
        for (const w of p.warnings) console.log(`  ⚠ ${w}`);
      }
      if (others.length) console.log(`别的仓库的，照旧：${others.join("、")}`);
      if (removed.length) console.log(`从列表里拿掉：${removed.join("、")}`);
      console.log(`\n${relative(process.cwd(), join(opts.out, "index.json")) || "index.json"}：${index.plugins.length} 个插件`);
      console.log(commands.length ? `要建的 Release（也写在 release/publish.txt）：\n${commands.join("\n")}` : "没有新版本要建 Release");
      return;
    }
    case "new": {
      const { nextSteps, scaffold } = await import("../lib/new.mjs");
      const rest = [];
      let name;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === "--name") name = args[++i];
        else if (args[i].startsWith("--name=")) name = args[i].slice(7);
        else rest.push(args[i]);
      }
      const [kind, id] = rest;
      const written = scaffold(root, kind, id, { name });
      console.log(`生成了 plugins/${id}/（${kind === "game" ? "小游戏" : "插件"}）：`);
      for (const f of written) console.log(`  ${f}`);
      console.log("\n接下来做什么：");
      for (const l of nextSteps(kind, id)) console.log(l);
      return;
    }
    case "sync-api":
    case "check-api": {
      const { check, findDeskpet, sync } = await import("../lib/sync-api.mjs");
      const at = args.indexOf("--from");
      if (at >= 0 && !args[at + 1]) throw new Error("--from 后面要写 cirra-deskpet 的目录");
      const from = findDeskpet(root, { from: at >= 0 ? args[at + 1] : undefined, env: process.env.CIRRA_DESKPET });
      if (cmd === "check-api") {
        const bad = check(KIT, from);
        if (bad.length) throw new Error(`工具包 api/ 里这几个和 ${from} 的不一样：${bad.join("、")}。接口只在主线改，改完在 cirra-plugins-kit 里 npm run sync-api、发新版本。`);
        console.log(`工具包 api/ 和 ${from} 的一样`);
        return;
      }
      if (KIT.split(sep).includes("node_modules")) throw new Error("sync-api 只在 cirra-plugins-kit 自己的仓库里跑：这里是装进 node_modules 的副本，改了会被下次 npm install 盖掉");
      const { commit, api } = sync(KIT, from);
      console.log(`复制好了：接口 ${api}，cirra-deskpet ${commit.slice(0, 7)}`);
      return;
    }
    case "playcheck": {
      const dash = args.indexOf("--");
      const own = dash >= 0 ? args.slice(0, dash) : [];
      const script = dash >= 0 ? args.slice(dash + 1) : args;
      if (!script.length) throw new Error("用法：cirra-kit playcheck [--out 目录] [--min-px 12] [--min-contrast 3] [--state 表达式] -- <截图脚本> [参数…]");
      const opt = (n) => {
        const i = own.indexOf(`--${n}`);
        return i >= 0 ? own[i + 1] : undefined;
      };
      const env = { ...process.env, PLAYCHECK: "1" };
      for (const [flag, key] of [["out", "PLAYCHECK_OUT"], ["min-px", "PLAYCHECK_MIN_PX"], ["min-contrast", "PLAYCHECK_MIN_CONTRAST"], ["state", "PLAYCHECK_STATE"]])
        if (opt(flag) !== undefined) env[key] = flag === "out" ? resolve(opt(flag)) : opt(flag);
      const hook = pathToFileURL(join(KIT, "lib", "playcheck.mjs")).href;
      const r = spawnSync(process.execPath, ["--import", hook, ...script], { stdio: "inherit", env });
      process.exitCode = r.status ?? 1;
      return;
    }
    case "scan": {
      const { deadRepoLinks, scanRepo } = await import("../lib/scan.mjs");
      const { privateStringsFromEnv } = await import("../lib/dist.mjs");
      const found = scanRepo(root, privateStringsFromEnv());
      for (const f of found) console.log(`${f.file}:${f.line}  ${f.what}${f.text ? `：${f.text.slice(0, 40)}` : ""}`);
      const dead = args.includes("--links") ? await deadRepoLinks(root) : [];
      for (const d of dead) console.log(`链到 ${d.repo}：${d.why}（${d.files.join("、")}）`);
      if (found.length || dead.length) throw new Error(`\n有 ${found.length + dead.length} 处不该公开的：改掉；故意要留的那一行写上 scan:allow`);
      console.log(args.includes("--links") ? "没查到不该公开的东西，链到的 GitHub 仓库都打得开" : "没查到不该公开的东西");
      return;
    }
    case "version":
    case "--version": {
      const { kitApiVersion } = await import("../lib/build.mjs");
      const pkg = JSON.parse(readFileSync(join(KIT, "package.json"), "utf8"));
      const source = JSON.parse(readFileSync(join(KIT, "api", "SOURCE.json"), "utf8"));
      console.log(`cirra-plugins-kit ${pkg.version}，接口 ${kitApiVersion()}（cirra-deskpet ${String(source.commit).slice(0, 7)}）`);
      return;
    }
    case undefined:
    case "help":
    case "--help":
    case "-h":
      console.log(HELP);
      return;
    default:
      throw new Error(`不认识的命令：${cmd}\n${HELP}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
