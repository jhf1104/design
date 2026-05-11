const { createAppServer } = require("./backend/src/app.cjs");
const { port, keyLoaded } = require("./backend/src/config/env.cjs");

const server = createAppServer();

server.listen(port, "127.0.0.1", () => {
  console.log(`Proposal demo server: http://127.0.0.1:${port}`);
  console.log(keyLoaded ? "Image generation key loaded." : "Set OPENAI_API_KEY before generating real images.");
});
