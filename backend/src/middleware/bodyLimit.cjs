const runtime = require("../services/image/providerRouter.cjs");

function exceedsBodyLimit(req) {
  const contentLength = Number(req.headers?.["content-length"] || 0);
  if (!Number.isFinite(contentLength)) return false;
  return contentLength > runtime.maxRequestBytes;
}

module.exports = {
  exceedsBodyLimit,
};
