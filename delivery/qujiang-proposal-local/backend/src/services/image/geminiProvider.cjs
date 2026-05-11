const runtime = require("./providerRouter.cjs");

async function generateWithGemini(payload) {
  return runtime.callGeminiImage(payload);
}

module.exports = {
  generateWithGemini,
};
