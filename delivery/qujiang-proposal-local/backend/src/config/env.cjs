const path = require("path");
const fs = require("fs");

const root = path.resolve(__dirname, "../../..");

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

const port = Number(process.env.PORT || 8790);
const outputsDir = path.join(root, "outputs");
const openaiApiKey = process.env.OPENAI_API_KEY || "";
const geminiApiKey = process.env.GEMINI_API_KEY || "";
const openrouterApiKey = process.env.OPENROUTER_API_KEY || "";
const xaiApiKey = process.env.XAI_API_KEY || "";
const imageProvider = (process.env.IMAGE_PROVIDER || (xaiApiKey ? "xai" : openrouterApiKey ? "openrouter" : geminiApiKey ? "gemini" : "openai")).toLowerCase();

module.exports = {
  root,
  port,
  outputsDir,
  openaiApiKey,
  geminiApiKey,
  openrouterApiKey,
  xaiApiKey,
  imageProvider,
  keyLoaded: Boolean(openaiApiKey),
};
