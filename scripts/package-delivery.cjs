const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const deliveryRoot = path.join(projectRoot, "delivery");
const outputRoot = path.join(deliveryRoot, "qujiang-proposal-local");

const includeEntries = [
  "index.html",
  "server.cjs",
  "package.json",
  "products-data.js",
  "backend",
  "assets",
  ".env.example",
];

const forbiddenExactNames = new Set([
  ".env",
  "outputs",
  "server.log",
  ".DS_Store",
  "node_modules",
  ".git",
  "demo-v1.html",
  "delivery",
]);

function isForbiddenName(name) {
  if (forbiddenExactNames.has(name)) return true;
  if (/^\.env\..+/i.test(name) && name !== ".env.example") return true;
  if (/\.log$/i.test(name)) return true;
  return false;
}

function ensureExists(relPath) {
  const source = path.join(projectRoot, relPath);
  if (!fs.existsSync(source)) {
    throw new Error(`缺少必须文件或目录: ${relPath}`);
  }
}

function cleanDeliveryRoot() {
  fs.rmSync(deliveryRoot, { recursive: true, force: true });
  fs.mkdirSync(outputRoot, { recursive: true });
}

function copyEntry(relPath) {
  const source = path.join(projectRoot, relPath);
  const target = path.join(outputRoot, relPath);
  const stat = fs.statSync(source);
  if (stat.isDirectory()) {
    fs.cpSync(source, target, {
      recursive: true,
      dereference: true,
      filter: (srcPath) => {
        const base = path.basename(srcPath);
        if (isForbiddenName(base)) return false;
        return true;
      },
    });
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

function assertForbiddenAbsent(dir) {
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (isForbiddenName(entry.name)) {
        throw new Error(`交付目录中发现被禁止项: ${entry.name}`);
      }
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(fullPath);
    }
  }
}

function rewriteDeliveryPackageJson() {
  const file = path.join(outputRoot, "package.json");
  const source = JSON.parse(fs.readFileSync(file, "utf8"));
  source.scripts = { start: "node server.cjs" };
  fs.writeFileSync(file, JSON.stringify(source, null, 2) + "\n");
}

function main() {
  for (const entry of includeEntries) ensureExists(entry);
  cleanDeliveryRoot();
  for (const entry of includeEntries) copyEntry(entry);
  rewriteDeliveryPackageJson();
  assertForbiddenAbsent(outputRoot);
  console.log(`Created delivery directory: ${outputRoot}`);
}

main();
