// Enkel server slik at iPad/mobil på samme wifi kan åpne spillet.
// Kjør:  node start-server.js   (eller dobbeltklikk start-server.bat)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = __dirname;
const port = Number(process.argv[2] || 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml'
};

http.createServer(function (req, res) {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(root, p));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end('Forbudt'); }
  fs.readFile(f, function (err, data) {
    if (err) { res.writeHead(404); return res.end('Fant ikke filen'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, '0.0.0.0', function () {
  console.log('\n  Leo og Mattesauene kjører!\n');
  console.log('  På denne PC-en:   http://localhost:' + port);
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach(function (name) {
    nets[name].forEach(function (n) {
      if (n.family === 'IPv4' && !n.internal) console.log('  På iPad (samme wifi):   http://' + n.address + ':' + port);
    });
  });
  console.log('\n  Trykk Ctrl+C for å stoppe.\n');
});
