const fs = require("fs");
const path = require("path");
const { outputsDir } = require("../../config/env.cjs");
const runtime = require("../image/providerRouter.cjs");

function ensureOutputsDir() {
  fs.mkdirSync(outputsDir, { recursive: true });
}

function fileNameFromKind(kind) {
  return runtime.fileNameFromKind(kind);
}

function stampName(prefix, ext) {
  return runtime.stampName(prefix, ext);
}

function writeOutputFile(fileName, bytes) {
  ensureOutputsDir();
  const file = path.join(outputsDir, fileName);
  fs.writeFileSync(file, bytes);
  return file;
}

module.exports = {
  outputsDir,
  ensureOutputsDir,
  fileNameFromKind,
  stampName,
  writeOutputFile,
};
