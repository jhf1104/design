const runtime = require("./providerRouter.cjs");

async function generateWithOpenAI(payload) {
  return runtime.callOpenAIImage(payload);
}

module.exports = {
  generateWithOpenAI,
};
