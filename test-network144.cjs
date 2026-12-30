'use strict'
const net = require('node:net')
const dns = require('node:dns')
const dgram = require('node:dgram')
const local = new Set(['127.0.0.1', '::1', 'localhost'])
const connect = net.Socket.prototype.connect

function deny() {
  process.stderr.write('NON-LOOPBACK NETWORK ATTEMPT\n')
  process.exit(91)
}
net.Socket.prototype.connect = function (...args) {
  let options = args[0]
  if (Array.isArray(options)) options = options[0]
  if (typeof options === 'number') options = { host: typeof args[1] === 'string' ? args[1] : 'localhost' }
  if (typeof options === 'string') options = { path: options }
  if (!options?.path && !local.has(options?.host ?? 'localhost')) deny()
  return connect.apply(this, args)
}
for (const item of [dns, dns.promises]) {
  for (const name of Object.keys(item)) {
    if (name.startsWith('resolve') || name === 'reverse') item[name] = deny
  }
  const lookup = item.lookup
  item.lookup = function (host, ...args) {
    if (!local.has(host)) deny()
    return lookup.call(this, host, ...args)
  }
}
dgram.createSocket = deny
const fetch = globalThis.fetch
globalThis.fetch = function (input, ...args) {
  if (!local.has(new URL(typeof input === 'string' || input instanceof URL ? input : input.url).hostname)) deny()
  return fetch.call(this, input, ...args)
}
