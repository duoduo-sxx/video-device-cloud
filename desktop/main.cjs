const { app, BrowserWindow, dialog, shell } = require("electron");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

let rendererServer;

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function getRendererRoot() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "renderer")
    : path.join(__dirname, "..", "dist");
}

function startRendererServer() {
  const rendererRoot = getRendererRoot();
  const indexPath = path.join(rendererRoot, "index.html");

  if (!fs.existsSync(indexPath)) {
    throw new Error(`找不到页面入口：${indexPath}\n请先执行 npm run build 后再打包。`);
  }

  rendererServer = http.createServer((request, response) => {
    try {
      const requestUrl = new URL(request.url || "/", "http://127.0.0.1");
      const pathname = decodeURIComponent(requestUrl.pathname);
      const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      let filePath = path.resolve(rendererRoot, relativePath);

      // Do not allow requests to escape the packaged renderer directory.
      if (filePath !== rendererRoot && !filePath.startsWith(`${rendererRoot}${path.sep}`)) {
        response.writeHead(403).end("Forbidden");
        return;
      }

      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        // Support client-side routes while returning a real 404 for missing
        // assets such as images, scripts and stylesheets.
        if (!path.extname(relativePath)) {
          filePath = indexPath;
        } else {
          response.writeHead(404).end("Not found");
          return;
        }
      }

      const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
      response.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": "no-cache",
      });
      fs.createReadStream(filePath).pipe(response);
    } catch (error) {
      response.writeHead(500).end(String(error));
    }
  });

  return new Promise((resolve, reject) => {
    rendererServer.once("error", reject);
    rendererServer.listen(0, "127.0.0.1", () => {
      const address = rendererServer.address();
      if (!address || typeof address === "string") {
        reject(new Error("无法启动本地页面服务。"));
        return;
      }
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

function createWindow(rendererUrl) {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.once("ready-to-show", () => window.show());

  // Keep the local application inside Electron and open external links in the
  // user's default browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  window.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedUrl) => {
    dialog.showErrorBox(
      "智能硬件多终端兼容管理系统页面加载失败",
      `${errorDescription} (${errorCode})\n${validatedUrl}`,
    );
  });

  void window.loadURL(rendererUrl);
}

app.whenReady().then(async () => {
  try {
    const rendererUrl = await startRendererServer();
    createWindow(rendererUrl);

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(rendererUrl);
    });
  } catch (error) {
    dialog.showErrorBox("智能硬件多终端兼容管理系统启动失败", String(error));
    app.quit();
  }
});

app.on("before-quit", () => rendererServer?.close());

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
