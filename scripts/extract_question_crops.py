#!/usr/bin/env python3
from __future__ import annotations

import json
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "docs" / "images"
DOC_OUT = ROOT / "docs" / "web-test-materials" / "cropped"
PUBLIC_OUT = ROOT / "public" / "assets" / "question-crops"


@dataclass(frozen=True)
class CropBox:
    left: int
    top: int
    right: int
    bottom: int

    def clamp(self, width: int, height: int) -> "CropBox":
        return CropBox(
            max(0, min(self.left, width)),
            max(0, min(self.top, height)),
            max(0, min(self.right, width)),
            max(0, min(self.bottom, height)),
        )

    def as_tuple(self) -> tuple[int, int, int, int]:
        return (self.left, self.top, self.right, self.bottom)

    def to_json(self) -> dict[str, int]:
        return {
            "left": self.left,
            "top": self.top,
            "right": self.right,
            "bottom": self.bottom,
            "width": self.right - self.left,
            "height": self.bottom - self.top,
        }


POSITIONS = (
    ("left-top", 0),
    ("left-bottom", 1),
    ("right-top", 2),
    ("right-bottom", 3),
)

OPTION_NAMES_4 = ("a", "b", "c", "d")
OPTION_NAMES_8 = ("a", "b", "c", "d", "e", "f", "g", "h")
OPTION_NAMES_12 = ("a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l")
OPTION_NAMES_16 = (
    "a",
    "b",
    "c",
    "d",
    "e",
    "f",
    "g",
    "h",
    "i",
    "j",
    "k",
    "l",
    "m",
    "n",
    "o",
    "p",
)

ROTATION_OVERRIDES = {
    "微信图片_20260605195838_165_122.jpg": Image.Transpose.ROTATE_270,
}

SPECIAL_OPTION_NAMES: dict[int, tuple[str, ...]] = {
    71: OPTION_NAMES_16,
    72: OPTION_NAMES_12,
    74: OPTION_NAMES_12,
    80: OPTION_NAMES_4,
    81: OPTION_NAMES_4,
    83: OPTION_NAMES_4,
    88: OPTION_NAMES_4,
}


def normalize_page(image: Image.Image, source_name: str) -> tuple[Image.Image, str]:
    """Return the opened-book photo in upright reading orientation."""
    if source_name in ROTATION_OVERRIDES:
        transform = ROTATION_OVERRIDES[source_name]
        label = "rotate-cw-90" if transform == Image.Transpose.ROTATE_270 else "rotate-ccw-90"
        return image.transpose(transform), label
    if image.height > image.width:
        return image.transpose(Image.Transpose.ROTATE_90), "rotate-ccw-90"
    return image, "none"


def question_box(width: int, height: int, position: str, wide_overlap: bool) -> CropBox:
    mid_x = width // 2
    split_y = 610 if height >= 1200 else height // 2
    if position.startswith("left"):
        left, right = 0, mid_x + (130 if wide_overlap else 0)
    else:
        left, right = mid_x - (80 if wide_overlap else 0), width
    if position.endswith("top"):
        top, bottom = 0, split_y
    else:
        top, bottom = split_y, height
    return CropBox(left, top, right, bottom).clamp(width, height)


def relative_box(full: Image.Image, kind: str, position: str) -> CropBox:
    width, height = full.size
    if kind == "stem":
        return CropBox(120, 20, width - 90, 310).clamp(width, height)
    if kind == "options":
        if position.endswith("top"):
            return CropBox(70, 320, width - 20, min(height, 600)).clamp(width, height)
        return CropBox(55, 315, width - 20, height - 20).clamp(width, height)
    raise ValueError(kind)


def option_names_for_question(question: int) -> tuple[str, ...]:
    return SPECIAL_OPTION_NAMES.get(question, OPTION_NAMES_8)


def option_boxes(
    full: Image.Image, question: int, position: str, wide_overlap: bool
) -> Iterable[tuple[str, CropBox]]:
    width, height = full.size
    if wide_overlap and position.startswith("left"):
        centers_x = (215, 410, 610, 820)
    elif wide_overlap:
        centers_x = (220, 405, 600, 790)
    elif position.startswith("left"):
        centers_x = (205, 385, 565, 735)
    else:
        centers_x = (150, 330, 510, 690)

    names = option_names_for_question(question)

    if question == 71:
        centers_x_71 = (215, 390, 555, 710, 845)
        centers_y_71 = (395, 455, 515, 575)
        layout = [
            ("a", 0, 0),
            ("b", 0, 1),
            ("c", 0, 2),
            ("d", 0, 3),
            ("e", 0, 4),
            ("f", 1, 0),
            ("g", 1, 1),
            ("h", 1, 2),
            ("i", 1, 3),
            ("j", 1, 4),
            ("k", 2, 0),
            ("l", 2, 1),
            ("m", 2, 2),
            ("n", 2, 3),
            ("o", 2, 4),
            ("p", 3, 0),
        ]
        for name, row, col in layout:
            cx = centers_x_71[col]
            cy = centers_y_71[row]
            yield name, CropBox(cx - 72, cy - 42, cx + 72, cy + 42).clamp(width, height)
        return

    if question in {72, 74}:
        centers_y_12 = (380, 475, 570)
        for index, name in enumerate(names):
            row = index // 4
            col = index % 4
            cx = centers_x[col]
            cy = centers_y_12[row]
            yield name, CropBox(cx - 92, cy - 58, cx + 92, cy + 58).clamp(width, height)
        return

    if question in {80, 81, 83, 88}:
        cy = 510
        for index, name in enumerate(names):
            cx = centers_x[index]
            yield name, CropBox(cx - 92, cy - 68, cx + 92, cy + 68).clamp(width, height)
        return

    if position.endswith("top"):
        centers_y = (410, 525)
    else:
        centers_y = (405, 540)

    half_w = 92
    half_h = 68
    for index, name in enumerate(names):
        row = index // 4
        col = index % 4
        cx = centers_x[col]
        cy = centers_y[row]
        yield name, CropBox(cx - half_w, cy - half_h, cx + half_w, cy + half_h).clamp(
            width, height
        )


def save_image(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=94, optimize=True)


def crop_and_save(image: Image.Image, box: CropBox, path: Path) -> None:
    save_image(image.crop(box.as_tuple()), path)


def reset_output() -> None:
    for path in (DOC_OUT, PUBLIC_OUT):
        if path.exists():
            shutil.rmtree(path)
        path.mkdir(parents=True, exist_ok=True)


def write_index(records: list[dict]) -> None:
    sections: list[str] = []
    for record in records:
        q = record["question"]
        qdir = f"q{q:03d}"
        option_figures = "\n".join(
            f"""        <figure>
          <img loading="lazy" src="{qdir}/option-{name}.jpg" alt="第{q}题选项{name.upper()}裁剪图">
          <figcaption>option-{name}.jpg</figcaption>
        </figure>"""
            for name in record["option_names"]
        )
        sections.append(
            f"""    <section>
      <h2>第【{q}】题｜原图裁剪</h2>
      <p>来源：{record["source"]}；版面位置：{record["position"]}；原图处理：{record["orientation"]}</p>
      <div class="main-grid">
        <figure>
          <img loading="lazy" src="{qdir}/question-full.jpg" alt="第{q}题完整题块裁剪图">
          <figcaption>question-full.jpg</figcaption>
        </figure>
        <figure>
          <img loading="lazy" src="{qdir}/stem-region.jpg" alt="第{q}题题干区域裁剪图">
          <figcaption>stem-region.jpg</figcaption>
        </figure>
        <figure>
          <img loading="lazy" src="{qdir}/options-region.jpg" alt="第{q}题选项区域裁剪图">
          <figcaption>options-region.jpg</figcaption>
        </figure>
      </div>
      <div class="options-grid">
{option_figures}
      </div>
    </section>"""
        )

    html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>网页测试题素材｜原图裁剪版</title>
  <style>
    :root {{
      color: #2b1b15;
      background: #f7f4ef;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }}
    body {{ margin: 0; }}
    main {{ max-width: 1180px; margin: 0 auto; padding: 32px 20px 56px; }}
    h1 {{ font-size: 28px; margin: 0 0 10px; }}
    h2 {{ font-size: 20px; margin: 0 0 8px; }}
    p {{ margin: 0 0 18px; color: #5d514a; }}
    section {{ padding: 24px 0; border-top: 1px solid #d8d0c7; }}
    figure {{ margin: 0; background: white; border: 1px solid #d8d0c7; border-radius: 8px; padding: 10px; }}
    img {{ display: block; width: 100%; height: 100%; object-fit: contain; background: white; }}
    figcaption {{ margin-top: 8px; font-size: 12px; color: #6b5c54; overflow-wrap: anywhere; }}
    .main-grid {{ display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; align-items: stretch; }}
    .main-grid figure {{ min-height: 260px; }}
    .options-grid {{ display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }}
    .options-grid figure {{ min-height: 140px; }}
    @media (max-width: 760px) {{
      .main-grid, .options-grid {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }}
    }}
  </style>
</head>
<body>
  <main>
    <h1>网页测试题素材｜原图裁剪版</h1>
    <p>本页按 `docs/images/` 照片中的真实题号重新裁剪。当前图片完整覆盖第 3 题至第 90 题；第 1、2 题未在本批照片中完整出现。</p>
{chr(10).join(sections)}
  </main>
</body>
</html>
"""
    (DOC_OUT / "index.html").write_text(html, encoding="utf-8")


def write_markdown(records: list[dict]) -> None:
    lines = [
        "# 网页测试题素材｜原图裁剪版",
        "",
        "本批次按 `docs/images/` 中照片的真实题号重新分析并裁剪，完整覆盖第 3 题至第 90 题。第 1、2 题未在当前照片中完整出现。",
        "",
        "每题输出：`question-full.jpg`、`stem-region.jpg`、`options-region.jpg`，以及按原图选项数量生成的 `option-*.jpg`。",
        "",
    ]
    for record in records:
        q = record["question"]
        qdir = f"q{q:03d}"
        lines.extend(
            [
                f"## 第【{q}】题｜原图裁剪",
                "",
                f"- 来源图片：`{record['source']}`",
                f"- 版面位置：{record['position']}",
                f"- 完整题块：`{qdir}/question-full.jpg`",
                f"- 题干区域：`{qdir}/stem-region.jpg`",
                f"- 选项区域：`{qdir}/options-region.jpg`",
                "- 选项裁剪："
                + "、".join(
                    f"`{qdir}/option-{name}.jpg`" for name in record["option_names"]
                ),
                "",
            ]
        )
    (DOC_OUT / "materials.md").write_text("\n".join(lines), encoding="utf-8")


def mirror_public() -> None:
    if PUBLIC_OUT.exists():
        shutil.rmtree(PUBLIC_OUT)
    shutil.copytree(DOC_OUT, PUBLIC_OUT)


def main() -> None:
    reset_output()
    images = sorted(SOURCE_DIR.glob("*.jpg"))
    records: list[dict] = []
    source_dir = DOC_OUT / "_normalized-pages"
    source_dir.mkdir(parents=True, exist_ok=True)

    for image_index, source in enumerate(images):
        original = Image.open(source)
        page, orientation = normalize_page(original, source.name)
        source_name = f"page-{image_index + 1:02d}.jpg"
        save_image(page, source_dir / source_name)

        start_question = 3 + image_index * 4
        for position, offset in POSITIONS:
            question = start_question + offset
            wide_overlap = orientation == "none" or question >= 35
            box = question_box(page.width, page.height, position, wide_overlap)
            full = page.crop(box.as_tuple())
            qdir = DOC_OUT / f"q{question:03d}"
            qdir.mkdir(parents=True, exist_ok=True)
            save_image(full, qdir / "question-full.jpg")

            stem_box = relative_box(full, "stem", position)
            options_box = relative_box(full, "options", position)
            crop_and_save(full, stem_box, qdir / "stem-region.jpg")
            crop_and_save(full, options_box, qdir / "options-region.jpg")

            option_names = option_names_for_question(question)
            option_json: dict[str, dict[str, int]] = {}
            for name, option_box in option_boxes(full, question, position, wide_overlap):
                crop_and_save(full, option_box, qdir / f"option-{name}.jpg")
                option_json[name] = option_box.to_json()

            record = {
                "question": question,
                "source": source.name,
                "source_index": image_index + 1,
                "normalized_source": f"_normalized-pages/{source_name}",
                "orientation": orientation,
                "position": position,
                "wide_page_overlap": wide_overlap,
                "option_names": list(option_names),
                "question_box": box.to_json(),
                "stem_box": stem_box.to_json(),
                "options_box": options_box.to_json(),
                "option_boxes": option_json,
            }
            records.append(record)

    (DOC_OUT / "crop-map.json").write_text(
        json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    write_index(records)
    write_markdown(records)
    mirror_public()
    print(
        json.dumps(
            {
                "source_images": len(images),
                "questions": len(records),
                "first_question": records[0]["question"] if records else None,
                "last_question": records[-1]["question"] if records else None,
                "doc_output": str(DOC_OUT.relative_to(ROOT)),
                "public_output": str(PUBLIC_OUT.relative_to(ROOT)),
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
