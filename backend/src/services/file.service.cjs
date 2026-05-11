const runtime = require("./image/providerRouter.cjs");

module.exports = {
  contentTypeFor: runtime.contentTypeFor,
  publicStaticFile: runtime.publicStaticFile,
  decodeUrlPathname: runtime.decodeUrlPathname,
};
