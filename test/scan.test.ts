// cirra-kit scan：仓库里不该公开的东西（个人路径、密钥、邮箱、开发记录的口气、私人的字）、链到外人打不开的 GitHub 仓库。
// 这个文件里的假密钥、假路径、假用户名都是故意的，每行带 scan:allow。
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error 脚本是 .mjs，没有类型
import { deadRepoLinks, githubRepos, scanRepo, scanText, selfRepo, skipListOf, trackedFiles } from "../lib/scan.mjs";
import { tmpDir } from "./tmp.js";

const whats = (text: string, priv: string[] = []) => scanText(text, priv).map((f: { what: string }) => f.what);
const shownOf = (text: string) => scanText(text, []).map((f: { text: string }) => f.text);

describe("scanText", () => {
  it("个人路径：真的用户名报，测试里常用的占位名不报", () => {
    expect(whats("见 C:\\Users\\zhang3\\notes.txt")).toEqual(["Windows 的个人路径"]); // scan:allow
    expect(whats("见 X:\\Project\\Cirra\\x")).toEqual(["Windows 的个人路径"]); // scan:allow
    expect(whats("cd /home/zhang3/repo")).toEqual(["macOS、Linux 的个人路径"]); // scan:allow
    expect(whats('"C:\\\\Users\\\\me\\\\x" /home/u/x C:/Users/runner/a /home/runner/b')).toEqual([]); // scan:allow
  });

  it("各家密钥、私钥", () => {
    expect(whats(`token = "ghp_${"a".repeat(36)}"`)).toEqual(["GitHub 令牌"]);
    expect(whats(`key: sk-ant-${"b".repeat(30)}`)).toEqual(["Anthropic、OpenAI 密钥"]);
    expect(whats("-----BEGIN OPENSSH PRIVATE KEY-----")).toEqual(["私钥"]); // scan:allow
  });

  it("邮箱：私人的报；示例域名、noreply、git 的 SSH 地址、高清图文件名不报", () => {
    expect(whats("联系 someone@gmail.com")).toEqual(["邮箱"]); // scan:allow
    expect(whats("a@example.com b@private.example c@users.noreply.github.com noreply@anthropic.com git@github.com:o/r icon-128x128@2x.png")).toEqual([]);
  });

  it("报出来的字遮掉私人的部分（CI 日志是公开的）", () => {
    expect(shownOf("C:\\Users\\zhang3\\x")).toEqual(["C:\\Users\\…"]); // scan:allow
    expect(shownOf("/home/zhang3/x")).toEqual(["/home/…"]); // scan:allow
    expect(shownOf("someone@gmail.com")).toEqual(["…@gmail.com"]); // scan:allow
    expect(shownOf(`ghp_${"a".repeat(36)}`)).toEqual(["ghp_aa…"]);
  });

  it("开发记录的口气、git 邮箱这类私人的字（不分大小写）", () => {
    expect(whats("// 用户定的，先这样")).toEqual(["开发记录的口气（用户原话、谁定的）"]); // scan:allow
    expect(whats("署名 Some Name", ["some name"])).toEqual(["私人的字（git 邮箱或 CIRRA_DIST_PRIVATE 里的一项）"]);
  });

  it("写了 scan:allow 的那一行不查，结果带行号", () => {
    expect(scanText("第一行\nC:\\Users\\zhang3\\y scan:allow\n/home/zhang3/z", [])).toEqual([{ line: 3, what: "macOS、Linux 的个人路径", text: "/home/…" }]);
  });
});

describe("scanRepo", () => {
  const repo = () => {
    const root = tmpDir("scan-repo-");
    execFileSync("git", ["init", "-q", root]);
    return root;
  };

  it("只查 git 跟踪的文本文件，跳过锁文件和图片", () => {
    const root = repo();
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src", "a.ts"), 'export const p = "D:/Users/zhang3/x";\n'); // scan:allow
    writeFileSync(join(root, "package-lock.json"), '{"x": "C:/Users/zhang3/"}\n'); // scan:allow
    writeFileSync(join(root, "logo.png"), "C:/Users/zhang3/"); // scan:allow
    writeFileSync(join(root, "untracked.ts"), "C:/Users/zhang3/\n"); // scan:allow
    execFileSync("git", ["-C", root, "add", "src/a.ts", "package-lock.json", "logo.png"]);
    expect(scanRepo(root, [])).toEqual([{ file: "src/a.ts", line: 1, what: "Windows 的个人路径", text: "D:/Users/…" }]); // scan:allow
  });

  it("package.json 的 cirraScan.skip 里的文件、文件夹不查（不公开的开发文档）", () => {
    const root = repo();
    mkdirSync(join(root, "docs", "deep"), { recursive: true });
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "package.json"), JSON.stringify({ cirraScan: { skip: ["docs/", "CLAUDE.md", "./notes"] } }));
    writeFileSync(join(root, "docs", "deep", "a.md"), "用户定的\n"); // scan:allow
    writeFileSync(join(root, "CLAUDE.md"), "用户说\n"); // scan:allow
    writeFileSync(join(root, "notes"), "用户说\n"); // scan:allow
    writeFileSync(join(root, "CLAUDE.md.bak"), "用户说\n"); // scan:allow
    writeFileSync(join(root, "src", "b.ts"), "// 用户嫌\n"); // scan:allow
    execFileSync("git", ["-C", root, "add", "."]);
    expect(skipListOf(root)).toEqual(["docs/", "CLAUDE.md", "notes"]);
    expect(trackedFiles(root).sort()).toEqual(["CLAUDE.md.bak", "package.json", "src/b.ts"]);
    expect(scanRepo(root, []).map((f: { file: string }) => f.file)).toEqual(["CLAUDE.md.bak", "src/b.ts"]);
  });
});

describe("链到的 GitHub 仓库", () => {
  it("认 github.com、raw.githubusercontent.com，去掉 .git；scan:allow 那行不算", () => {
    const text = "见 https://github.com/a/b/issues/1 和 git@github.com:x 和 https://raw.githubusercontent.com/a/c/main/x.json\nhttps://github.com/a/d.git\nhttps://github.com/p/q scan:allow";
    expect(githubRepos(text)).toEqual(["a/b", "a/c", "a/d"]);
  });

  it("外人打不开的（404）报出来，限额到了就说清楚", async () => {
    const root = tmpDir("scan-links-");
    execFileSync("git", ["init", "-q", root]);
    writeFileSync(join(root, "README.md"), "https://github.com/me/public 和 https://github.com/me/private\n"); // scan:allow
    execFileSync("git", ["-C", root, "add", "README.md"]);
    const fake = async (url: string) => new Response("{}", { status: url.endsWith("/private") ? 404 : 200 });
    expect(await deadRepoLinks(root, undefined, fake)).toEqual([{ repo: "me/private", files: ["README.md"], why: "外人打不开（私有或不存在）" }]);
    await expect(deadRepoLinks(root, undefined, async () => new Response("{}", { status: 403 }))).rejects.toThrow(/限额/);
  });

  it("链到自己这个仓库（origin）的不算，还没公开也一样", async () => {
    const root = tmpDir("scan-self-");
    execFileSync("git", ["init", "-q", root]);
    execFileSync("git", ["-C", root, "remote", "add", "origin", "git@github.com:Me/Game.git"]);
    writeFileSync(join(root, "plugin.json"), '{ "source": "https://github.com/me/game" }\n'); // scan:allow
    execFileSync("git", ["-C", root, "add", "plugin.json"]);
    expect(selfRepo(root)).toBe("Me/Game");
    expect(await deadRepoLinks(root, undefined, async () => new Response("{}", { status: 404 }))).toEqual([]);
  });
});
