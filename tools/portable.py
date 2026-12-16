import base64, json, re, mimetypes
from pathlib import Path
import argparse

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(
    description="Create a portable offline copy of the site."
)
parser.add_argument("output", type=Path)
parser.add_argument(
    "--media",
    type=Path,
    help="Optional directory of smaller MP4 and PDF files with identical names.",
)
options = parser.parse_args()


def encode(f):
    f = Path(f)
    return base64.b64encode(f.read_bytes()).decode("ascii")


def dataurl(path):
    return (
        "data:"
        + (mimetypes.guess_type(path)[0] or "application/octet-stream")
        + ";base64,"
        + encode(root / path)
    )


html = (root / "index.html").read_text()
css = (root / "style.css").read_text() + "\n" + (root / "motion.css").read_text()
html = re.sub(r'<link rel="stylesheet" href="motion[.]css(?:[?][^"]*)?">', "", html)

css = re.sub(r"url\((assets/[^)]+)\)", lambda m: "url(" + dataurl(m[1]) + ")", css)
html = re.sub(r"<script defer [^>]*></script>\s*", "", html)
html = html.replace(
    '<link rel="stylesheet" href="style.css">', "<style>\n" + css + "</style>"
)
html = html.replace(
    'href="assets/mark.svg"', 'href="' + dataurl("assets/mark.svg") + '"'
)
html = re.sub(
    r'\b(href|src|poster|srcset)="(assets/[^"]+)"', r'data-local-\1="\2"', html
)
db = {}
for f in sorted((root / "assets").rglob("*")):
    if not f.is_file() or f.suffix in {".js", ".webm", ".woff2", ".svg", ".txt"}:
        continue
    label = f.relative_to(root).as_posix()
    mime = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
    if f.name == "credits.md":
        licenses = "\n".join(
            n.read_text() for n in sorted((root / "assets/fonts").glob("*.txt"))
        )
        db[label] = [
            "text/plain;charset=utf-8",
            base64.b64encode((f.read_text() + "\n\n" + licenses).encode()).decode(),
        ]
    else:
        if (
            options.media
            and f.suffix in (".pdf", ".mp4")
            and (options.media / f.name).is_file()
        ):
            f = options.media / f.name
        db[label] = [mime, encode(f)]
js = """
const cache=new Map();
function asset(key) {
  if (!cache.has(key)) {
    const [type,content]=localAssets[key];
    const chunks=[];
    for(let i=0;i<content.length;i+=262144) {
      const raw=atob(content.slice(i,i+262144));
      const data=new Uint8Array(raw.length);
      for(let j=0;j<raw.length;j++) data[j]=raw.charCodeAt(j);
      chunks.push(data);
    }
    cache.set(key,URL.createObjectURL(new Blob(chunks,{type})));
  }
  return cache.get(key);
}
for(const attr of ['srcset','src','poster','href']) {
  document.querySelectorAll('[data-local-'+attr+']').forEach(node=>{
    const name=node.getAttribute('data-local-'+attr);
    // A checkout without the paper must still resolve the tour and its previews.
    if (attr==='href' && !localAssets[name]) {
      node.hidden=true;
      return;
    }
    if (attr==='srcset') node.srcset=name.replace(/assets\\/[\\w./-]+/g,asset);
    else {
      if (node.hasAttribute('download')) node.download=name.split('/').pop();
      node.setAttribute(attr,asset(name));
    }
  });
}
window.siteAsset=asset;
"""
sources = [
    "assets/data/report.js",
    "assets/data/runs.js",
    "assets/data/abotn.js",
    "assets/data/flight.js",
    "assets/hero/quadruped.js",
    "inspector.js",
    "media.js",
    "play.js",
    "app.js",
]
scripts = ["const localAssets=" + json.dumps(db, separators=(",", ":")) + ";" + js] + [
    (root / f).read_text() for f in sources
]
assert not any("</script" in s for s in scripts)
html = html.replace(
    "</body>", "\n".join("<script>" + s + "</script>" for s in scripts) + "\n</body>"
)
dest = options.output
dest.write_text(html)
print(dest, dest.stat().st_size)
