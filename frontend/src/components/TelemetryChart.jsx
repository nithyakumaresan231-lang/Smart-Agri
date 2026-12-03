import React from "react";

/**
 * Lightweight zero-dependency SVG time-series chart for Soil Moisture,
 * Temperature, and Relative Humidity history.
 */
export default function TelemetryChart({
  data = [],
  title = "Environmental Telemetry Trend",
  height = 220,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="telemetry-chart-empty">
        <p>No historical readings recorded yet for this view. Poll or simulate readings to build trend charts.</p>
      </div>
    );
  }

  // Extract numeric points chronologically
  const points = data.slice(-30);
  const width = 680;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const seriesConfig = [
    {
      key: "soil_moisture",
      label: "Soil Moisture (%)",
      color: "#16a34a",
      getVal: (d) =>
        d.soil_moisture !== "" && d.soil_moisture != null
          ? Number(d.soil_moisture)
          : null,
    },
    {
      key: "temperature",
      label: "Temperature (°C)",
      color: "#d97706",
      getVal: (d) => {
        const raw = d.temperature ?? d.temp_avg;
        return raw !== "" && raw != null ? Number(raw) : null;
      },
    },
    {
      key: "humidity",
      label: "Humidity (%)",
      color: "#2563eb",
      getVal: (d) => {
        const raw = d.humidity ?? d.humidity_avg;
        return raw !== "" && raw != null ? Number(raw) : null;
      },
    },
  ];

  const yMax = 100;
  const yMin = 0;

  const getX = (idx) => {
    if (points.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (points.length - 1)) * plotW;
  };

  const getY = (val) => {
    const clamped = Math.max(yMin, Math.min(yMax, val));
    return padTop + plotH - ((clamped - yMin) / (yMax - yMin)) * plotH;
  };

  const formatShortTime = (row) => {
    const ts = row.recorded_at || row.sensor_timestamp || row.timestamp;
    if (!ts) return "";
    const d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts).slice(-8, -3);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="telemetry-chart-card">
      <div className="chart-header-row">
        <h4>{title}</h4>
        <div className="chart-legend">
          {seriesConfig.map((s) => (
            <span key={s.key} className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: s.color }} />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="svg-chart-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} className="telemetry-svg">
          {/* Horizontal grid lines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e5ece6"
                  strokeDasharray={tick === 25 ? "4 3" : undefined}
                  strokeWidth={tick === 25 ? "1.3" : "1"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#6b7a6f"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* 25% Irrigation trigger guideline label */}
          <text
            x={width - padRight - 4}
            y={getY(25) - 4}
            textAnchor="end"
            fontSize="9"
            fill="#dc2626"
            fontWeight="600"
          >
            25% Moisture Reference
          </text>

          {/* Series Polylines */}
          {seriesConfig.map((s) => {
            const coords = [];
            points.forEach((pt, idx) => {
              const val = s.getVal(pt);
              if (val !== null && !Number.isNaN(val)) {
                coords.push({ x: getX(idx), y: getY(val), val });
              }
            });

            if (coords.length === 0) return null;

            const pathPoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
            return (
              <g key={s.key}>
                {coords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pathPoints}
                  />
                )}
                {coords.map((c, i) => (
                  <circle
                    key={i}
                    cx={c.x}
                    cy={c.y}
                    r="3.2"
                    fill="#ffffff"
                    stroke={s.color}
                    strokeWidth="2"
                  >
                    <title>{`${s.label}: ${c.val}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}

          {/* X-axis sample labels */}
          {points.length > 0 && (
            <>
              <text
                x={getX(0)}
                y={height - 8}
                textAnchor="start"
                fontSize="10"
                fill="#6b7a6f"
              >
                {formatShortTime(points[0])}
              </text>
              {points.length > 2 && (
                <text
                  x={getX(Math.floor(points.length / 2))}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#6b7a6f"
                >
                  {formatShortTime(points[Math.floor(points.length / 2)])}
                </text>
              )}
              {points.length > 1 && (
                <text
                  x={getX(points.length - 1)}
                  y={height - 8}
                  textAnchor="end"
                  fontSize="10"
                  fill="#6b7a6f"
                >
                  {formatShortTime(points[points.length - 1])}
                </text>
              )}
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
