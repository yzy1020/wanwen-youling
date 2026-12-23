"""Exercise the Windows launcher from a separate Unicode folder with spaces."""
from pathlib import Path
import argparse
import concurrent.futures
import datetime as dt
import json
import shutil
import subprocess
import time
from urllib.request import urlopen
from urllib.error import URLError
import zipfile

ROOT = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument("--archive")
parser.add_argument("--keep-running", action="store_true")
args = parser.parse_args()
proof = ROOT / "output" / "offline-proof" / dt.datetime.now().strftime("%Y%m%d-%H%M%S-%f") / "离线试玩 有空格"
proof.mkdir(parents=True)
if args.archive:
    with zipfile.ZipFile(args.archive) as archive:
        for item in archive.infolist():
            candidate = (proof / item.filename).resolve()
            if not candidate.is_relative_to(proof.resolve()):
                raise RuntimeError("Archive path escapes the extraction folder")
        archive.extractall(proof)
    project = proof / "WanwenYouling"
else:
    project = proof
    for directory in ["dist", "offline"]:
        shutil.copytree(ROOT / directory, project / directory)
    for name in ["启动离线版.cmd", "停止离线服务.cmd", "离线运行说明.txt"]:
        shutil.copy2(ROOT / name, project / name)
shell = str(Path(__import__("os").environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe")
def launch():
    command = [shell, "-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(project / "offline/start.ps1"), "-NoBrowser"]
    result = subprocess.run(command, cwd=project, capture_output=True, text=True, timeout=25)
    if result.returncode:
        raise RuntimeError(result.stderr)
    return json.loads(result.stdout)
def stop():
    subprocess.run([shell, "-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(project / "offline/stop.ps1"), "-Quiet"], cwd=project, check=True, capture_output=True, timeout=10)
def resource(path):
    with urlopen(state["Url"]+path, timeout=5) as response:
        data = response.read()
        if response.status != 200 or not data:
            raise RuntimeError("Resource did not load: "+path)
        return {"path":path, "bytes":len(data), "type":response.headers["Content-Type"]}
state = None
try:
    state = launch()
    again = launch()
    if again["ProcessId"] != state["ProcessId"] or again["Url"] != state["Url"]:
        raise RuntimeError("Repeated launch created a second server")
    paths = ["", "app.js", "styles.css", "puzzle-geometry.mjs", "data/patterns.json", "assets/original-huangping-embroidery.webp", "assets/fonts/noto-sans-sc-ui.woff", "assets/fonts/noto-serif-sc-ui.woff"]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        resources = list(executor.map(resource, paths))
    stop()
    for attempt in range(30):
        try:
            urlopen(state["Url"]+"__wanwen/status",timeout=.4).close()
        except (URLError, TimeoutError, ConnectionError):
            break
        time.sleep(.1)
    else:
        raise RuntimeError("Stop did not close the service")
    restarted = launch()
    if restarted["ProcessId"] == state["ProcessId"]:
        raise RuntimeError("Restart reused the stopped process")
    state = restarted
    resource("data/levels.json")
    report = {"project":str(project), "url":state["Url"], "processId":state["ProcessId"], "repeatLaunchReused":True, "stopAndRestart":True, "resources":resources, "archive":args.archive, "portFallback":state["Url"]!="http://127.0.0.1:4876/", "keptRunning":args.keep_running}
    (proof.parent / "verification.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False))
finally:
    if state and not args.keep_running:
        stop()
