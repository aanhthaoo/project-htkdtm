"""Kiểm thử công cụ kiểm tra nhãn cảm xúc của người (không cần cơ sở dữ liệu)."""

import json
import sys

import pandas as pd
import pytest

from ml import sentiment_check as sc


def frame(labels):
    return pd.DataFrame(
        {"sample_id": [f"S{i:05d}" for i in range(len(labels))], "label_human": labels}
    )


def test_nhan_hop_le_duoc_chuan_hoa_va_chap_nhan_ten_tieng_viet():
    df, errors = sc.validate(frame(["positive", " NEGATIVE ", "Trung lập", "tích cực"]))
    assert errors == []
    assert df["label_human"].tolist() == ["positive", "negative", "neutral", "positive"]


def test_bao_dong_thieu_nhan_va_nhan_sai_theo_so_dong_trong_tep():
    df, errors = sc.validate(frame(["positive", "", "tốt", "neutral"]))
    assert len(errors) == 2
    assert (
        "Dòng 3" in errors[0] and "chưa điền" in errors[0]
    )  # phần tử thứ hai nằm ở dòng 3 của tệp (dòng 1 là tiêu đề)
    assert "Dòng 4" in errors[1] and "không hợp lệ" in errors[1]


def test_so_sanh_hai_luot_gan_tinh_dung_accuracy_kappa_va_ma_tran_nham():
    human = pd.Series(["positive", "positive", "negative", "neutral", "neutral", "negative"])
    other = pd.Series(["positive", "neutral", "negative", "neutral", "neutral", "negative"])
    m = sc.compare(human, other)
    assert m["n"] == 6 and m["accuracy"] == pytest.approx(5 / 6)
    assert m["confusion_matrix_rows_human_cols_other"] == [[2, 0, 0], [0, 2, 0], [0, 1, 1]]
    assert 0.7 < m["cohen_kappa"] < 0.8
    same = sc.compare(human, human)
    assert same["accuracy"] == 1.0 and same["cohen_kappa"] == pytest.approx(1.0)


def test_do_do_nhat_quan_khi_luot_hai_chi_gan_100_bai(tmp_path, monkeypatch):
    df = frame(["positive", "negative", "neutral"] * 130)
    df["label_llm"] = ""
    df.loc[:99, "label_llm"] = df.loc[:99, "label_human"]
    source = tmp_path / "labels.csv"
    report = tmp_path / "metrics.json"
    df.to_csv(source, index=False)
    monkeypatch.setattr(
        sys, "argv", ["sentiment_check", str(source), "--no-db", "--json", str(report)]
    )

    assert sc.main() == 0
    result = json.loads(report.read_text(encoding="utf-8"))
    assert result["n"] == 390
    assert result["human_vs_second_labeler"]["n"] == 100
    assert result["human_vs_second_labeler"]["cohen_kappa"] == pytest.approx(1.0)


def test_bao_nhan_sai_cua_luot_hai_va_cho_phep_o_trong():
    df = frame(["positive", "negative", "neutral"])
    df["label_llm"] = ["tích cực", "", "tốt"]

    validated, errors = sc.validate(df)

    assert validated["label_llm"].tolist() == ["positive", "", "tốt"]
    assert len(errors) == 1
    assert "Dòng 4" in errors[0] and "lượt hai" in errors[0]
