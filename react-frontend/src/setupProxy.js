const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    ['/api', '/sanctum', '/storage'],
    createProxyMiddleware({
      target: 'http://127.0.0.1:8000',
      changeOrigin: true,
      xfwd: true,
      cookieDomainRewrite: "",
      cookiePathRewrite: "/",
    })
  );
};
