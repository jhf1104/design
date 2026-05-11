const fs = require("fs");
const http = require("http");
const path = require("path");
const os = require("os");
const dns = require("dns/promises");
const { Readable } = require("stream");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "../../../..");
const port = Number(process.env.PORT || 8790);
const outputsDir = path.join(root, "outputs");
const maxSingleFileBytes = 10 * 1024 * 1024;
const maxRequestBytes = 60 * 1024 * 1024;
const maxCustomFurnitureCount = 6;
const maxStageReferenceCount = 6;
const allowedImageExts = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function loadDotEnv() {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...rest] = trimmed.split("=");
    if (!process.env[key]) process.env[key] = rest.join("=").replace(/^["']|["']$/g, "");
  }
}

loadDotEnv();

const openaiApiKey = process.env.OPENAI_API_KEY;
const openaiProxy = process.env.OPENAI_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "";
const openaiBaseUrl = String(process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
const openaiModel = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
const openaiResponseFormat = process.env.OPENAI_IMAGE_RESPONSE_FORMAT
  || (/image-2|gpt-image-2/i.test(openaiModel) ? "b64_json" : "url");
const xaiApiKey = process.env.XAI_API_KEY;
const xaiBaseUrl = String(process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(/\/+$/, "");
const xaiModel = process.env.XAI_IMAGE_MODEL || "grok-imagine-image";
const imageProvider = "openai";
const xaiProxy = process.env.XAI_PROXY || openaiProxy;
const curlConnectTimeoutSeconds = Math.max(1, Number(process.env.CURL_CONNECT_TIMEOUT_SECONDS || 15));
const curlMaxTimeSeconds = Math.max(curlConnectTimeoutSeconds, Number(process.env.CURL_MAX_TIME_SECONDS || 180));
const curlEditMaxTimeSeconds = Math.max(curlMaxTimeSeconds, Number(process.env.CURL_EDIT_MAX_TIME_SECONDS || 180));

fs.mkdirSync(outputsDir, { recursive: true });

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".xls": "application/vnd.ms-excel",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function send(res, status, body, headers = {}) {
  const origin = String(res.req?.headers?.origin || "");
  const localOrigin = resolveLocalOrigin(origin);
  const corsHeaders = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
  if (localOrigin) corsHeaders["Access-Control-Allow-Origin"] = localOrigin;
  res.writeHead(status, {
    ...corsHeaders,
    ...headers,
  });
  res.end(body);
}

function resolveLocalOrigin(origin) {
  if (!origin) return "";
  if (origin === "null") return "null";
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if ((host === "127.0.0.1" || host === "localhost") && (parsed.protocol === "http:" || parsed.protocol === "https:")) {
      return origin;
    }
  } catch {}
  return "";
}

function safeJoin(base, target) {
  const resolved = path.resolve(base, target);
  const relative = path.relative(base, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return resolved;
}

function decodeUrlPathname(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function isPublicStaticPath(pathname) {
  return pathname === "/index.html"
    || pathname === "/products-data.js"
    || pathname === "/brand-homepage.html"
    || pathname === "/brand-styles.css"
    || pathname === "/brand-script.js"
    || pathname.startsWith("/assets/")
    || pathname.startsWith("/outputs/");
}

function publicStaticFile(pathname) {
  if (!isPublicStaticPath(pathname)) return null;
  const file = safeJoin(root, pathname.replace(/^\/+/, ""));
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return null;
  return file;
}

function contentTypeFor(file) {
  return mimeTypes[path.extname(file).toLowerCase()] || "application/octet-stream";
}

function withCurlTimeouts(args, options = {}) {
  const maxTime = Math.max(
    curlConnectTimeoutSeconds,
    Number(options.maxTimeSeconds || curlMaxTimeSeconds),
  );
  return [
    "--retry",
    "2",
    "--retry-delay",
    "1",
    "--retry-all-errors",
    "--connect-timeout",
    String(curlConnectTimeoutSeconds),
    "--max-time",
    String(maxTime),
    ...args,
  ];
}

function trimResponseBody(body) {
  const text = String(body || "").trim();
  return text ? text.slice(0, 1200) : "";
}

function extractErrorMessage(body, fallbackMessage) {
  const text = trimResponseBody(body);
  if (!text) return fallbackMessage;
  try {
    const json = JSON.parse(text);
    return json.error?.message || json.message || text;
  } catch {
    return text;
  }
}

function logProviderFailure({ provider, baseUrl, model, httpStatus, responseBody, error }) {
  console.warn(`[image-provider-error] ${JSON.stringify({
    provider,
    baseUrl,
    model,
    httpStatus: httpStatus || null,
    responseBody: trimResponseBody(responseBody),
    error: error || "",
  })}`);
}

async function curlResolveArgsFor(urlString) {
  try {
    const parsed = new URL(urlString);
    const host = parsed.hostname;
    const port = Number(parsed.port || (parsed.protocol === "http:" ? 80 : 443));
    const lookup = await dns.lookup(host);
    return ["--resolve", `${host}:${port}:${lookup.address}`];
  } catch {
    return [];
  }
}

function proxyForProvider(provider) {
  if (provider === "xai") return xaiProxy;
  if (provider === "gemini") return geminiProxy;
  if (provider === "openrouter") return openrouterProxy;
  return openaiProxy;
}

function baseUrlForProvider(provider) {
  if (provider === "xai") return xaiBaseUrl;
  if (provider === "openrouter") return "https://openrouter.ai/api/v1/chat/completions";
  if (provider === "gemini") return `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`;
  return openaiBaseUrl;
}

function modelForProvider(provider) {
  if (provider === "xai") return xaiModel;
  if (provider === "openrouter") return openrouterModel;
  if (provider === "gemini") return geminiModel;
  return openaiModel;
}

function isLoopbackProxy(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}

function isDeadLoopbackProxyError(proxy, message) {
  if (!isLoopbackProxy(proxy)) return false;
  const text = String(message || "");
  return /Failed to connect to (127\.0\.0\.1|localhost) port \d+/i.test(text)
    || /Connection refused/i.test(text)
    || /Couldn't connect to server/i.test(text);
}

function buildCompatibleImageEndpoint(baseUrl, kind) {
  const suffix = kind === "edits" ? "/images/edits" : "/images/generations";
  if (baseUrl.endsWith("/v1")) return `${baseUrl}${suffix}`;
  return `${baseUrl}/v1${suffix}`;
}

function buildOpenAIEndpoint(kind) {
  return buildCompatibleImageEndpoint(openaiBaseUrl, kind);
}

function buildXAIEndpoint(kind) {
  return buildCompatibleImageEndpoint(xaiBaseUrl, kind);
}

function openAIHealthTarget() {
  try {
    const providerBaseUrl = imageProvider === "xai" ? buildXAIEndpoint("generations") : buildOpenAIEndpoint("generations");
    const url = new URL(providerBaseUrl);
    return { url: url.origin, host: url.hostname };
  } catch {
    return { url: imageProvider === "xai" ? xaiBaseUrl : openaiBaseUrl, host: null };
  }
}

async function parseMultipart(req) {
  const request = new Request(`http://localhost${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: Readable.toWeb(req),
    duplex: "half",
  });
  return request.formData();
}

async function parseJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString("utf8");
  return body ? JSON.parse(body) : {};
}

function fileNameFromKind(kind) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${kind}-${stamp}.png`;
}

function stampName(prefix, ext) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${prefix}-${stamp}.${ext}`;
}

function localPathFromUrl(value) {
  if (!value) return null;
  let pathname = String(value);
  try {
    pathname = new URL(value).pathname;
  } catch {
    pathname = pathname.replace(/^https?:\/\/[^/]+/i, "");
  }
  pathname = decodeUrlPathname(pathname);
  if (!pathname) return null;
  pathname = pathname.replace(/^\/+/, "");
  const file = safeJoin(root, pathname);
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return null;
  if (!isAllowedLocalImagePath(file)) return null;
  return file;
}

function isAllowedLocalImagePath(file) {
  const resolved = path.resolve(file);
  const ext = path.extname(resolved).toLowerCase();
  if (!allowedImageExts.has(ext)) return false;
  const allowedRoots = [
    path.join(root, "outputs"),
    path.join(root, "assets/products"),
    path.join(root, "assets/brand"),
  ];
  return allowedRoots.some((allowedRoot) => resolved.startsWith(allowedRoot + path.sep));
}

function dataUriFromLocalUrl(value) {
  const file = localPathFromUrl(value);
  if (!file) return "";
  return `data:${contentTypeFor(file).split(";")[0]};base64,${fs.readFileSync(file).toString("base64")}`;
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function productSummary(products) {
  if (!products?.length) return "待选择家具配置";
  return products.map((product) => `${product.name} x${product.qty}`).join(" / ");
}

function proposalCopy(data) {
  const products = data.products || [];
  return [
    `本方案为${data.customer || "客户"}的${data.roomType || "办公空间"}定制，围绕${productSummary(products)}进行空间组织。`,
    `整体以${data.style || "现代商务"}为视觉方向，强调清晰动线、稳重材质和可落地的家具比例。`,
    data.spacePlan || "空间方案可继续补充客户动线、收纳、接待与办公效率要求。",
  ].filter(Boolean);
}

async function writePptxFile(data, outputFile) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "proposal-pptx-"));
  const pptRoot = path.join(tmpDir, "ppt");
  const relsRoot = path.join(tmpDir, "_rels");
  const pptRelsRoot = path.join(pptRoot, "_rels");
  const slidesRoot = path.join(pptRoot, "slides");
  const slidesRelsRoot = path.join(slidesRoot, "_rels");
  const themeRoot = path.join(pptRoot, "theme");
  const slideLayoutsRoot = path.join(pptRoot, "slideLayouts");
  const slideLayoutsRelsRoot = path.join(slideLayoutsRoot, "_rels");
  const slideMastersRoot = path.join(pptRoot, "slideMasters");
  const slideMastersRelsRoot = path.join(slideMastersRoot, "_rels");
  const mediaRoot = path.join(pptRoot, "media");

  fs.mkdirSync(relsRoot, { recursive: true });
  fs.mkdirSync(pptRelsRoot, { recursive: true });
  fs.mkdirSync(slidesRoot, { recursive: true });
  fs.mkdirSync(slidesRelsRoot, { recursive: true });
  fs.mkdirSync(themeRoot, { recursive: true });
  fs.mkdirSync(slideLayoutsRoot, { recursive: true });
  fs.mkdirSync(slideLayoutsRelsRoot, { recursive: true });
  fs.mkdirSync(slideMastersRoot, { recursive: true });
  fs.mkdirSync(slideMastersRelsRoot, { recursive: true });
  fs.mkdirSync(mediaRoot, { recursive: true });

  const customer = data.customer || "客户空间";
  const roomType = data.roomType || "办公空间";
  const style = data.style || "现代商务";
  const copy = Array.isArray(data.copy) && data.copy.length ? data.copy : proposalCopy(data);
  const products = Array.isArray(data.products) ? data.products.slice(0, 4) : [];

  const media = [];
  function registerImage(sourceValue, baseName) {
    const file = localPathFromUrl(sourceValue) || (sourceValue?.startsWith?.("assets/") ? safeJoin(root, sourceValue) : null);
    if (!file || !fs.existsSync(file)) return null;
    const ext = path.extname(file).toLowerCase() || ".png";
    const targetName = `${baseName}${ext}`;
    fs.copyFileSync(file, path.join(mediaRoot, targetName));
    media.push(targetName);
    return targetName;
  }

  const floorMedia = registerImage(data.floorUrl, "floor");
  const renderMedia = registerImage(data.renderUrl, "render");
  const logoMedia = registerImage("/assets/brand/bear-one-logo.jpg", "logo");
  const productMedia = products.map((product, index) => ({
    ...product,
    media: registerImage(product.img, `product-${index + 1}`),
  }));

  const slide1Media = [logoMedia, renderMedia].filter(Boolean);
  const slide2Media = [floorMedia, renderMedia].filter(Boolean);
  const slide3Media = [logoMedia, ...productMedia.map((item) => item.media).filter(Boolean)];

  function slideRelsXml(images) {
    const base = [
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`,
    ];
    const imageRels = images.map((name, index) =>
      `<Relationship Id="rId${index + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`,
    );
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${base.concat(imageRels).join("")}
</Relationships>`;
  }

  function pictureXml(relId, id, name, x, y, cx, cy) {
    return `<p:pic>
<p:nvPicPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
<p:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
</p:pic>`;
  }

  function textBoxXml(id, text, x, y, cx, cy, fontSize, color = "1F2024", bold = false) {
    return `<p:sp>
<p:nvSpPr><p:cNvPr id="${id}" name="TextBox ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
<p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="${fontSize}" b="${bold ? 1 : 0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${escapeXml(text)}</a:t></a:r><a:endParaRPr lang="zh-CN" sz="${fontSize}"/></a:p></p:txBody>
</p:sp>`;
  }

  const slideXmlOpen = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>`;
  const slideXmlClose = `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;

  const slide1 = [
    slideXmlOpen,
    textBoxXml(2, "办公家具空间方案", 700000, 450000, 5000000, 700000, 2800, "1F2024", true),
    textBoxXml(3, roomType, 700000, 1200000, 4000000, 700000, 2200, "1F2024", true),
    textBoxXml(4, `${customer} · ${style}`, 700000, 1850000, 5000000, 500000, 1200, "6B675F", false),
    textBoxXml(5, copy.slice(0, 2).join("  "), 700000, 2500000, 5000000, 1200000, 1100, "4B463D", false),
    renderMedia ? pictureXml("rId2", 6, "Render Hero", 7000000, 800000, 5500000, 3100000) : "",
    logoMedia ? pictureXml(renderMedia ? "rId3" : "rId2", 7, "Logo", 11800000, 300000, 800000, 800000) : "",
    slideXmlClose,
  ].join("");

  const slide2 = [
    slideXmlOpen,
    textBoxXml(2, "彩平图与空间效果图", 700000, 450000, 5000000, 700000, 2400, "1F2024", true),
    floorMedia ? pictureXml("rId2", 3, "Floor", 700000, 1300000, 5700000, 3200000) : "",
    renderMedia ? pictureXml(floorMedia ? "rId3" : "rId2", 4, "Render", 6700000, 1300000, 5700000, 3200000) : "",
    textBoxXml(5, "彩平图仅使用 office-plan-color-render 的风格语言，家具以线框或填充图块表达，不做写实材质。", 700000, 4700000, 5700000, 900000, 1000, "4B463D", false),
    textBoxXml(6, "空间效果图结合已选白底家具图和彩平图布局，优先还原房间尺度、边界形状、门洞位置和家具摆位。", 6700000, 4700000, 5700000, 900000, 1000, "4B463D", false),
    slideXmlClose,
  ].join("");

  const productPictures = [];
  let relIndex = 2 + (logoMedia ? 1 : 0);
  productMedia.forEach((item, index) => {
    if (!item.media) return;
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = 6400000 + col * 2900000;
    const y = 1600000 + row * 1700000;
    productPictures.push(pictureXml(`rId${relIndex}`, 10 + index, item.name, x, y, 2400000, 1200000));
    relIndex += 1;
  });

  const slide3 = [
    slideXmlOpen,
    textBoxXml(2, "产品清单与方案摘要", 700000, 450000, 4200000, 700000, 2400, "1F2024", true),
    textBoxXml(3, copy.slice(0, 3).join("  "), 700000, 1400000, 4800000, 1800000, 1100, "4B463D", false),
    textBoxXml(4, productMedia.map((item) => `${item.name} x${item.qty}`).join("  /  "), 700000, 3600000, 4800000, 900000, 1100, "4B463D", false),
    logoMedia ? pictureXml("rId2", 5, "Logo", 700000, 5200000, 700000, 700000) : "",
    ...productPictures,
    slideXmlClose,
  ].join("");

  fs.writeFileSync(path.join(tmpDir, "[Content_Types].xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="jpg" ContentType="image/jpeg"/>
<Default Extension="jpeg" ContentType="image/jpeg"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
<Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
<Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
<Override PartName="/ppt/slides/slide3.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`);
  fs.mkdirSync(path.join(tmpDir, "docProps"), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, "docProps", "app.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Codex</Application><Slides>3</Slides><Notes>0</Notes><HiddenSlides>0</HiddenSlides><MMClips>0</MMClips><PresentationFormat>On-screen Show (16:9)</PresentationFormat></Properties>`);
  fs.writeFileSync(path.join(tmpDir, "docProps", "core.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(`${customer}${roomType}方案`)}</dc:title><dc:creator>Codex</dc:creator><cp:lastModifiedBy>Codex</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:modified></cp:coreProperties>`);
  fs.writeFileSync(path.join(relsRoot, ".rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`);
  fs.writeFileSync(path.join(pptRoot, "presentation.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1" autoCompressPictures="0">
<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
<p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId3"/><p:sldId id="258" r:id="rId4"/></p:sldIdLst>
<p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/>
</p:presentation>`);
  fs.writeFileSync(path.join(pptRelsRoot, "presentation.xml.rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide3.xml"/>
</Relationships>`);
  fs.writeFileSync(path.join(slideMastersRoot, "slideMaster1.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:cSld name="Master"><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
<p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles>
</p:sldMaster>`);
  fs.writeFileSync(path.join(slideMastersRelsRoot, "slideMaster1.xml.rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`);
  fs.writeFileSync(path.join(slideLayoutsRoot, "slideLayout1.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
<p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`);
  fs.writeFileSync(path.join(slideLayoutsRelsRoot, "slideLayout1.xml.rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`);
  fs.writeFileSync(path.join(themeRoot, "theme1.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Codex Theme">
<a:themeElements><a:clrScheme name="Codex"><a:dk1><a:srgbClr val="1F2024"/></a:dk1><a:lt1><a:srgbClr val="F4F0E8"/></a:lt1><a:dk2><a:srgbClr val="35332E"/></a:dk2><a:lt2><a:srgbClr val="FFFFFF"/></a:lt2><a:accent1><a:srgbClr val="F1DF00"/></a:accent1><a:accent2><a:srgbClr val="A77649"/></a:accent2><a:accent3><a:srgbClr val="667464"/></a:accent3><a:accent4><a:srgbClr val="6F6A60"/></a:accent4><a:accent5><a:srgbClr val="CFC8BA"/></a:accent5><a:accent6><a:srgbClr val="8D877D"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Codex"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="Codex"><a:fillStyleLst><a:solidFill><a:schemeClr val="lt1"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="lt1"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements>
</a:theme>`);
  fs.writeFileSync(path.join(slidesRoot, "slide1.xml"), slide1);
  fs.writeFileSync(path.join(slidesRoot, "slide2.xml"), slide2);
  fs.writeFileSync(path.join(slidesRoot, "slide3.xml"), slide3);
  fs.writeFileSync(path.join(slidesRelsRoot, "slide1.xml.rels"), slideRelsXml(slide1Media));
  fs.writeFileSync(path.join(slidesRelsRoot, "slide2.xml.rels"), slideRelsXml(slide2Media));
  fs.writeFileSync(path.join(slidesRelsRoot, "slide3.xml.rels"), slideRelsXml(slide3Media));

  const zipResult = spawnSync("zip", ["-qr", outputFile, "."], { cwd: tmpDir, encoding: "utf8" });
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (zipResult.status !== 0) {
    throw new Error((zipResult.stderr || zipResult.stdout || "PPT 打包失败").trim());
  }
}

async function writeProjectPptxFile(projectData, outputFile) {
  const spaces = Array.isArray(projectData.spaces) ? projectData.spaces.filter(Boolean) : [];
  if (!spaces.length) throw new Error("没有可合并的空间。");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "proposal-project-pptx-"));
  const pptRoot = path.join(tmpDir, "ppt");
  const relsRoot = path.join(tmpDir, "_rels");
  const pptRelsRoot = path.join(pptRoot, "_rels");
  const slidesRoot = path.join(pptRoot, "slides");
  const slidesRelsRoot = path.join(slidesRoot, "_rels");
  const themeRoot = path.join(pptRoot, "theme");
  const slideLayoutsRoot = path.join(pptRoot, "slideLayouts");
  const slideLayoutsRelsRoot = path.join(slideLayoutsRoot, "_rels");
  const slideMastersRoot = path.join(pptRoot, "slideMasters");
  const slideMastersRelsRoot = path.join(slideMastersRoot, "_rels");
  const mediaRoot = path.join(pptRoot, "media");

  for (const dir of [relsRoot, pptRelsRoot, slidesRoot, slidesRelsRoot, themeRoot, slideLayoutsRoot, slideLayoutsRelsRoot, slideMastersRoot, slideMastersRelsRoot, mediaRoot]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  function registerImage(sourceValue, baseName) {
    const file = localPathFromUrl(sourceValue) || (sourceValue?.startsWith?.("assets/") ? safeJoin(root, sourceValue) : null);
    if (!file || !fs.existsSync(file)) return null;
    const ext = path.extname(file).toLowerCase() || ".png";
    const targetName = `${baseName}${ext}`;
    fs.copyFileSync(file, path.join(mediaRoot, targetName));
    return targetName;
  }

  function slideRelsXml(images) {
    const base = [`<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`];
    const imageRels = images.map((name, index) => `<Relationship Id="rId${index + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${base.concat(imageRels).join("")}</Relationships>`;
  }

  function pictureXml(relId, id, name, x, y, cx, cy) {
    return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
  }

  function textBoxXml(id, text, x, y, cx, cy, fontSize, color = "1F2024", bold = false) {
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="TextBox ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="${fontSize}" b="${bold ? 1 : 0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${escapeXml(text)}</a:t></a:r><a:endParaRPr lang="zh-CN" sz="${fontSize}"/></a:p></p:txBody></p:sp>`;
  }

  const slideXmlOpen = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>`;
  const slideXmlClose = `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;

  const logoMedia = registerImage("/assets/brand/bear-one-logo.jpg", "project-logo");
  const slides = [];

  slides.push({
    xml: [
      slideXmlOpen,
      textBoxXml(2, "办公家具项目总览", 700000, 650000, 5200000, 900000, 3000, "1F2024", true),
      textBoxXml(3, `共 ${spaces.length} 个空间`, 700000, 1700000, 3000000, 500000, 1500, "6B675F"),
      textBoxXml(4, spaces.map((space, index) => `${index + 1}. ${space.roomType}｜${space.customer}`).join("  "), 700000, 2500000, 7000000, 1600000, 1100, "4B463D"),
      logoMedia ? pictureXml("rId2", 5, "Logo", 11100000, 350000, 800000, 800000) : "",
      slideXmlClose,
    ].join(""),
    media: [logoMedia].filter(Boolean),
  });

  slides.push({
    xml: [
      slideXmlOpen,
      textBoxXml(2, "汇报目录", 700000, 650000, 3600000, 700000, 2400, "1F2024", true),
      textBoxXml(3, spaces.map((space, index) => `${index + 1}. ${space.roomType} / ${space.customer}`).join("  "), 700000, 1550000, 7000000, 2200000, 1200, "4B463D"),
      textBoxXml(4, "建议汇报顺序：先讲空间目标，再看彩平图与效果图，最后确认产品配置和输出文件。", 700000, 4300000, 7000000, 800000, 1000, "6B675F"),
      logoMedia ? pictureXml("rId2", 5, "Logo", 11100000, 350000, 800000, 800000) : "",
      slideXmlClose,
    ].join(""),
    media: [logoMedia].filter(Boolean),
  });

  spaces.forEach((space, index) => {
    const floorMedia = registerImage(space.generated?.floor, `project-floor-${index + 1}`);
    const renderMedia = registerImage(space.generated?.render, `project-render-${index + 1}`);
    const productQty = (space.products || []).reduce((sum, item) => sum + Number(item.qty || 0), 0);
    const quoteStatus = space.quote?.status || "未生成报价";
    slides.push({
      xml: [
        slideXmlOpen,
        textBoxXml(2, `${space.roomType}｜${space.customer}`, 700000, 500000, 5200000, 700000, 2400, "1F2024", true),
        textBoxXml(3, `风格：${space.style || "未填写"}  家具：${(space.products || []).map((item) => `${item.name} x${item.qty}`).join(" / ")}`, 700000, 1200000, 11000000, 500000, 1000, "6B675F"),
        textBoxXml(4, `产品总数量：${productQty}  报价状态：${quoteStatus}`, 700000, 1620000, 10800000, 400000, 1000, "6B675F"),
        floorMedia ? pictureXml("rId2", 5, "Floor", 700000, 2050000, 5200000, 2750000) : "",
        renderMedia ? pictureXml(floorMedia ? "rId3" : "rId2", 6, "Render", 6300000, 2050000, 5200000, 2750000) : "",
        textBoxXml(7, space.spacePlan || "未填写空间方案。", 700000, 5000000, 10800000, 900000, 1000, "4B463D"),
        slideXmlClose,
      ].join(""),
      media: [floorMedia, renderMedia].filter(Boolean),
    });
  });

  slides.push({
    xml: [
      slideXmlOpen,
      textBoxXml(2, "项目收尾", 700000, 850000, 3200000, 700000, 2400, "1F2024", true),
      textBoxXml(3, "本轮已完成空间方案汇总，可继续进入报价确认、材质调整、客户版本精修与最终汇报。", 700000, 1800000, 7600000, 1200000, 1200, "4B463D"),
      textBoxXml(4, `当前项目共 ${spaces.length} 个空间，建议按空间优先级逐个确认后再进入最终交付。`, 700000, 3400000, 7600000, 800000, 1000, "6B675F"),
      logoMedia ? pictureXml("rId2", 5, "Logo", 11100000, 350000, 800000, 800000) : "",
      slideXmlClose,
    ].join(""),
    media: [logoMedia].filter(Boolean),
  });

  const slideCount = slides.length;
  const slideOverrides = slides.map((_, index) => `<Override PartName="/ppt/slides/slide${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("");
  fs.writeFileSync(path.join(tmpDir, "[Content_Types].xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="jpg" ContentType="image/jpeg"/>
<Default Extension="jpeg" ContentType="image/jpeg"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
${slideOverrides}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`);
  fs.mkdirSync(path.join(tmpDir, "docProps"), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, "docProps", "app.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Codex</Application><Slides>${slideCount}</Slides><PresentationFormat>On-screen Show (16:9)</PresentationFormat></Properties>`);
  fs.writeFileSync(path.join(tmpDir, "docProps", "core.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>办公家具项目总览</dc:title><dc:creator>Codex</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:modified></cp:coreProperties>`);
  fs.writeFileSync(path.join(relsRoot, ".rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);

  const slideIdList = slides.map((_, index) => `<p:sldId id="${256 + index}" r:id="rId${index + 2}"/>`).join("");
  const slideRelList = slides.map((_, index) => `<Relationship Id="rId${index + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${index + 1}.xml"/>`).join("");
  fs.writeFileSync(path.join(pptRoot, "presentation.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slideIdList}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>`);
  fs.writeFileSync(path.join(pptRelsRoot, "presentation.xml.rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>${slideRelList}</Relationships>`);
  fs.writeFileSync(path.join(slideMastersRoot, "slideMaster1.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld name="Master"><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`);
  fs.writeFileSync(path.join(slideMastersRelsRoot, "slideMaster1.xml.rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`);
  fs.writeFileSync(path.join(slideLayoutsRoot, "slideLayout1.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`);
  fs.writeFileSync(path.join(slideLayoutsRelsRoot, "slideLayout1.xml.rels"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`);
  fs.writeFileSync(path.join(themeRoot, "theme1.xml"), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Codex Theme"><a:themeElements><a:clrScheme name="Codex"><a:dk1><a:srgbClr val="1F2024"/></a:dk1><a:lt1><a:srgbClr val="F4F0E8"/></a:lt1><a:dk2><a:srgbClr val="35332E"/></a:dk2><a:lt2><a:srgbClr val="FFFFFF"/></a:lt2><a:accent1><a:srgbClr val="F1DF00"/></a:accent1><a:accent2><a:srgbClr val="A77649"/></a:accent2><a:accent3><a:srgbClr val="667464"/></a:accent3><a:accent4><a:srgbClr val="6F6A60"/></a:accent4><a:accent5><a:srgbClr val="CFC8BA"/></a:accent5><a:accent6><a:srgbClr val="8D877D"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Codex"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="Codex"><a:fillStyleLst><a:solidFill><a:schemeClr val="lt1"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="dk1"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="lt1"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`);

  slides.forEach((slide, index) => {
    fs.writeFileSync(path.join(slidesRoot, `slide${index + 1}.xml`), slide.xml);
    fs.writeFileSync(path.join(slidesRelsRoot, `slide${index + 1}.xml.rels`), slideRelsXml(slide.media));
  });

  const zipResult = spawnSync("zip", ["-qr", outputFile, "."], { cwd: tmpDir, encoding: "utf8" });
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (zipResult.status !== 0) {
    throw new Error((zipResult.stderr || zipResult.stdout || "项目 PPT 打包失败").trim());
  }
}

function generatePptHtml(data) {
  const customer = escapeHtml(data.customer || "客户空间");
  const roomType = escapeHtml(data.roomType || "办公空间");
  const style = escapeHtml(data.style || "现代商务");
  const floorImage = dataUriFromLocalUrl(data.floorUrl);
  const renderImage = dataUriFromLocalUrl(data.renderUrl);
  const logo = dataUriFromLocalUrl("/assets/brand/bear-one-logo.jpg");
  const products = Array.isArray(data.products) ? data.products : [];
  const copy = Array.isArray(data.copy) && data.copy.length ? data.copy : proposalCopy(data);
  const productCards = products.slice(0, 8).map((product) => {
    const img = dataUriFromLocalUrl(product.img);
    return `
      <article class="product-card">
        ${img ? `<img src="${img}" alt="${escapeHtml(product.name)}" />` : `<div class="image-placeholder"></div>`}
        <div>
          <strong>${escapeHtml(product.name)}</strong>
          <span>${escapeHtml(product.type || "家具")} · ${escapeHtml(product.spec || "规格待补充")} · x${escapeHtml(product.qty || 1)}</span>
        </div>
      </article>
    `;
  }).join("");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${customer}${roomType}方案详情页 · BEAR ONE</title>
  <style>
    :root {
      --ink: #1f2024;
      --paper: #f4f0e8;
      --paper-soft: #ebe5d9;
      --line: rgba(31, 32, 36, .18);
      --accent: #f1df00;
      --muted: rgba(31, 32, 36, .62);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #121212;
      color: var(--ink);
      font-family: "Noto Sans SC", "Inter", Arial, sans-serif;
      overflow: hidden;
    }
    .deck {
      width: 100vw;
      height: 100vh;
      display: flex;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-behavior: smooth;
    }
    .slide {
      position: relative;
      width: 100vw;
      height: 100vh;
      flex: 0 0 100vw;
      scroll-snap-align: start;
      background:
        radial-gradient(circle at 20% 8%, rgba(241,223,0,.22), transparent 28%),
        linear-gradient(135deg, var(--paper), var(--paper-soft));
      padding: 5.2vh 5.4vw;
      overflow: hidden;
    }
    .slide.dark {
      background:
        radial-gradient(circle at 78% 18%, rgba(241,223,0,.2), transparent 28%),
        linear-gradient(135deg, #1f2024, #35332e);
      color: #f7f2e7;
    }
    .slide::after {
      content: "";
      position: absolute;
      inset: 0;
      opacity: .18;
      pointer-events: none;
      background-image:
        linear-gradient(rgba(31,32,36,.12) 1px, transparent 1px),
        linear-gradient(90deg, rgba(31,32,36,.08) 1px, transparent 1px);
      background-size: 44px 44px;
      mix-blend-mode: multiply;
    }
    .brand-logo {
      position: absolute;
      left: 5.4vw;
      top: 5.2vh;
      width: 8.4vw;
      min-width: 88px;
      max-width: 132px;
      aspect-ratio: 1;
      object-fit: contain;
      z-index: 3;
      box-shadow: 0 16px 36px rgba(0,0,0,.12);
    }
    .kicker {
      font-family: "IBM Plex Mono", "SFMono-Regular", monospace;
      text-transform: uppercase;
      letter-spacing: .08em;
      font-size: 13px;
      color: var(--muted);
    }
    .dark .kicker { color: rgba(247,242,231,.7); }
    h1, h2 {
      margin: 0;
      font-family: "Noto Serif SC", "Songti SC", serif;
      font-weight: 700;
      letter-spacing: 0;
      line-height: .98;
    }
    h1 { font-size: clamp(52px, 8vw, 124px); max-width: 10ch; }
    h2 { font-size: clamp(38px, 5.4vw, 82px); }
    p { margin: 0; line-height: 1.75; font-size: clamp(16px, 1.35vw, 22px); }
    .hero-layout {
      height: 100%;
      display: grid;
      grid-template-columns: 1.08fr .92fr;
      gap: 4.5vw;
      align-items: end;
      padding-top: 14vh;
      position: relative;
      z-index: 2;
    }
    .hero-copy { display: grid; gap: 3vh; }
    .meta-row {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      font-family: "IBM Plex Mono", monospace;
      font-size: 14px;
      color: var(--muted);
      border-top: 1px solid var(--line);
      padding-top: 18px;
    }
    .hero-image, .image-frame {
      width: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border: 1px solid rgba(255,255,255,.35);
      box-shadow: 0 24px 60px rgba(0,0,0,.25);
      background: rgba(255,255,255,.18);
    }
    .two-up {
      position: relative;
      z-index: 2;
      height: 100%;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 3vw;
      align-items: center;
      padding-top: 8vh;
    }
    .label {
      display: flex;
      justify-content: space-between;
      border-top: 1px solid currentColor;
      padding-top: 12px;
      margin-top: 14px;
      font-family: "IBM Plex Mono", monospace;
      font-size: 13px;
      opacity: .72;
    }
    .detail-grid {
      position: relative;
      z-index: 2;
      height: 100%;
      display: grid;
      grid-template-columns: .82fr 1.18fr;
      gap: 4vw;
      align-items: center;
      padding-top: 9vh;
    }
    .copy-list {
      display: grid;
      gap: 22px;
      margin-top: 28px;
    }
    .copy-list article {
      border-top: 1px solid rgba(247,242,231,.26);
      padding-top: 16px;
    }
    .copy-list strong {
      display: block;
      font-family: "Noto Serif SC", serif;
      font-size: clamp(20px, 2vw, 32px);
      margin-bottom: 8px;
    }
    .product-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    .product-card {
      min-height: 132px;
      display: grid;
      grid-template-columns: 118px 1fr;
      gap: 14px;
      align-items: center;
      border: 1px solid rgba(31,32,36,.14);
      background: rgba(255,255,255,.34);
      padding: 12px;
    }
    .product-card img, .image-placeholder {
      width: 118px;
      height: 96px;
      object-fit: contain;
      background: rgba(255,255,255,.68);
    }
    .product-card strong { display: block; margin-bottom: 6px; font-size: 17px; }
    .product-card span { color: var(--muted); font-size: 13px; line-height: 1.5; }
    .pager {
      position: fixed;
      right: 28px;
      bottom: 22px;
      z-index: 10;
      color: rgba(255,255,255,.68);
      font-family: "IBM Plex Mono", monospace;
      font-size: 12px;
    }
    .placeholder {
      display: grid;
      place-items: center;
      aspect-ratio: 16 / 9;
      border: 1px dashed currentColor;
      opacity: .56;
      font-family: "IBM Plex Mono", monospace;
    }
    @media print {
      body { overflow: visible; background: white; }
      .deck { display: block; overflow: visible; height: auto; }
      .slide { width: 100vw; height: 56.25vw; page-break-after: always; }
      .pager { display: none; }
    }
  </style>
</head>
<body>
  <main class="deck" id="deck">
    <section class="slide dark">
      ${logo ? `<img class="brand-logo" src="${logo}" alt="BEAR ONE 熊一" />` : ""}
      <div class="hero-layout">
        <div class="hero-copy">
          <div class="kicker">Office Furniture Proposal</div>
          <h1>${roomType}<br />方案详情</h1>
          <p>${customer} · ${style}</p>
          <div class="meta-row">
            <span>COLOR FLOOR PLAN</span>
            <span>INTERIOR RENDER</span>
            <span>SALES COPY</span>
          </div>
        </div>
        ${renderImage ? `<img class="hero-image" src="${renderImage}" alt="空间效果图" />` : `<div class="placeholder">等待空间效果图</div>`}
      </div>
    </section>

    <section class="slide light">
      ${logo ? `<img class="brand-logo" src="${logo}" alt="BEAR ONE 熊一" />` : ""}
      <div class="two-up">
        <div>
          <div class="kicker">Plan View · 16:9</div>
          ${floorImage ? `<img class="image-frame" src="${floorImage}" alt="彩平图" />` : `<div class="placeholder">等待彩平图</div>`}
          <div class="label"><span>彩平图</span><span>${roomType}</span></div>
        </div>
        <div>
          <div class="kicker">Spatial Rendering · 16:9</div>
          ${renderImage ? `<img class="image-frame" src="${renderImage}" alt="空间效果图" />` : `<div class="placeholder">等待空间效果图</div>`}
          <div class="label"><span>空间效果图</span><span>${customer}</span></div>
        </div>
      </div>
    </section>

    <section class="slide dark">
      ${logo ? `<img class="brand-logo" src="${logo}" alt="BEAR ONE 熊一" />` : ""}
      <div class="detail-grid">
        <div>
          <div class="kicker">Proposal Narrative</div>
          <h2>从平面图到成交展示</h2>
          <div class="copy-list">
            ${copy.slice(0, 3).map((line, index) => `
              <article>
                <strong>0${index + 1}</strong>
                <p>${escapeHtml(line)}</p>
              </article>
            `).join("")}
          </div>
        </div>
        <div>
          <div class="kicker">Furniture Selection</div>
          <div class="product-grid">
            ${productCards || `<article class="product-card"><div class="image-placeholder"></div><div><strong>待选择产品</strong><span>从产品库选择家具后自动带入详情页</span></div></article>`}
          </div>
        </div>
      </div>
    </section>
  </main>
  <div class="pager">← / → 翻页 · ESC 索引</div>
  <script>
    const deck = document.getElementById("deck");
    function go(delta) {
      deck.scrollBy({ left: window.innerWidth * delta, behavior: "smooth" });
    }
    window.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "Escape") deck.scrollTo({ left: 0, behavior: "smooth" });
    });
  </script>
</body>
</html>`;
}

async function appendLocalImage(form, relPath, fieldName) {
  if (!relPath || !relPath.startsWith("assets/")) return;
  const file = safeJoin(root, relPath);
  if (!file || !fs.existsSync(file)) return;
  const bytes = fs.readFileSync(file);
  form.append(fieldName, new Blob([bytes], { type: contentTypeFor(file) }), path.basename(file));
}

async function saveBlobToFile(blob, dir, fallbackName) {
  if (!blob || !blob.size) return null;
  const safeName = (blob.name || fallbackName).replace(/[\\/:*?"<>|]/g, "-");
  const file = path.join(dir, safeName);
  const bytes = Buffer.from(await blob.arrayBuffer());
  fs.writeFileSync(file, bytes);
  return file;
}

async function blobToGeminiPart(blob, fallbackMime = "image/png") {
  if (!blob || !blob.size) return null;
  const bytes = Buffer.from(await blob.arrayBuffer());
  return {
    inline_data: {
      mime_type: blob.type || fallbackMime,
      data: bytes.toString("base64"),
    },
  };
}

function localImageToGeminiPart(relPath) {
  if (!relPath || !relPath.startsWith("assets/")) return null;
  const file = safeJoin(root, relPath);
  if (!file || !fs.existsSync(file)) return null;
  return {
    inline_data: {
      mime_type: contentTypeFor(file).split(";")[0],
      data: fs.readFileSync(file).toString("base64"),
    },
  };
}

async function blobToDataUrl(blob, fallbackMime = "image/png") {
  if (!blob || !blob.size) return null;
  const bytes = Buffer.from(await blob.arrayBuffer());
  const mime = blob.type || fallbackMime;
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

function localImageToDataUrl(relPath) {
  if (!relPath || !relPath.startsWith("assets/")) return null;
  const file = safeJoin(root, relPath);
  if (!file || !fs.existsSync(file) || !isAllowedLocalImagePath(file)) return null;
  return `data:${contentTypeFor(file).split(";")[0]};base64,${fs.readFileSync(file).toString("base64")}`;
}

function localUrlToAbsolutePath(value) {
  const file = localPathFromUrl(value);
  if (!file || !isAllowedLocalImagePath(file)) return null;
  return file;
}

function localUrlToGeminiPart(value) {
  const file = localUrlToAbsolutePath(value);
  if (!file) return null;
  return {
    inline_data: {
      mime_type: contentTypeFor(file).split(";")[0],
      data: fs.readFileSync(file).toString("base64"),
    },
  };
}

function localUrlToDataUrl(value) {
  const file = localUrlToAbsolutePath(value);
  if (!file) return null;
  return `data:${contentTypeFor(file).split(";")[0]};base64,${fs.readFileSync(file).toString("base64")}`;
}

function curlJson(args, context = {}, options = {}) {
  const marker = "__CODEX_HTTP_STATUS__:";
  const result = spawnSync("curl", withCurlTimeouts([...args, "-w", `\n${marker}%{http_code}`], options), {
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  const stdout = result.stdout || "";
  const markerIndex = stdout.lastIndexOf(marker);
  const responseBody = markerIndex >= 0 ? stdout.slice(0, markerIndex).trimEnd() : stdout.trim();
  const httpStatus = markerIndex >= 0 ? Number(stdout.slice(markerIndex + marker.length).trim()) || 0 : 0;
  if (result.status !== 0) {
    const message = (result.stderr || responseBody || "curl 请求失败").trim();
    logProviderFailure({ ...context, httpStatus, responseBody, error: message });
    throw new Error(message);
  }
  if (httpStatus >= 400) {
    const message = extractErrorMessage(responseBody, `图像接口请求失败：${httpStatus}`);
    logProviderFailure({ ...context, httpStatus, responseBody, error: message });
    throw new Error(message);
  }
  try {
    return JSON.parse(responseBody);
  } catch {
    const text = responseBody.trim();
    if (text) {
      logProviderFailure({ ...context, httpStatus, responseBody: text, error: "图像接口返回非 JSON 内容。" });
      throw new Error(text.slice(0, 300));
    }
    logProviderFailure({ ...context, httpStatus, responseBody: "", error: "图像接口返回为空，无法解析响应。" });
    throw new Error("图像接口返回为空，无法解析响应。");
  }
}

async function callOpenAIImageWithCurl({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl }) {
  if (!openaiApiKey) {
    throw new Error("缺少 OPENAI_API_KEY。请先在启动服务时设置 API Key。");
  }

  const tmpDir = fs.mkdtempSync(path.join(outputsDir, "request-"));
  const localFiles = [];

  try {
    const hasInputImages = Boolean(floorPlan && floorPlan.size) || Boolean(generatedFloorUrl) || Boolean(generatedRenderDraftUrl) || customFiles.length || products.length;
    const endpoint = buildOpenAIEndpoint(hasInputImages ? "edits" : "generations");
    const outputSize = hasInputImages ? "1024x1024" : "1536x1024";
    const requestMaxTimeSeconds = hasInputImages ? curlEditMaxTimeSeconds : curlMaxTimeSeconds;
    const args = ["-sS"];
    if (openaiProxy) args.push("-x", openaiProxy);
    args.push(...await curlResolveArgsFor(endpoint));
    args.push(endpoint);
    args.push("-H", `Authorization: Bearer ${openaiApiKey}`);

    if (!hasInputImages) {
      const payload = JSON.stringify({
        model: openaiModel,
        prompt,
        size: outputSize,
      });
      args.push("-H", "Content-Type: application/json");
      args.push("-d", payload);
    } else {
      args.push("-F", `model=${openaiModel}`);
      args.push("-F", `prompt=${prompt}`);
      args.push("-F", `size=${outputSize}`);
    }

    if (hasInputImages) {
      const floorFile = await saveBlobToFile(floorPlan, tmpDir, "floor-plan.png");
      if (floorFile) localFiles.push(floorFile);
      const generatedFloorFile = localUrlToAbsolutePath(generatedFloorUrl);
      if (generatedFloorFile) localFiles.push(generatedFloorFile);
      const generatedRenderDraftFile = localUrlToAbsolutePath(generatedRenderDraftUrl);
      if (generatedRenderDraftFile) localFiles.push(generatedRenderDraftFile);
      for (const file of customFiles.slice(0, 6)) {
        const saved = await saveBlobToFile(file, tmpDir, "custom-product.png");
        if (saved) localFiles.push(saved);
      }
      for (const product of products) {
        if (!product.img || !product.img.startsWith("assets/")) continue;
        const local = safeJoin(root, product.img);
        if (local && fs.existsSync(local)) localFiles.push(local);
      }
      const imageField = localFiles.length > 1 ? "image[]" : "image";
      for (const file of localFiles) args.push("-F", `${imageField}=@${file}`);
    }

    const json = curlJson(args, {
      provider: "openai",
      baseUrl: openaiBaseUrl,
      model: openaiModel,
    }, {
      maxTimeSeconds: requestMaxTimeSeconds,
    });
    if (json.error) {
      logProviderFailure({
        provider: "openai",
        baseUrl: openaiBaseUrl,
        model: openaiModel,
        httpStatus: 200,
        responseBody: JSON.stringify(json).slice(0, 1200),
        error: json.error.message || "图像接口请求失败。",
      });
      throw new Error(json.error.message || "图像接口请求失败。");
    }

    const first = json.data?.[0];
    if (!first?.b64_json && !first?.url) {
      throw new Error("图像接口没有返回图片。");
    }
    if (first.b64_json) return Buffer.from(first.b64_json, "base64");

    const downloadArgs = ["-sS"];
    if (openaiProxy) downloadArgs.push("-x", openaiProxy);
    downloadArgs.push(first.url);
    const imageResult = spawnSync("curl", withCurlTimeouts(downloadArgs), { maxBuffer: 50 * 1024 * 1024 });
    if (imageResult.status !== 0) throw new Error("图片下载失败。");
    return imageResult.stdout;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function callOpenAIImage({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl }) {
  return callOpenAIImageWithCurl({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl });
}

async function callGeminiImage({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl }) {
  if (!geminiApiKey) {
    throw new Error("缺少 GEMINI_API_KEY。请先在 .env 中设置 Gemini API Key。");
  }

  const parts = [{ text: prompt }];
  const floorPart = await blobToGeminiPart(floorPlan);
  if (floorPart) parts.push(floorPart);
  const generatedFloorPart = localUrlToGeminiPart(generatedFloorUrl);
  if (generatedFloorPart) parts.push(generatedFloorPart);
  const generatedRenderDraftPart = localUrlToGeminiPart(generatedRenderDraftUrl);
  if (generatedRenderDraftPart) parts.push(generatedRenderDraftPart);
  for (const file of customFiles.slice(0, 6)) {
    const part = await blobToGeminiPart(file);
    if (part) parts.push(part);
  }
  for (const product of products) {
    const part = localImageToGeminiPart(product.img);
    if (part) parts.push(part);
  }

  const payload = {
    contents: [{ role: "user", parts }],
    generation_config: {
      response_modalities: ["TEXT", "IMAGE"],
    },
  };
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`;
  const tmpFile = path.join(outputsDir, `gemini-request-${Date.now()}.json`);

  try {
    fs.writeFileSync(tmpFile, JSON.stringify(payload), "utf8");
    const args = ["-sS", endpoint, "-H", `x-goog-api-key: ${geminiApiKey}`, "-H", "Content-Type: application/json", "-d", `@${tmpFile}`];
    if (geminiProxy) args.splice(1, 0, "-x", geminiProxy);
    const json = curlJson(args, {
      provider: "gemini",
      baseUrl: baseUrlForProvider("gemini"),
      model: geminiModel,
    });
    if (json.error) {
      logProviderFailure({
        provider: "gemini",
        baseUrl: baseUrlForProvider("gemini"),
        model: geminiModel,
        httpStatus: 200,
        responseBody: JSON.stringify(json).slice(0, 1200),
        error: json.error.message || "Gemini 图像接口请求失败。",
      });
      throw new Error(json.error.message || "Gemini 图像接口请求失败。");
    }

    const partsOut = json.candidates?.[0]?.content?.parts || [];
    const imagePart = partsOut.find((part) => part.inline_data?.data || part.inlineData?.data);
    const inline = imagePart?.inline_data || imagePart?.inlineData;
    if (!inline?.data) {
      const text = partsOut.map((part) => part.text).filter(Boolean).join(" ").trim();
      throw new Error(text || "Gemini 没有返回图片。");
    }
    return Buffer.from(inline.data, "base64");
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function callOpenRouterImage({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl }) {
  if (!openrouterApiKey) {
    throw new Error("缺少 OPENROUTER_API_KEY。请先在 .env 中设置 OpenRouter API Key。");
  }

  const content = [{ type: "text", text: prompt }];
  const floorUrl = await blobToDataUrl(floorPlan);
  if (floorUrl) content.push({ type: "image_url", image_url: { url: floorUrl } });
  const generatedFloorDataUrl = localUrlToDataUrl(generatedFloorUrl);
  if (generatedFloorDataUrl) content.push({ type: "image_url", image_url: { url: generatedFloorDataUrl } });
  const generatedRenderDraftDataUrl = localUrlToDataUrl(generatedRenderDraftUrl);
  if (generatedRenderDraftDataUrl) content.push({ type: "image_url", image_url: { url: generatedRenderDraftDataUrl } });

  for (const file of customFiles.slice(0, 6)) {
    const url = await blobToDataUrl(file);
    if (url) content.push({ type: "image_url", image_url: { url } });
  }
  for (const product of products) {
    const url = localImageToDataUrl(product.img);
    if (url) content.push({ type: "image_url", image_url: { url } });
  }

  const payload = {
    model: openrouterModel,
    messages: [{ role: "user", content }],
    modalities: ["image", "text"],
    max_tokens: Number(process.env.OPENROUTER_MAX_TOKENS || 1024),
  };
  const tmpFile = path.join(outputsDir, `openrouter-request-${Date.now()}.json`);

  try {
    fs.writeFileSync(tmpFile, JSON.stringify(payload), "utf8");
    const args = [
      "-sS",
      "https://openrouter.ai/api/v1/chat/completions",
      "-H",
      `Authorization: Bearer ${openrouterApiKey}`,
      "-H",
      "Content-Type: application/json",
      "-H",
      "HTTP-Referer: http://127.0.0.1:8790",
      "-H",
      "X-Title: Qujiang Proposal Demo",
      "-d",
      `@${tmpFile}`,
    ];
    if (openrouterProxy) args.splice(1, 0, "-x", openrouterProxy);

    const json = curlJson(args, {
      provider: "openrouter",
      baseUrl: baseUrlForProvider("openrouter"),
      model: openrouterModel,
    });
    if (json.error) {
      logProviderFailure({
        provider: "openrouter",
        baseUrl: baseUrlForProvider("openrouter"),
        model: openrouterModel,
        httpStatus: 200,
        responseBody: JSON.stringify(json).slice(0, 1200),
        error: json.error.message || "OpenRouter 图像接口请求失败。",
      });
      throw new Error(json.error.message || "OpenRouter 图像接口请求失败。");
    }

    const message = json.choices?.[0]?.message;
    const imageUrl = message?.images?.[0]?.image_url?.url || message?.images?.[0]?.url;
    if (!imageUrl) {
      const text = typeof message?.content === "string" ? message.content : JSON.stringify(message?.content || "");
      throw new Error(text || "OpenRouter 没有返回图片。");
    }

    const match = String(imageUrl).match(/^data:([^;]+);base64,(.+)$/);
    if (match) return Buffer.from(match[2], "base64");

    const downloadArgs = ["-sS"];
    if (openrouterProxy) downloadArgs.push("-x", openrouterProxy);
    downloadArgs.push(imageUrl);
    const imageResult = spawnSync("curl", withCurlTimeouts(downloadArgs), { maxBuffer: 50 * 1024 * 1024 });
    if (imageResult.status !== 0) throw new Error("OpenRouter 图片下载失败。");
    return imageResult.stdout;
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function callXAIImage({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl }) {
  if (!xaiApiKey) {
    throw new Error("缺少 XAI_API_KEY。请先设置 xAI API Key。");
  }

  const inputImages = [];
  const floorUrl = await blobToDataUrl(floorPlan);
  if (floorUrl) inputImages.push(floorUrl);
  const generatedFloorDataUrl = localUrlToDataUrl(generatedFloorUrl);
  if (generatedFloorDataUrl) inputImages.push(generatedFloorDataUrl);
  const generatedRenderDraftDataUrl = localUrlToDataUrl(generatedRenderDraftUrl);
  if (generatedRenderDraftDataUrl) inputImages.push(generatedRenderDraftDataUrl);

  for (const file of customFiles.slice(0, 3)) {
    const url = await blobToDataUrl(file);
    if (url) inputImages.push(url);
  }
  for (const product of products) {
    const url = localImageToDataUrl(product.img);
    if (url) inputImages.push(url);
  }

  const endpoint = buildXAIEndpoint(inputImages.length ? "edits" : "generations");
  const imageRefs = inputImages.slice(0, 3).map((url) => ({ type: "image_url", url }));
  const payload = inputImages.length
    ? {
        model: xaiModel,
        prompt,
        ...(imageRefs.length === 1 ? { image: imageRefs[0] } : { images: imageRefs }),
        aspect_ratio: "16:9",
        n: 1,
      }
    : {
        model: xaiModel,
        prompt,
        aspect_ratio: "16:9",
        n: 1,
      };
  const tmpFile = path.join(outputsDir, `xai-request-${Date.now()}.json`);

  try {
    fs.writeFileSync(tmpFile, JSON.stringify(payload), "utf8");
    const args = [
      "-sS",
      endpoint,
      "-H",
      `Authorization: Bearer ${xaiApiKey}`,
      "-H",
      "Content-Type: application/json",
      "-d",
      `@${tmpFile}`,
    ];
    if (xaiProxy) args.splice(1, 0, "-x", xaiProxy);
    args.splice(xaiProxy ? 3 : 1, 0, ...await curlResolveArgsFor(endpoint));
    const json = curlJson(args, {
      provider: "xai",
      baseUrl: xaiBaseUrl,
      model: xaiModel,
    });
    if (json.error) {
      logProviderFailure({
        provider: "xai",
        baseUrl: xaiBaseUrl,
        model: xaiModel,
        httpStatus: 200,
        responseBody: JSON.stringify(json).slice(0, 1200),
        error: json.error.message || "xAI 图像接口请求失败。",
      });
      throw new Error(json.error.message || "xAI 图像接口请求失败。");
    }

    const first = json.data?.[0];
    const imageUrl = first?.url || first?.image_url?.url;
    const b64 = first?.b64_json || first?.base64;
    if (b64) return Buffer.from(b64, "base64");
    if (!imageUrl) throw new Error("xAI 没有返回图片。");

    const match = String(imageUrl).match(/^data:([^;]+);base64,(.+)$/);
    if (match) return Buffer.from(match[2], "base64");

    const downloadArgs = ["-sS"];
    if (xaiProxy) downloadArgs.push("-x", xaiProxy);
    downloadArgs.push(imageUrl);
    const imageResult = spawnSync("curl", withCurlTimeouts(downloadArgs), { maxBuffer: 50 * 1024 * 1024 });
    if (imageResult.status !== 0) throw new Error("xAI 图片下载失败。");
    return imageResult.stdout;
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function callImageModel({ prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl }) {
  const payload = { prompt, floorPlan, customFiles, products, generatedFloorUrl, generatedRenderDraftUrl };
  return callOpenAIImage(payload);
}

async function handleGenerate(req, res) {
  try {
    const contentLength = Number(req.headers["content-length"] || 0);
    if (Number.isFinite(contentLength) && contentLength > maxRequestBytes) {
      return send(res, 413, JSON.stringify({ ok: false, error: "请求体过大，单次请求最大 60MB。" }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    }

    const form = await parseMultipart(req);
    const kind = String(form.get("kind") || "render");
    const prompt = String(form.get("prompt") || "").trim();
    const products = JSON.parse(String(form.get("products") || "[]"));
    const floorPlan = form.get("floorPlan");
    const generatedFloorUrl = String(form.get("generatedFloorUrl") || "").trim();
    const generatedRenderDraftUrl = String(form.get("generatedRenderDraftUrl") || "").trim();
    const customFiles = form.getAll("customFurniture").filter((file) => file && file.size);
    const stageReferenceFiles = form.getAll("stageReference").filter((file) => file && file.size);

    if (customFiles.length > maxCustomFurnitureCount) {
      return send(res, 400, JSON.stringify({ ok: false, error: "customFurniture 最多 6 张。" }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    }
    if (stageReferenceFiles.length > maxStageReferenceCount) {
      return send(res, 400, JSON.stringify({ ok: false, error: "stageReference 最多 6 张。" }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    }

    const allFiles = [floorPlan, ...customFiles, ...stageReferenceFiles].filter(Boolean);
    for (const file of allFiles) {
      if (Number(file.size || 0) > maxSingleFileBytes) {
        return send(res, 400, JSON.stringify({ ok: false, error: `文件 ${file.name || "unknown"} 超过 10MB 限制。` }), {
          "Content-Type": "application/json; charset=utf-8",
        });
      }
    }
    const totalUploadSize = allFiles.reduce((sum, file) => sum + Number(file.size || 0), 0);
    if (totalUploadSize > maxRequestBytes) {
      return send(res, 413, JSON.stringify({ ok: false, error: "上传总大小超过 60MB 限制。" }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    }

    const combinedCustomFiles = customFiles.concat(stageReferenceFiles);
    const sourceProducts = kind === "floor" ? [] : products;
    const sourceCustomFiles = kind === "floor" ? stageReferenceFiles : combinedCustomFiles;
    const sourceGeneratedFloorUrl = kind === "floor" ? "" : generatedFloorUrl;
    const sourceGeneratedRenderDraftUrl = kind === "floor" || kind === "render-draft" ? "" : generatedRenderDraftUrl;

    if (!prompt) throw new Error("缺少生成提示词。");

    const png = await callImageModel({
      prompt,
      floorPlan,
      customFiles: sourceCustomFiles,
      products: sourceProducts,
      generatedFloorUrl: sourceGeneratedFloorUrl,
      generatedRenderDraftUrl: sourceGeneratedRenderDraftUrl,
    });
    const fileName = fileNameFromKind(kind);
    fs.writeFileSync(path.join(outputsDir, fileName), png);

    send(res, 200, JSON.stringify({ ok: true, url: `outputs/${fileName}` }), {
      "Content-Type": "application/json; charset=utf-8",
    });
  } catch (error) {
    send(res, 500, JSON.stringify({ ok: false, error: error.message }), {
      "Content-Type": "application/json; charset=utf-8",
    });
  }
}

async function handleHealth(req, res) {
  const openAITarget = openAIHealthTarget();
  const health = {
    ok: true,
    imageProvider,
    keyLoaded: Boolean(openaiApiKey),
    xaiKeyLoaded: Boolean(xaiApiKey),
    imageModel: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
    xaiModel,
    proxy: openaiProxy || null,
    openaiBaseUrl,
    apiHost: openAITarget.host,
    dns: null,
  };

  try {
    if (!openAITarget.host) throw new Error("OPENAI_BASE_URL 无法解析主机名。");
    const lookup = await dns.lookup(openAITarget.host);
    health.dns = { ok: true, address: lookup.address, family: lookup.family };
  } catch (error) {
    health.ok = false;
    health.dns = { ok: false, error: error.message, code: error.code };
  }

  send(res, 200, JSON.stringify(health, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
  });
}

async function handleGeneratePpt(req, res) {
  try {
    const data = await parseJson(req);
    const fileName = stampName("ppt-detail", "pptx");
    await writePptxFile(data, path.join(outputsDir, fileName));

    send(res, 200, JSON.stringify({ ok: true, url: `outputs/${fileName}` }), {
      "Content-Type": "application/json; charset=utf-8",
    });
  } catch (error) {
    send(res, 500, JSON.stringify({ ok: false, error: error.message }), {
      "Content-Type": "application/json; charset=utf-8",
    });
  }
}

async function handleGenerateProjectPpt(req, res) {
  try {
    const data = await parseJson(req);
    const fileName = stampName("project-summary", "pptx");
    await writeProjectPptxFile(data, path.join(outputsDir, fileName));
    send(res, 200, JSON.stringify({ ok: true, url: `outputs/${fileName}` }), {
      "Content-Type": "application/json; charset=utf-8",
    });
  } catch (error) {
    send(res, 500, JSON.stringify({ ok: false, error: error.message }), {
      "Content-Type": "application/json; charset=utf-8",
    });
  }
}

module.exports = {
  root,
  port,
  outputsDir,
  openaiApiKey,
  openaiProxy,
  openaiBaseUrl,
  xaiApiKey,
  xaiModel,
  imageProvider,
  maxSingleFileBytes,
  maxRequestBytes,
  maxCustomFurnitureCount,
  maxStageReferenceCount,
  send,
  resolveLocalOrigin,
  safeJoin,
  contentTypeFor,
  decodeUrlPathname,
  publicStaticFile,
  localPathFromUrl,
  localUrlToAbsolutePath,
  fileNameFromKind,
  stampName,
  writePptxFile,
  writeProjectPptxFile,
  callOpenAIImage,
  callGeminiImage,
  callOpenRouterImage,
  callXAIImage,
  callImageModel,
  parseJson,
  parseMultipart,
  handleHealth,
  handleGenerate,
  handleGeneratePpt,
  handleGenerateProjectPpt,
};
