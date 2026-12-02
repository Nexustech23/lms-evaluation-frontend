// Loaded only by explicitly offline verification commands via NODE_OPTIONS.
const net = require('node:net');
const local = host => ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)
  || (process.env.REPORT_QA_ALLOW_FONT_DOWNLOADS === 'true'
    && ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(host));
const deny = () => { throw new Error('External network disabled during offline report verification'); };
for (const scheme of ['node:http', 'node:https']) {
  const transport = require(scheme);
  for (const method of ['request', 'get']) {
    const original = transport[method];
    transport[method] = function (...args) {
      const target = args[0];
      const host = typeof target === 'string' || target instanceof URL
        ? new URL(target).hostname : target?.hostname || target?.host || 'localhost';
      if (!local(host)) deny();
      return original.apply(this, args);
    };
  }
}
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  let options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof options === 'object' ? options?.host : typeof args[1] === 'string' ? args[1] : null;
  if (host && !local(host)) deny();
  return connect.apply(this, args);
};
if (global.fetch) {
  const fetch = global.fetch;
  global.fetch = function (input, options) {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    if (!local(url.hostname)) deny();
    return fetch(input, options);
  };
}
