function buildIndexHtml() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Nexus Roadmap — Standalone Preview</title>
    <link rel="stylesheet" href="/preview.css" />
    <style>
      :root {
        --font-interface: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        --font-monospace: ui-monospace, SFMono-Regular, Menlo, monospace;
      }

      html, body, #app {
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        overflow: hidden;
        background: #141724;
      }

      .cr-preview-toast {
        position: fixed;
        left: 16px;
        bottom: 62px;
        z-index: 9999;
        max-width: min(460px, calc(100vw - 32px));
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding: 8px 12px;
        background: rgba(26, 27, 38, 0.96);
        border: 1px solid #7dcfff;
        color: #c0caf5;
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 11px;
        opacity: 0;
        pointer-events: none;
        transform: translateY(6px);
        transition: opacity 150ms ease, transform 150ms ease;
      }

      .cr-preview-toast.is-visible {
        opacity: 1;
        transform: translateY(0);
      }
    </style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/preview.js"></script>
  </body>
</html>`;
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (chunks.length === 0) return {};

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

function sendJson(res, statusCode, payload) {
  sendText(res, statusCode, 'application/json; charset=utf-8', JSON.stringify(payload));
}

function sendText(res, statusCode, contentType, body) {
  res.writeHead(statusCode, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
  res.end(body);
}

export { buildIndexHtml, readJsonBody, sendJson, sendText };
