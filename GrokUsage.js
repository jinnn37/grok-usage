// Grok 사용량 위젯 (Scriptable, small)
// Grok usage feed (public GitHub repo jinnn37/grok-usage)
const GROK_USAGE_URL = "https://raw.githubusercontent.com/jinnn37/grok-usage/main/grok-usage.json";

const BG = new Color("#0b0b0c");
const TRACK = new Color("#2a2a2e");
const TEXT = new Color("#f2f2f2");
const SUB = new Color("#9a9aa0");
const SIZE = 300; // 링 이미지 해상도(px)

function accentFor(pct) {
  if (pct > 90) return new Color("#ff453a");
  if (pct > 70) return new Color("#ff9f0a");
  return new Color("#f2f2f2");
}

async function fetchUsage() {
  if (GROK_USAGE_URL.indexOf("REPLACE_WITH") === 0) throw new Error("URL not set");
  const sep = GROK_USAGE_URL.indexOf("?") >= 0 ? "&" : "?";
  const req = new Request(GROK_USAGE_URL + sep + "t=" + Date.now());
  req.timeoutInterval = 20;
  const data = await req.loadJSON();
  if (data == null || typeof data.weekly_pct !== "number") throw new Error("bad data");
  return data;
}

// 시계 모양 링: 짧은 선분 120개로 그림. -90도(12시)에서 시계방향.
function drawRing(pct, ondemand, label) {
  const ctx = new DrawContext();
  ctx.size = new Size(SIZE, SIZE);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const c = SIZE / 2;
  const hasOn = ondemand !== null && ondemand !== undefined && String(ondemand).length > 0;
  const radius = hasOn ? SIZE * 0.36 : SIZE * 0.38;
  const width = SIZE * 0.07;
  const SEG = 120;
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = Math.round((clamped / 100) * SEG);
  const accent = accentFor(clamped);

  function ring(r, w, count, colorFn) {
    for (let i = 0; i < SEG; i++) {
      const a = -Math.PI / 2 + (i / SEG) * 2 * Math.PI;
      const half = (Math.PI / SEG) * 0.55;
      const p = new Path();
      p.move(new Point(c + Math.cos(a - half) * r, c + Math.sin(a - half) * r));
      p.addLine(new Point(c + Math.cos(a + half) * r, c + Math.sin(a + half) * r));
      ctx.addPath(p);
      ctx.setStrokeColor(colorFn(i, i < count));
      ctx.setLineWidth(w);
      ctx.strokePath();
    }
  }
  ring(radius, width, filled, (i, on) => (on ? accent : TRACK));

  // 추가(온디맨드) 사용량이 있을 때만 바깥쪽 얇은 보조 링
  if (hasOn) {
    ring(radius + width * 0.5 + SIZE * 0.025, SIZE * 0.012, SEG, () => new Color("#6e8bff"));
  }
  // 가운데 % 숫자
  ctx.setFont(Font.boldSystemFont(label.length > 4 ? 52 : 64));
  ctx.setTextColor(accent);
  ctx.setTextAlignedCenter();
  ctx.drawTextInRect(label, new Rect(0, c - 44, SIZE, 88));
  return ctx.getImage();
}

function buildWidget(data, error) {
  const w = new ListWidget();
  w.backgroundColor = BG;
  w.setPadding(8, 8, 6, 8);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  if (!data) {
    w.addSpacer();
    const t = w.addText("데이터 없음");
    t.font = Font.mediumSystemFont(14);
    t.textColor = TEXT;
    t.centerAlignText();
    w.addSpacer(4);
    const s = w.addText("Grok 사용량");
    s.font = Font.systemFont(10);
    s.textColor = SUB;
    s.centerAlignText();
    w.addSpacer();
    return w;
  }

  const pct = Math.round(Math.max(0, Math.min(100, data.weekly_pct)) * 10) / 10;
  const pctLabel = (Number.isInteger(pct) ? String(pct) : pct.toFixed(1)) + "%";

  const imgW = w.addImage(drawRing(data.weekly_pct, data.ondemand, pctLabel));
  imgW.imageSize = new Size(104, 104);
  imgW.centerAlignImage();

  w.addSpacer(4);

  const l1 = w.addText("주간 " + pctLabel);
  l1.font = Font.mediumSystemFont(11);
  l1.textColor = TEXT;
  l1.centerAlignText();
  l1.lineLimit = 1;
  l1.minimumScaleFactor = 0.7;

  w.addSpacer(2);

  let reset = data.resets_label ? String(data.resets_label) : "";
  reset = reset.replace(/\s*PT\s*$/, ""); // 좁은 위젯이라 "PT"는 빼고 표시
  const l2 = w.addText(reset ? "초기화 " + reset : "초기화 -");
  l2.font = Font.systemFont(10);
  l2.textColor = SUB;
  l2.centerAlignText();
  l2.lineLimit = 1;
  l2.minimumScaleFactor = 0.7;

  return w;
}

let widget;
try {
  const data = await fetchUsage();
  widget = buildWidget(data, null);
} catch (e) {
  widget = buildWidget(null, e);
}

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentSmall();
}
Script.complete();
