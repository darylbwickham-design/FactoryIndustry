"""Finish linked galleries and their paired landing assets in the isolated editor."""
from pathlib import Path
import runpy
import unreal as ue

tools = Path(__file__).resolve().parent
project = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir())).resolve()
if project != (tools.parent / ".qa/Author").resolve():
    raise RuntimeError("Private Industry editor project required")
for author in ("author_frame.py", "author_walk.py"):
    runpy.run_path(str(tools / author))
    ue.SystemLibrary.collect_garbage()
ue.log("Industry linked gallery import complete")
