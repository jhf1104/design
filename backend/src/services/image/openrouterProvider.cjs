const runtime = require("./providerRouter.cjs");

async function generateWithOpenRouter(payload) {
  return runtime.callOpenRouterImage(payload);
}

module.exports = {
  generateWithOpenRouter,
};
