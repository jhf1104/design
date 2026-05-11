const { handleGenerate } = require("../services/image.service.cjs");

function matchImageRoute(req, res) {
  if (req.method === "POST" && req.url === "/api/generate-image") {
    handleGenerate(req, res);
    return true;
  }
  return false;
}

module.exports = {
  matchImageRoute,
};
