// 脚本用的入口（import ... from "cirra-plugins-kit"）：命令行 cirra-kit 做的事都能从这里调。
export { KIT, KIT_NAME, layoutOf, pluginDirs, pluginsOf } from "./layout.mjs";
export { buildAll, checkManifest, kitApiVersion, watchAll } from "./build.mjs";
export { packAll, zip } from "./pack.mjs";
export { DEFAULT_REPO, distAll, entryOf, parseDistArgs, privateStringsFromEnv, readExclude, scanPlugin, tagOf, urlOf } from "./dist.mjs";
export { apiVersionOf, bodyOf, check as checkApi, FILES as API_FILES, sync as syncApi } from "./sync-api.mjs";
export { checkArgs, nextSteps, scaffold } from "./new.mjs";
