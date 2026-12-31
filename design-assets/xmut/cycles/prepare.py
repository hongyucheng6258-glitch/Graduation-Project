"""Build the editable campus directly from the survey and the source geometry."""
from pathlib import Path
import os, runpy, json, bpy, subprocess

src = Path(__file__).resolve().parents[1]
out = Path(os.environ["XMUT_ART"]) / "work"
out.mkdir(exist_ok=True, parents=True)
kit = runpy.run_path(str(src / "build.py"), init_globals={"XMUT_STUDIO": True})
scene, plan, layout = (kit[k] for k in ("scene", "plan", "payload"))
# Discard only the placeholder canopies. Preserve trunks, palms and actual coordinates.
proxies = [o for o in scene.objects if o.name.startswith(("SM_Broadleaf_", "SM_Shrub_", "SM_Cherry_", "SM_Camellia_", "SM_Rose_"))]
bpy.data.batch_remove(ids=proxies)
print("Rebuilding planted instances", len(proxies))
bpy.context.preferences.filepaths.save_version=0
plan["signs"]=layout["signs"]
plan["survey"]=kit["survey"]
extra = """import { waterline } from './planting.mjs'; import { bridges } from './grounds.mjs';
console.log(JSON.stringify({ reeds:waterline(),bridges:bridges.map(b=>[b.at(0),b.at(b.length)]) }))"""
plan.update(json.loads(subprocess.check_output([os.environ.get("NODE","node"), "--input-type=module","-e",extra],cwd=kit["feature_dir"])))
(out/"site.json").write_text(json.dumps(plan,ensure_ascii=False),encoding="utf8")
print("Campus source:",len(scene.objects),"objects",len(plan["trees"]),"trees",len(plan["reeds"]),"water plants")
bpy.ops.wm.save_as_mainfile(filepath=str(out/"site.blend"),compress=True)
