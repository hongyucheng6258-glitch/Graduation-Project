import bpy,os,sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from campus import build
out=Path(os.environ["XMUT_ART"])
bpy.ops.wm.open_mainfile(filepath=str(out/"work/site.blend"))
bpy.context.preferences.filepaths.save_version=0
build(out,json.loads((out/"work/site.json").read_text(encoding="utf8")),bpy.context.scene)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"work/campus.blend"),compress=True)
