import { useEffect, useRef, useState } from "react";
import { dayLabel, short } from "../labels.ts";
import type { Status } from "../types.ts";

export function Spark({ values, status }: { values: number[]; status: Status }) {
  if (values.length < 2 || !values.some(Boolean)) return <span className="spark" aria-hidden="true" />;
  const top = Math.max(...values);
  const points = values.map((value, i) => `${((i * 100) / (values.length - 1)).toFixed(1)} ${(36 - (value / top) * 32).toFixed(1)}`);
  return (
    <svg className={`spark ${status}`} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M${points.join("L")}L100 40L0 40Z`} fill="currentColor" opacity=".13" />
      <path d={`M${points.join("L")}`} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** A round number at or above the largest value, so the axis reads easily. */
export function niceTop(value: number) {
  if (value <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 8, 10].map((n) => n * size).find((n) => n >= value)!;
}

const HEIGHT = 240;
const PAD = { top: 16, right: 14, bottom: 28, left: 48 };

export function HistoryChart({ points, unit, status }: { points: { day: string; value: number }[]; unit: string; status: Status }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry!.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  if (points.length < 2) {
    return <div ref={box}><p className="muted">There is only one day of history so far. The chart starts tomorrow.</p></div>;
  }
  const top = niceTop(Math.max(...points.map((point) => point.value)));
  const x = (i: number) => PAD.left + (i * (width - PAD.left - PAD.right)) / (points.length - 1);
  const y = (value: number) => PAD.top + (1 - value / top) * (HEIGHT - PAD.top - PAD.bottom);
  const line = points.map((point, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(point.value).toFixed(1)}`).join("");
  const labels = [...new Set([0, Math.round((points.length - 1) / 2), points.length - 1])];
  const shown = active === null ? null : points[active];

  return (
    <div>
      <p className="muted">{unit}</p>
      <div ref={box} className={`chart ${status}`}>
        <svg width={width} height={HEIGHT} role="img" aria-label={`${unit}, from ${dayLabel(points[0]!.day)} to ${dayLabel(points.at(-1)!.day)}. The latest is ${points.at(-1)!.value.toLocaleString("en")}.`}
          onPointerMove={(event) => {
            const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
            const i = Math.round(((at - PAD.left) / (width - PAD.left - PAD.right)) * (points.length - 1));
            setActive(Math.min(points.length - 1, Math.max(0, i)));
          }}
          onPointerLeave={() => setActive(null)}>
          {[0, 0.5, 1].map((part) => (
            <g key={part}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(top * part)} y2={y(top * part)} className="grid" />
              <text x={PAD.left - 8} y={y(top * part) + 4} textAnchor="end">{short(top * part)}</text>
            </g>
          ))}
          {labels.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>{dayLabel(points[i]!.day)}</text>
          ))}
          <path d={`${line}L${x(points.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="currentColor" opacity=".12" />
          <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(0)} className="cursor" />}
          <circle cx={x(active ?? points.length - 1)} cy={y((shown ?? points.at(-1)!).value)} r="5" className="point" />
        </svg>
        {shown && active !== null && (
          <div className="chart-tip" style={{ left: Math.min(width - 70, Math.max(70, x(active))) }}>
            <strong>{shown.value.toLocaleString("en")}</strong> {dayLabel(shown.day)}
          </div>
        )}
      </div>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th scope="col">Day</th><th scope="col">{unit}</th></tr></thead>
          <tbody>{[...points].reverse().map((point) => <tr key={point.day}><td>{dayLabel(point.day)}</td><td>{point.value.toLocaleString("en")}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}
