// 把编好的 dist/<id>/ 打成 packages/<id>-<版本>.cirraplugin（一个 zip，最上层就是 plugin.json）。
// 「扩展 ▸ 功能 ▸ 从文件装…」装的就是它；发布时传到 Release。
//
//   cirra-kit pack               全部（先 cirra-kit build）
//   cirra-kit pack <id>...       只打这几个
//
// 从 cirra-plugins 的 scripts/pack.mjs 原样搬来（2026-11-20）。

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";

function filesUnder(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...filesUnder(p));
    else out.push(p);
  }
  return out;
}

/** 最小的 zip（deflate）：[{ name, data }] → Buffer。名字用 / 隔开、UTF-8。 */
export function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const packed = deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // 要的版本
    local.writeUInt16LE(0x0800, 6); // 名字是 UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10); // 时间、日期固定写 1980-01-01（同样的内容打出来一模一样）
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, packed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + packed.length;
  }
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

/** 打包。回打好的文件路径。 */
export function packAll(root, only = []) {
  const dist = join(root, "dist");
  if (!existsSync(dist)) {
    if (only.length) throw new Error("还没编：先 cirra-kit build");
    return [];
  }
  const ids = readdirSync(dist).filter((id) => existsSync(join(dist, id, "plugin.json")) && (only.length === 0 || only.includes(id)));
  const missing = only.filter((id) => !ids.includes(id));
  if (missing.length) throw new Error(`dist/ 里没有：${missing.join("、")}（先 cirra-kit build）`);
  mkdirSync(join(root, "packages"), { recursive: true });
  return ids.map((id) => {
    const dir = join(dist, id);
    const { version } = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
    const entries = filesUnder(dir)
      .filter((f) => !f.endsWith(".map"))
      .map((f) => ({ name: relative(dir, f).split(sep).join("/"), data: readFileSync(f) }));
    const file = join(root, "packages", `${id}-${version}.cirraplugin`);
    writeFileSync(file, zip(entries));
    return file;
  });
}

