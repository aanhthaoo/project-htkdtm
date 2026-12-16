"""Tạo hai phiếu đánh giá độc lập từ mẫu TV5."""
import csv
import json
from pathlib import Path


def main():
    folder = Path(__file__).resolve().parents[2] / "data" / "samples"
    template = Path(__file__).with_name("review_template.html").read_text(encoding="utf8")
    with (folder / "sentiment_validation_sample.csv").open(encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.DictReader(fh))
    if len(rows) != 390 or len({row["article_id"] for row in rows}) != 390:
        raise ValueError("Cần đúng 390 bài khác nhau")
    for row in rows:
        row.update(label_human="", label_llm="", note="")
    for size in (100, 390):
        data = json.dumps(rows[:size], ensure_ascii=False).replace("<", r"\u003c")
        (folder / f"review_{size}.html").write_text(template.replace("__ROWS__", data), encoding="utf8")


if __name__ == "__main__":
    main()
