// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// The API lives in server/ with its own node_modules; keep Metro out of it.
const serverDir = path.join(__dirname, 'server').replace(/[/\\]/g, '[/\\\\]');
config.resolver.blockList = [new RegExp(`${serverDir}[/\\\\].*`)];

module.exports = config;
