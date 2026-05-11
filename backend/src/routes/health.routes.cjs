const runtime = require("../services/image/providerRouter.cjs");

function matchHealthRoute(req, res) {
  if (req.method === "GET" && req.url === "/api/health") {
    runtime.handleHealth(req, res);
    return true;
  }
  return false;
}

module.exports = {
  matchHealthRoute,
};
