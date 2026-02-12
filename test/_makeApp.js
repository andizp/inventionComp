// test/_makeApp.js
const path = require("path");

module.exports = function makeApp(options = {}) {
  const routePath = options.routePath || options.route || "../routes";
  const stubs = options.stubs || {};
  const sessionData = options.sessionData || {};
  const mountPath = options.mountPath || "/";
  const extraMiddleware = options.extraMiddleware || [];

  const express = require("express");

  let proxyquire = null;
  try {
    proxyquire = require("proxyquire").noCallThru();
  } catch (e) {
    proxyquire = null;
  }

  // Robust module resolver: coba beberapa kemungkinan sampai ketemu
  function tryResolveModule(p) {
    try {
      return require.resolve(p);
    } catch (e) {
      return null;
    }
  }

  // Normalize: jika routePath adalah module id (contoh 'routes/leaderboard.routes')
  // atau relatif ('../routes/leaderboard.routes'), kita coba beberapa base:
  //  1) as-is (module id)
  //  2) relative to process.cwd()
  //  3) relative to this test file (__dirname)
  //  4) try with .js appended for both cwd and __dirname
  let resolvedRoutePath =
    tryResolveModule(routePath) ||
    tryResolveModule(path.resolve(process.cwd(), routePath)) ||
    tryResolveModule(path.resolve(__dirname, routePath)) ||
    tryResolveModule(path.resolve(process.cwd(), routePath + ".js")) ||
    tryResolveModule(path.resolve(__dirname, routePath + ".js"));

  if (!resolvedRoutePath) {
    // last attempt: check if routePath refers to a directory 'routes' (mount index)
    try {
      const maybeIndex = path.resolve(process.cwd(), routePath, "index.js");
      if (require("fs").existsSync(maybeIndex)) resolvedRoutePath = maybeIndex;
    } catch (e) {}
  }

  if (!resolvedRoutePath) {
    // fail early with helpful message showing attempted candidates
    const tried = [
      routePath,
      path.resolve(process.cwd(), routePath),
      path.resolve(__dirname, routePath),
      path.resolve(process.cwd(), routePath + ".js"),
      path.resolve(__dirname, routePath + ".js"),
      path.resolve(process.cwd(), routePath, "index.js"),
    ].map((p) => String(p));
    throw new Error(
      `[test/_makeApp] Could not resolve route module. Tried:\n${tried
        .map((t) => "  - " + t)
        .join("\n")}\n\nPass routePath in tests as relative to project root or ensure mocha cwd is project root.`
    );
  }

  // require the route, using proxyquire if provided and stubs present
  let routeModule;
  if (proxyquire && Object.keys(stubs).length > 0) {
    routeModule = proxyquire(resolvedRoutePath, stubs);
  } else {
    routeModule = require(resolvedRoutePath);
  }

  const app = express();
  app.disable("x-powered-by");

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // test session injector
  app.use((req, res, next) => {
    req.session = Object.assign({}, sessionData || {});
    try {
      const hdr = req.headers["x-test-session"];
      if (hdr) {
        const parsed = JSON.parse(hdr);
        if (parsed && typeof parsed === "object") {
          req.session = Object.assign(req.session, parsed);
        }
      }
    } catch (e) {}
    req.session.userId =
      req.session.userId ||
      req.session.user_id ||
      req.session.uid ||
      req.session.id;
    next();
  });

  if (Array.isArray(extraMiddleware)) {
    extraMiddleware.forEach((m) => {
      if (typeof m === "function") app.use(m);
    });
  }

  // mount route: support router, middleware factory, or exported function
  try {
    if (typeof routeModule === "function") {
      // try calling it; many route files export a router directly (function or Router)
      const maybeRouter = routeModule();
      if (maybeRouter && typeof maybeRouter === "object" && typeof maybeRouter.use === "function") {
        app.use(mountPath, maybeRouter);
      } else {
        // routeModule might itself be a middleware (function(req,res,next))
        app.use(mountPath, routeModule);
      }
    } else {
      app.use(mountPath, routeModule);
    }
  } catch (err) {
    // fallback: if factory call fails, mount module directly
    app.use(mountPath, routeModule);
  }

  // minimal error handler to help test debugging
  app.use((err, req, res, next) => {
    // eslint-disable-next-line no-console
    console.error("[test/_makeApp] Unhandled error:", err && err.stack ? err.stack : err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: err && err.message ? err.message : String(err) });
  });

  return app;
};
