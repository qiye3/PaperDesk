"""农场、生产设施和野餐食物。通过 harbor_export.py 按件导出。"""
from pathlib import Path
import runpy

ASSETS = (
    "cane",
    "cheese",
    "citrus",
    "corn",
    "cotton",
    "cowshed",
    "crate",
    "dairy",
    "grinder",
    "jam",
    "kiln",
    "log",
    "loom",
    "nest",
    "omelet",
    "pavilion",
    "pen",
    "press",
    "quarry",
    "sacks",
    "sawmill",
    "seat",
    "swing",
    "swing_seat",
    "tank",
    "tray",
)

kit = runpy.run_path(str(Path(__file__).with_name("production_models.py")))
kit["models"][ASSET_KIND]()
