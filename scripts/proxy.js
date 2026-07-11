import http from "node:http";
import net from "node:net";

const VITE_PORT = Number(process.env.VITE_PORT) || 5173;
const COLYSEUS_PORT = Number(process.env.COLYSEUS_PORT) || 2567;
const PROXY_PORT = Number(process.env.PROXY_PORT) || 3000;

const COLYSEUS_HTTP_PATHS = ["/playground", "/health"];

function proxyRequest(req, res, targetPort) {
  const options = {
    hostname: "127.0.0.1",
    port: targetPort,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, connection: "close" },
  };
  const proxy = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });
  proxy.on("error", (err) => {
    console.error(`Proxy error to :${targetPort}`, err.message);
    if (!res.headersSent) {
      res.writeHead(502);
      res.end("Proxy error");
    }
  });
  req.pipe(proxy, { end: true });
}

const server = http.createServer((req, res) => {
  const isColyseusPath = COLYSEUS_HTTP_PATHS.some((p) =>
    req.url.startsWith(p)
  );
  if (isColyseusPath) {
    proxyRequest(req, res, COLYSEUS_PORT);
  } else {
    proxyRequest(req, res, VITE_PORT);
  }
});

server.on("upgrade", (req, socket, head) => {
  const target = net.connect(COLYSEUS_PORT, "127.0.0.1", () => {
    target.write(
      `GET ${req.url} HTTP/1.1\r\n` +
        `Host: ${req.headers.host}\r\n` +
        `Upgrade: websocket\r\n` +
        `Connection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${req.headers["sec-websocket-key"]}\r\n` +
        `Sec-WebSocket-Version: ${req.headers["sec-websocket-version"]}\r\n` +
        (req.headers["sec-websocket-protocol"]
          ? `Sec-WebSocket-Protocol: ${req.headers["sec-websocket-protocol"]}\r\n`
          : "") +
        `\r\n`
    );
    target.write(head);
    target.pipe(socket);
    socket.pipe(target);
  });
  target.on("error", (err) => {
    console.error("WebSocket proxy error:", err.message);
    socket.destroy();
  });
});

server.listen(PROXY_PORT, () => {
  console.log(`Proxy → http://localhost:${PROXY_PORT}`);
  console.log(`  Vite ${VITE_PORT}  |  Colyseus ${COLYSEUS_PORT}`);
});
