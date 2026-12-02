"""최종 보고서 그림 4장을 만든다. 실행: .venv/bin/python docs/report/make_figures.py

숫자는 손으로 옮기지 않고 deck/numbers.json 에서 읽는다 (발표자료와 같은 원자료).
사진은 RSW Insights (CC BY 4.0) — 출처는 보고서 그림 설명과 data/photos/tier_e/ATTRIBUTION.md.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs/report/figures"
FONT = "/System/Library/Fonts/AppleSDGothicNeo.ttc"   # macOS 기본 한글 글꼴 (0 Regular, 6 Bold)
NAVY, BLUE, BODY, MUTED, RULE, BAND, SPARK, LIGHT = (
    "#1F4E79", "#2E75B6", "#2D2D2D", "#6F6F6F", "#C9CED6", "#F0F4F8", "#D9480F", "#9FB3C8")
S = 2   # 인쇄용 2배 해상도


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size * S, index=6 if bold else 0)


def box(d: ImageDraw.ImageDraw, xy, text, fill=BAND, outline=NAVY, color=BODY, size=15, bold=False, width=2):
    x0, y0, x1, y1 = (v * S for v in xy)
    d.rounded_rectangle((x0, y0, x1, y1), radius=6 * S, fill=fill, outline=outline, width=width * S)
    lines = text.split("\n")
    f = font(size, bold)
    lh = (size + 6) * S
    ty = (y0 + y1) / 2 - lh * len(lines) / 2 + 2 * S
    for i, ln in enumerate(lines):
        w = d.textlength(ln, font=f)
        d.text(((x0 + x1) / 2 - w / 2, ty + i * lh), ln, font=f, fill=color)


def arrow(d, x0, y0, x1, y1, color=MUTED, label=None):
    x0, y0, x1, y1 = (v * S for v in (x0, y0, x1, y1))
    d.line((x0, y0, x1, y1), fill=color, width=2 * S)
    import math
    a = math.atan2(y1 - y0, x1 - x0)
    L = 9 * S
    pts = [(x1, y1), (x1 - L * math.cos(a - 0.4), y1 - L * math.sin(a - 0.4)),
           (x1 - L * math.cos(a + 0.4), y1 - L * math.sin(a + 0.4))]
    d.polygon(pts, fill=color)
    if label:
        f = font(12)
        d.text(((x0 + x1) / 2 + 8 * S, (y0 + y1) / 2 - 22 * S), label, font=f, fill=color)


def fig_architecture():
    W, H = 900, 470
    im = Image.new("RGB", (W * S, H * S), "white")
    d = ImageDraw.Draw(im)
    # 왼쪽: 입력
    box(d, (20, 40, 210, 110), "공정 기록\n(전류·가압력·설정값)")
    box(d, (20, 140, 210, 210), "매뉴얼 5종 415쪽\n도면 36장")
    box(d, (20, 300, 210, 370), "현장 작업자\n휴대폰 (QR 업로드)", fill="white", outline=SPARK)
    # 가운데: 진단 에이전트
    box(d, (290, 20, 610, 250), "", fill="white", outline=NAVY, width=2)
    d.text((305 * S, 28 * S), "진단 에이전트 (LLM · Sonnet 5.5)", font=font(15, True), fill=NAVY)
    box(d, (305, 62, 595, 100), "① 가설 세우기 · 도구 호출", size=14)
    box(d, (305, 110, 595, 160), "② 촬영 요청 + 보기 전 선언\n(무엇이 보이면 어느 가설인가)", size=14, outline=SPARK)
    box(d, (305, 170, 595, 210), "④ 선언 대조 · 한 번 되묻기 · 결론", size=14)
    d.text((305 * S, 222 * S), "같은 대화에 이어 쓰기 (claude -p --resume)", font=font(12), fill=MUTED)
    # 판독
    box(d, (290, 300, 610, 380), "③ 사진 판독 (VLM · Haiku 5.5)\n합격품 사진과 나란히 비교, 선언 항목 체크", size=14)
    # 오른쪽: 출력
    box(d, (690, 40, 880, 110), "관제 화면\n(가설·점수·요청·기록)")
    box(d, (690, 140, 880, 210), "결론 + 근거 인용\n(인용 검증 통과분만)")
    box(d, (690, 300, 880, 370), "평가 채점\n(LLM-as-Judge · Opus 5.5)", fill="white", outline=MUTED, color=MUTED)
    arrow(d, 210, 75, 305, 80)
    arrow(d, 210, 175, 305, 85)
    arrow(d, 305, 135, 150, 300, color=SPARK)
    d.text((112 * S, 244 * S), "촬영 요청", font=font(12), fill=SPARK)
    arrow(d, 210, 335, 290, 335, color=SPARK)
    d.text((228 * S, 308 * S), "사진", font=font(12), fill=SPARK)
    arrow(d, 450, 300, 450, 252)
    d.text((460 * S, 266 * S), "판독 결과", font=font(12), fill=MUTED)
    arrow(d, 610, 75, 690, 75)
    arrow(d, 610, 190, 690, 175)
    arrow(d, 785, 210, 785, 300, color=MUTED)
    d.text((20 * S, 420 * S), "주황색: 사람이 끼는 경로 (촬영 요청과 업로드). 진단은 사진이 올 때까지 멈췄다가 같은 대화로 이어진다.",
           font=font(13), fill=MUTED)
    im.save(OUT / "fig1_architecture.png")


def fig_screens():
    a = Image.open(ROOT / "deck/assets/ui_overview.png").convert("RGB")
    b = Image.open(ROOT / "deck/assets/ui_mobile.png").convert("RGB")
    H = 620
    a = a.resize((int(a.width * H / a.height), H))
    b = b.resize((int(b.width * H / b.height), H))
    gap = 24
    im = Image.new("RGB", (a.width + b.width + gap, H), "white")
    im.paste(a, (0, 0)); im.paste(b, (a.width + gap, 0))
    im.save(OUT / "fig2_screens.png")


def fig_photos():
    items = [("data/photos/tier_e/ref/RGB_286F.jpg", "합격품 (같은 설정)"),
             ("data/photos/tier_e/RGB_323F.jpg", "E-323 앞면"),
             ("data/photos/tier_e/RGB_323B.jpg", "E-323 뒷면")]
    P, pad, top = 300, 16, 40
    im = Image.new("RGB", ((P + pad) * 3 * S, (P + top) * S), "white")
    d = ImageDraw.Draw(im)
    for i, (p, lab) in enumerate(items):
        ph = Image.open(ROOT / p).convert("RGB").resize((P * S, P * S))
        x = i * (P + pad) * S
        im.paste(ph, (x, top * S))
        d.text((x, 8 * S), lab, font=font(17, True), fill=SPARK if "앞면" in lab else BODY)
    im.save(OUT / "fig3_e323.png")


def fig_accuracy():
    n = json.loads((ROOT / "deck/numbers.json").read_text())
    acc = n["tier_e_paired"]["accuracy"]
    fin, rb = n["tier_e_final"], n["rule_baseline"]["tier_e"]
    none = n["model_comparison"]["tiers"]["E-none"]["sonnet"]
    rows = [  # (이름, 정확도, 날림 찾은 수, 우리 결과인가)
        ("숫자 규칙", acc["rule"], round(rb["rule_peak_current_p90"]["explode_recall"] * 29 / 100), False),
        ("학습 AI (라벨 394개)", acc["rf"], round(rb["supervised_rf_reference"]["explode_recall"] * 29 / 100), False),
        ("에이전트, 사진 없이", acc["none"], round(none["explode_recall"] * 29 / 100), False),
        ("에이전트, 사진 요청", acc["photo"], fin["photo"]["explode_hit"], True),
        ("사진 바꿔치기", fin["swap"]["accuracy"], fin["swap"]["explode_hit"], False),
    ]
    W, H = 860, 420
    im = Image.new("RGB", (W * S, H * S), "white")
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = 70, 30, W - 30, 330   # 그림 영역
    for v in (0, 25, 50, 75, 100):
        y = y1 - (y1 - y0) * v / 100
        d.line((x0 * S, y * S, x1 * S, y * S), fill=RULE if v != 50 else MUTED, width=(1 if v != 50 else 2) * S)
        d.text(((x0 - 44) * S, (y - 9) * S), f"{v}%", font=font(13), fill=MUTED)
    d.text(((x1 - 120) * S, (y1 - (y1 - y0) * 0.5 - 24) * S), "찍어도 50%", font=font(12), fill=MUTED)
    bw = (x1 - x0) / len(rows)
    for i, (name, a, ex, ours) in enumerate(rows):
        cx = x0 + bw * (i + 0.5)
        top = y1 - (y1 - y0) * a / 100
        col = SPARK if ours else LIGHT
        d.rectangle(((cx - 38) * S, top * S, (cx + 38) * S, y1 * S), fill=col)
        lab = f"{a:.0f}%"
        f = font(16, True)
        tw = d.textlength(lab, font=f) / S
        d.rectangle(((cx - tw / 2 - 4) * S, (top - 26) * S, (cx + tw / 2 + 4) * S, (top - 4) * S), fill="white")
        d.text(((cx - tw / 2) * S, (top - 24) * S), lab, font=f, fill=SPARK if ours else BODY)
        for k, ln in enumerate([name, f"날림 {ex}/29"]):
            f2 = font(13, k == 0)
            d.text(((cx - d.textlength(ln, font=f2) / S / 2) * S, (y1 + 10 + k * 20) * S), ln, font=f2,
                   fill=BODY if k == 0 else MUTED)
    im.save(OUT / "fig4_accuracy.png")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    fig_architecture(); fig_screens(); fig_photos(); fig_accuracy()
    print("그림 4장 →", OUT)
