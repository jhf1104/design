const fs = require("fs");
const http = require("http");
const { send } = require("./utils/http.cjs");
const { contentTypeFor } = require("./services/file.service.cjs");
const { decodeUrlPathname, publicStaticFile } = require("./utils/pathGuard.cjs");
const { exceedsBodyLimit } = require("./middleware/bodyLimit.cjs");
const { matchHealthRoute } = require("./routes/health.routes.cjs");
const { matchImageRoute } = require("./routes/image.routes.cjs");
const { matchPptRoutes } = require("./routes/ppt.routes.cjs");
const { matchQuoteRoutes } = require("./routes/quote.routes.cjs");

function createAppServer() {
  return http.createServer((req, res) => {
    if (req.method === "OPTIONS") return send(res, 204, "");
    if (req.method === "POST" && exceedsBodyLimit(req)) {
      return send(res, 413, JSON.stringify({ ok: false, error: "请求体过大，单次请求最大 60MB。" }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    }
    if (matchHealthRoute(req, res)) return;
    if (matchImageRoute(req, res)) return;
    if (matchPptRoutes(req, res)) return;
    if (matchQuoteRoutes(req, res)) return;

    const rawPath = req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0];
    const requested = decodeUrlPathname(rawPath);
    if (!requested) {
      return send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" });
    }

    const file = publicStaticFile(requested);
    if (!file) {
      return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
    }

    return send(res, 200, fs.readFileSync(file), { "Content-Type": contentTypeFor(file) });
  });
}

module.exports = {
  createAppServer,
};
