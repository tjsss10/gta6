'use strict';
// Single Vercel serverless function for every /api/* route (see vercel.json rewrites).
const { handle } = require('../lib/router');

module.exports = handle;
