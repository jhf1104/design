const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const productsRoot = path.join(projectRoot, "assets", "products");
const outputFile = path.join(projectRoot, "products-data.js");
const categories = ["班台", "文件柜", "工位", "会议桌", "茶几", "沙发", "办公椅"];

function readExistingProducts() {
  if (!fs.existsSync(outputFile)) return new Map();
  const code = fs.readFileSync(outputFile, "utf8");
  const sandbox = { window: {} };
  try {
    require("vm").runInNewContext(code, sandbox);
  } catch {
    return new Map();
  }
  return new Map((sandbox.window.PRODUCT_LIBRARY || []).map((product) => [product.img, product]));
}

function withoutExtension(file) {
  return file.replace(/\.[^.]+$/, "").trim();
}

function makeId(category, file) {
  return `${category}-${Buffer.from(file).toString("base64url")}`;
}

const products = [];
const existing = readExistingProducts();

for (const category of categories) {
  const dir = path.join(productsRoot, category);
  if (!fs.existsSync(dir)) continue;

  const files = fs
    .readdirSync(dir)
    .filter((file) => /\.(png|jpe?g|webp)$/i.test(file))
    .sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));

  for (const file of files) {
    const img = `assets/products/${category}/${file}`;
    const previous = existing.get(img);
    products.push({
      id: makeId(category, file),
      name: previous?.name || withoutExtension(file),
      type: category,
      spec: previous?.spec || "待补充尺寸",
      color: previous?.color || "按产品图",
      img,
      qty: previous?.qty || 0,
      note: previous?.note || `${category}产品库单品，可作为房间效果图参考`,
    });
  }
}

fs.writeFileSync(outputFile, `window.PRODUCT_LIBRARY = ${JSON.stringify(products, null, 2)};\n`);
console.log(`Generated ${products.length} products -> ${outputFile}`);
