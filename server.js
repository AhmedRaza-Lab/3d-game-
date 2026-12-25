import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const file = path === "/" ? "index.html" : path.slice(1);
  const asset = /^assets\/[a-z]+\.webp$/.test(file);
  if (asset || /^[a-z]+\.(html|js)$/.test(file)) {
    try {
      const data = await readFile(new URL("./public/" + file, import.meta.url));
      res.writeHead(200, {
        "Content-Type": asset
          ? "image/webp"
          : file.endsWith(".js")
            ? "text/javascript"
            : "text/html",
        "Cache-Control": "no-store",
      });
      return res.end(data);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(port, "0.0.0.0", () =>
  console.log("Mower Rush running on http://localhost:" + port),
);
