import { createServer } from 'node:http';
import { handleHealth } from './health.js';

const port = Number(process.env.PORT ?? 3000);

const server = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(handleHealth()));
    return;
  }
  res.writeHead(404).end();
});

server.listen(port, '0.0.0.0', () => {
  console.log(`server listening on ${port}`);
});
