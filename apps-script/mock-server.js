// Local stand-in for the deployed Apps Script web app (same Code.gs logic, in-memory sheet). For testing only.
const http = require('http'), { create } = require('./harness');
const be = create('test-key');
http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const u = new URL(req.url, 'http://x');
  if (req.method === 'GET') { res.writeHead(200, cors); return res.end(JSON.stringify(be.get(Object.fromEntries(u.searchParams)))); }
  let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { res.writeHead(200, cors); res.end(JSON.stringify(be.post(JSON.parse(b)))); });
}).listen(8788, () => console.log('mock backend on 8788'));
