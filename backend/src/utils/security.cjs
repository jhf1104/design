const pathGuard = require("./pathGuard.cjs");

module.exports = {
  decodeUrlPathname: pathGuard.decodeUrlPathname,
  publicStaticFile: pathGuard.publicStaticFile,
};
