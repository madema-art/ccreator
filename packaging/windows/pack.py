"""Package a production build and notices as the launcher's embedded web root."""
from pathlib import Path
import os
rev = os.environ["GITHUB_SHA"]
build = int(os.environ["GITHUB_RUN_ID"])
from zipfile import ZipFile, ZIP_DEFLATED
from subprocess import check_output

here = Path(__file__).resolve().parent
root = here.parents[1]
dist = here / "build"
if not (dist / "assets/catalog.json").is_file():
    raise SystemExit("Run npm run build first.")
go = Path(check_output(["go", "env", "GOROOT"], text=True).strip())
notices = {"Go": go / "LICENSE", "Ara3D": here / "ara3d-LICENSE.txt"}
for package in ["three", "lucide", "@fontsource-variable/manrope", "@fontsource-variable/newsreader"]:
    notices[package] = root / "node_modules" / package / "LICENSE"
notices["MakeHuman data"] = dist / "assets/LICENSE.txt"
with ZipFile(here / "studio.zip", "w", compression=ZIP_DEFLATED, compresslevel=6) as out:
    out.comment = f"FORMA/1:{build}:{rev}".encode()
    # Whitelist app paths so local files and downloads cannot enter the bundle.
    for directory in ["assets", "thumbs"]:
        for path in sorted((dist / directory).rglob("*")):
            if path.is_file() and not path.is_relative_to(dist / "assets/face"):
                out.write(path, path.relative_to(dist))
    html = (dist / "index.html").read_text(encoding="utf-8")
    html = html.replace("data:,", "/forma.ico").replace("</body>", f'<script src="/desktop.js" data-build="{build}"></script></body>')
    out.writestr("index.html", html)
    out.write(here / "forma.ico", "forma.ico")
    out.write(here / "desktop.js", "desktop.js")
    out.writestr("credits.txt", "\n\n".join(
        name + "\n\n" + path.read_text(encoding="utf-8") for name,path in notices.items()))
