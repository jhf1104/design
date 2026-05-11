const { corsHeaders } = require("../middleware/cors.cjs");

function sendJson(res, status, payload) {
  return send(res, status, JSON.stringify(payload), {
    "Content-Type": "application/json; charset=utf-8",
  });
}

function sendText(res, status, body) {
  return send(res, status, body, {
    "Content-Type": "text/plain; charset=utf-8",
  });
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    ...corsHeaders(res.req || { headers: {} }),
    ...headers,
  });
  res.end(body);
}

module.exports = {
  send,
  sendJson,
  sendText,
};
