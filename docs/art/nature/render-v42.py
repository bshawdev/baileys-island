"""Render V42 against its parent art snapshot. Run in a full git checkout.

python -m pip install playwright "Pillow>=10.1"
python -m playwright install chromium
npm install --prefix /tmp/bi42 three@0.170.0
python docs/art/nature/render-v42.py /tmp/bi42/node_modules/three /tmp/bi42/results
"""
import base64
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
THREE, OUTPUT = (Path(arg).resolve() for arg in sys.argv[1:])
OUTPUT.mkdir(parents=True, exist_ok=True)
VERSIONS = ["9b97d9ae088bea8e47aa7a50e0aec3882b757ae1^", "4ddbd98184d7819f49048bdc1f326858e4d4ce05"]
VIEWS = [
    ("Volcano coast", "mountain", [-505,52,740,-620,31,620]),
    ("Upper slope", "rocks", [-572,45,650,-620,63,620]),
    ("Farm rows", "dirt_path", [113,18,45,145,6,76]),
    ("Pasture", "flowers", [151,19,139,166,8,103]),
    ("Zoo bridge", "bushes", [210,15,-210,262,7,-262]),
    ("Entrance", "dirt_path", [274,19,-277,335,6,-335]),
    ("Habitat", "rocks", [304,15,-306,275,6,-335]),
    ("Salmon pond", "water_pond", [-554,14,-439,-562,1,-446]),
    ("Bear Island", "trees", [-493,19,-400,-548,6,-432]),
    ("Tiger Island", "trees", [-65,10,707,-116,4,688]),
    ("Lighthouse", "water_shoreline", [404,11,338,345,4,300]),
    ("Shop Island", "sand_beach", [321,16,-760,277,4,-775]),
    ("HQ pier", "water_shoreline", [-545,15,174,-605,4,146]),
    ("Build Island 1", "rocks", [768,10,-167,734,3,-185]),
    ("Build Island 2", "sand_beach", [786,10,314,754,3,296]),
    ("Build Island 3", "trees", [518,10,753,485,3,735]),
    ("Volcanic island", "water_ocean", [-370,10,660,-435,3,620]),
]
TIMES = ["night", "midday"]
CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/"


def snapshot(ref, name):
    return subprocess.check_output(["git", "show", f"{ref}:{name}"], cwd=ROOT)


def render(browser, ref, version):
    page = browser.new_page(viewport={"width": 640, "height": 360}, service_workers="block")
    # Intercept in memory so neither the checkout nor the player's saves change.
    assets = {name: snapshot(ref, name) for name in ("game.js", "index.html", "textures.js", "models.js")}
    assets["game.js"] = assets["game.js"].replace(b"requestAnimationFrame(frame)", b"window.shot=frame")

    def serve(route):
        url = route.request.url.split("?")[0]
        if url.startswith(CDN):
            path = (THREE / url[len(CDN):]).resolve()
            if THREE in path.parents:
                return route.fulfill(path=path, headers={"Access-Control-Allow-Origin": "*"})
        name = url.rsplit("/", 1)[-1]
        if url.startswith("http://127.0.0.1:8100/") and name in assets:
            mime = "text/html" if name.endswith("html") else "application/javascript"
            return route.fulfill(body=assets[name], content_type=mime + "; charset=utf-8")
        return route.abort()

    page.route("**/*", serve)
    page.add_init_script("""window.BI_DEBUG=true;let seed42=7;
        Math.random=()=>((seed42=Math.imul(1664525,seed42)+1013904223>>>0)/4294967296)""")
    page.goto("http://127.0.0.1:8100/index.html")
    page.wait_for_function("window.shot&&window.__ev&&!!window.__r3", timeout=120000)
    page.evaluate("""__ev("startGame();S.tmode='fixed';S.gfxSet=true;VSLOT[0].k=1;rePatch(VSLOT[0]);makeVIsland(VSLOT[0])")""")
    for i, (_, _, cam) in enumerate(VIEWS):
        for time, tod in zip(TIMES, [.015, .5]):
            page.evaluate("""([a,t])=>__ev(`{let a=[${a}];camOv=a;P.x=a[0]-9;P.z=a[2]+6;
                P.y=H(P.x,P.z)+1;ENV.tod=${t};S.gfx='fast';applyGfx()}`)""", [cam, tod])
            data = page.evaluate("""()=>{shot(performance.now()+100);
                return __r3.renderer.domElement.toDataURL('image/jpeg',.95)}""")
            (OUTPUT / f"{time}-{i}-{version}.jpg").write_bytes(base64.b64decode(data.split(",")[1]))
    page.close()


def board(time):
    for start in range(0, len(VIEWS), 5):
        group = VIEWS[start:start+5]
        sheet = Image.new("RGB", (1420, 48+328*len(group)), "#090f25")
        draw = ImageDraw.Draw(sheet)
        for x, title in zip([20, 360, 890], [time.upper()+" / REFERENCE", "BEFORE", "V42"]):
            draw.text((x, 12), title, fill="#69e8ff", font_size=20)
        for j, (name, crop, _) in enumerate(group):
            y = 48+j*328
            draw.text((20, y), name, fill="white", font_size=18)
            paths = [HERE / (crop+".jpg")] + [OUTPUT / f"{time}-{start+j}-{v}.jpg" for v in range(2)]
            for x, w, path in zip([20,360,890], [315,510,510], paths):
                with Image.open(path) as img:
                    img.thumbnail((w,286))
                    sheet.paste(img, (x, y+29+(286-img.height)//2))
        sheet.save(OUTPUT / f"v42-{time}-{start//5+1}.jpg", quality=90)


with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for version, ref in enumerate(VERSIONS):
        render(browser, ref, version)
    browser.close()
for time in TIMES:
    board(time)
