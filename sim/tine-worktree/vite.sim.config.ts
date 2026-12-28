// Local simulator config (untracked, Tine Beta 0.10.0-beta.4): Tine's config
// minus the PDF decoder plugin (needs Emscripten; PDFs won't render). With the
// local src/backends/mock.ts patch, Settings → Custom CSS → Edit global CSS reads and
// saves the file named by MATERIAL_CSS (device CSS).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import base from "./vite.config";
const cssFile = process.env.MATERIAL_CSS;
if (!cssFile) throw new Error("Set MATERIAL_CSS to the path of material-for-tine.css.");
const materialPreview = {
  name: "material-preview",
  configureServer(server: any) {
    // Device CSS for the patched mock backend: reads and writes the theme file,
    // with the same revision guard as Tine's native global_save. Each save
    // first copies the previous version to <file>.bak.
    const rev = (text: string) => crypto.createHash("sha256").update(text).digest("hex");
    server.middlewares.use("/__device-global.css", (req: any, res: any) => {
      const current = fs.existsSync(cssFile) ? fs.readFileSync(cssFile, "utf8") : null;
      if (req.method === "GET") {
        res.setHeader("Content-Type", "text/css");
        res.setHeader("Cache-Control", "no-store");
        if (current !== null) res.setHeader("x-revision", rev(current));
        res.end(current ?? "");
        return;
      }
      let body = "";
      req.on("data", (c: any) => { body += c; });
      req.on("end", () => {
        const { text, revision } = JSON.parse(body);
        if ((current === null ? null : rev(current)) !== (revision ?? null)) {
          res.statusCode = 409; res.end("CSS conflict: reload the disk version before saving"); return;
        }
        if (current !== null) fs.writeFileSync(cssFile + ".bak", current);
        fs.writeFileSync(cssFile, text);
        res.setHeader("x-revision", rev(text));
        res.end("ok");
      });
    });
  },
};
export default (env: any) => {
  const cfg: any = typeof base === "function" ? (base as any)(env) : base;
  return { ...cfg, plugins: [...(cfg.plugins ?? []).flat().filter((p: any) => p?.name !== "pdfjs-offline-assets"), materialPreview] };
};
