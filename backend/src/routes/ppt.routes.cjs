const { handleGeneratePpt, handleGenerateProjectPpt } = require("../services/ppt.service.cjs");

function matchPptRoutes(req, res) {
  if (req.method === "POST" && req.url === "/api/generate-ppt-detail") {
    handleGeneratePpt(req, res);
    return true;
  }
  if (req.method === "POST" && req.url === "/api/generate-project-ppt") {
    handleGenerateProjectPpt(req, res);
    return true;
  }
  return false;
}

module.exports = {
  matchPptRoutes,
};
