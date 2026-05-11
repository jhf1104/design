const runtime = require("./providerRouter.cjs");

async function generateWithXAI(payload) {
  return runtime.callXAIImage(payload);
}

module.exports = {
  generateWithXAI,
};
