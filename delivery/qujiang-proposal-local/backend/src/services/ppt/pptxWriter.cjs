const runtime = require("../image/providerRouter.cjs");

async function writePptxFile(data, outputFile) {
  return runtime.writePptxFile(data, outputFile);
}

async function writeProjectPptxFile(data, outputFile) {
  return runtime.writeProjectPptxFile(data, outputFile);
}

module.exports = {
  writePptxFile,
  writeProjectPptxFile,
};
