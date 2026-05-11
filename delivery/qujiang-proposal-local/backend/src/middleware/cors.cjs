const runtime = require("../services/image/providerRouter.cjs");

function corsHeaders(req) {
  const origin = String(req.headers?.origin || "");
  const allowOrigin = runtime.resolveLocalOrigin(origin);
  const headers = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
  if (allowOrigin) headers["Access-Control-Allow-Origin"] = allowOrigin;
  return headers;
}

module.exports = {
  corsHeaders,
};
