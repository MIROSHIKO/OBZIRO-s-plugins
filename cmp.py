import json
import os
import subprocess
import time

from selenium import webdriver
from selenium.webdriver.chrome.options import Options

GOFILE_ID = "y4WPMZfG"
OUT = "/work/out"
W = "/work"


def sh(cmd):
    print("+", " ".join(cmd[:10]), flush=True)
    return subprocess.run(cmd, text=True, capture_output=True)


def gofile_link():
    o = Options()
    o.add_argument("--headless=new")
    o.add_argument("--no-sandbox")
    o.add_argument("--disable-dev-shm-usage")
    o.add_argument("--window-size=1280,900")
    o.add_argument("--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                   "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
    d = webdriver.Chrome(options=o)
    try:
        d.get(f"https://gofile.io/d/{GOFILE_ID}")
        tok = None
        for _ in range(30):
            time.sleep(2)
            try:
                raw = d.execute_script(
                    "return window.localStorage.getItem('gofile.accounts');")
                if raw:
                    tok = json.loads(raw)["token"]
                    break
            except Exception:
                pass
        if not tok:
            raise RuntimeError("no gofile token")
        r = subprocess.run(["curl", "-s", "-H", f"Authorization: Bearer {tok}",
                            f"https://api.gofile.io/contents/{GOFILE_ID}?wt=4fd6sg89d7s6"],
                           capture_output=True, text=True)
        j = json.loads(r.stdout)
        ch = j["data"]["children"]
        it = list(ch.values())[0]
        return it["link"], it["name"]
    finally:
        d.quit()


def main():
    os.makedirs(OUT, exist_ok=True)
    src_url = open("/work/url.txt").read().strip()
    sh(["aria2c", "-x16", "-s16", "-k1M", "--file-allocation=none",
        "--console-log-level=warn", "--summary-interval=60",
        "--header", "Referer: https://down.vidtube.one/",
        "--header", "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "-d", W, "-o", "src.mp4", src_url])

    link, name = gofile_link()
    print("gofile direct:", name, flush=True)
    sh(["aria2c", "-x16", "-s16", "-k1M", "--file-allocation=none",
        "--console-log-level=warn", "--summary-interval=60", "-d", W,
        "-o", "enc.mp4", link])

    S, E = f"{W}/src.mp4", f"{W}/enc.mp4"
    print("src", os.path.getsize(S), "enc", os.path.getsize(E), flush=True)

    report = []
    for ts in (900, 3600, 6300, 8100):
        hh = f"{ts//3600}:{(ts%3600)//60:02d}:{ts%60:02d}"
        a, b, o = f"{OUT}/src_{ts}.png", f"{OUT}/enc_{ts}.png", f"{OUT}/cmp_{ts}.png"
        for f, dst in ((S, a), (E, b)):
            sh(["ffmpeg", "-v", "error", "-y", "-ss", str(ts), "-i", f,
                "-frames:v", "1", "-vf", "scale=960:-2", dst])
        sh(["ffmpeg", "-v", "error", "-y", "-i", a, "-i", b, "-filter_complex",
            "[0:v]drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
            "text='ORIGINAL 3.05 GB':fontcolor=white:fontsize=26:x=20:y=14:box=1:"
            "boxcolor=black@0.55:boxborderw=8[l];"
            "[1:v]drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:"
            "text='1 GB VERSION 978 MB':fontcolor=white:fontsize=26:x=20:y=14:box=1:"
            "boxcolor=black@0.55:boxborderw=8[r];[l][r]hstack",
            "-frames:v", "1", o])

        m = []
        for flt in ("ssim", "psnr"):
            r = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "info",
                                "-ss", str(ts), "-t", "5", "-i", E,
                                "-ss", str(ts), "-t", "5", "-i", S,
                                "-lavfi", f"[0:v][1:v]{flt}", "-f", "null", os.devnull],
                               text=True, capture_output=True)
            line = [x for x in (r.stderr or "").splitlines() if "All:" in x or "average:" in x]
            m.append(line[-1].split("]")[-1].strip() if line else "n/a")
        report.append(f"{hh}  SSIM {m[0]}   PSNR {m[1]}")
        print(report[-1], flush=True)

    ts = 3600
    sh(["ffmpeg", "-v", "error", "-y", "-ss", str(ts), "-i", S, "-ss", str(ts), "-i", E,
        "-filter_complex", "[0:v][1:v]blend=all_mode=difference,eq=contrast=6:brightness=0.12",
        "-frames:v", "1", f"{OUT}/difference_amplified.png"])

    open(f"{OUT}/report.txt", "w").write("\n".join(report) + "\n")
    print("\n".join(report), flush=True)


main()
