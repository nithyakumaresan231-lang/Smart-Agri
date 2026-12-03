import React, { useState, useEffect, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  Cpu,
  Thermometer,
  Droplets,
  Sun,
  Zap,
  RefreshCw,
  AlertTriangle,
  Clock,
  Radio,
  FileText,
  Info,
  Layers,
  ChevronDown,
  Play,
  Sprout,
  ShieldAlert
} from "lucide-react";
import { sensorAPI, farmsAPI } from "../services/api";
import TelemetryChart from "../components/TelemetryChart";

export default function SensorMonitoringPage() {
  const [searchParams] = useSearchParams();
  const initialPlotParam = searchParams.get("plotId") || "";

  // Mode: "live" | "simulated" | "demo"
  const [mode, setMode] = useState("live");
  const [plots, setPlots] = useState([]);
  const [selectedPlotId, setSelectedPlotId] = useState(initialPlotParam);
  const [simScenario, setSimScenario] = useState("auto");
  const [pollIntervalMs, setPollIntervalMs] = useState(10000);

  const [data, setData] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastFetchTime, setLastFetchTime] = useState(null);
  const [error, setError] = useState(null);

  const timerRef = useRef(null);

  useEffect(() => {
    async function loadPlots() {
      try {
        const list = await farmsAPI.listAllPlots();
        setPlots(list);
        if (initialPlotParam) {
          const matched = list.find((p) => String(p.id) === String(initialPlotParam));
          if (matched) {
            setSelectedPlotId(String(matched.id));
            setMode(matched.sensor_mode === "live" ? "live" : "simulated");
          }
        }
      } catch (err) {
        console.warn("Could not load plots:", err);
      }
    }
    loadPlots();
  }, [initialPlotParam]);

  const loadHistory = async (activeMode = mode, plotId = selectedPlotId) => {
    try {
      if (plotId) {
        const res = await sensorAPI.getPlotHistory(plotId, 40, activeMode === "demo" ? "all" : activeMode);
        setHistoryRows(res.readings || []);
      } else {
        const histMode = activeMode === "simulated" ? "simulated" : "live";
        const res = await sensorAPI.getHistory(40, histMode);
        setHistoryRows(res.readings || []);
      }
    } catch (err) {
      console.warn("History fetch skipped:", err);
    }
  };

  const fetchTelemetry = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setError(null);

    try {
      if (mode === "demo") {
        const sampleRes = await sensorAPI.getSample();
        setData(sampleRes);
        setEvaluation(null);
      } else if (mode === "simulated") {
        const simRes = await sensorAPI.simulate(
          selectedPlotId ? Number(selectedPlotId) : null,
          simScenario
        );
        setData(simRes);
        setEvaluation(simRes.evaluation || null);
      } else {
        // Live Sensor Mode: NEVER fabricates fake readings
        if (selectedPlotId) {
          const plotRes = await sensorAPI.getPlotLatest(Number(selectedPlotId), "live");
          setData({
            status: plotRes.status,
            is_demo: false,
            server_url: "http://192.168.100.131:5000",
            reading: plotRes.reading,
            message: plotRes.message
          });
          setEvaluation(plotRes.evaluation || null);
        } else {
          const latestRes = await sensorAPI.getLatest();
          setData(latestRes);
          setEvaluation(null);
        }
      }

      setLastFetchTime(new Date());
      await loadHistory(mode, selectedPlotId);
    } catch (err) {
      console.error("Telemetry fetch error:", err);
      setError(err.message || "Failed to communicate with sensor backend.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchTelemetry(false);
  }, [mode, selectedPlotId]);

  useEffect(() => {
    if (!autoRefresh) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      fetchTelemetry(false);
    }, pollIntervalMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [autoRefresh, mode, selectedPlotId, simScenario, pollIntervalMs]);

  const reading = data?.reading;
  const isOnline = data?.status === "connected";
  const isSimulated = mode === "simulated";
  const isDemo = mode === "demo" || data?.is_demo;
  const isStale = data?.status === "stale" || reading?.is_stale;

  const tempDisplay = reading?.temp_avg ?? reading?.temperature ?? null;
  const humDisplay = reading?.humidity_avg ?? reading?.humidity ?? null;
  const moistureDisplay = reading?.soil_moisture ?? null;
  const soilTempDisplay = reading?.soil_temperature ?? null;

  const formatTimestamp = (ts) => {
    if (!ts) return "No timestamp";
    return ts;
  };

  return (
    <div className="sensor-monitoring-view">
      {/* Header */}
      <div className="sensor-page-header">
        <div>
          <div className="header-badge-row">
            <span className="telemetry-pill">
              <Cpu size={14} />
              <span>IOT &amp; SIMULATION HUB</span>
            </span>
            {isSimulated ? (
              <span className="status-pill-demo" style={{ background: "#dcfce7", color: "#166534", borderColor: "#bbf7d0" }}>
                <Play size={12} />
                <span>SIMULATION MODE ACTIVE</span>
              </span>
            ) : isDemo ? (
              <span className="status-pill-demo">
                <FileText size={12} />
                <span>SAMPLE CSV MODE</span>
              </span>
            ) : isOnline ? (
              <span className="status-pill-online">
                <Radio size={12} className="pulse-icon" />
                <span>LIVE SENSOR MODE (GATEWAY)</span>
              </span>
            ) : isStale ? (
              <span className="status-pill-stale">
                <AlertTriangle size={12} />
                <span>LIVE DATA STALE (&gt;15m)</span>
              </span>
            ) : (
              <span className="status-pill-offline">
                <AlertTriangle size={12} />
                <span>LIVE GATEWAY OFFLINE</span>
              </span>
            )}
          </div>
          <h2>Environmental &amp; Soil Sensor Monitoring</h2>
          <p className="sensor-page-subtitle">
            Switch between Live Hardware Gateway telemetry and Rule-Based Simulation Mode with real-time trend charts.
          </p>
        </div>

        {/* Mode & Action Controls */}
        <div className="sensor-actions-bar">
          <div className="mode-switcher-group">
            <button
              type="button"
              className={`btn-sensor-mode ${mode === "live" ? "active" : ""}`}
              onClick={() => setMode("live")}
            >
              Live Sensor
            </button>
            <button
              type="button"
              className={`btn-sensor-mode ${mode === "simulated" ? "active" : ""}`}
              onClick={() => setMode("simulated")}
            >
              Simulation Mode
            </button>
            <button
              type="button"
              className={`btn-sensor-mode ${mode === "demo" ? "active" : ""}`}
              onClick={() => setMode("demo")}
            >
              Sample CSV
            </button>
          </div>

          <button
            type="button"
            className="btn-sensor-refresh"
            onClick={() => fetchTelemetry(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? "spin-icon" : ""} />
            <span>{isSimulated ? (refreshing ? "Simulating..." : "Simulate Now") : refreshing ? "Updating..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Plot, Interval & Scenario Controls */}
      <div className="smart-card" style={{ padding: "16px 20px" }}>
        <div className="sensor-controls-grid">
          <div className="form-group">
            <label>Target Plot (Optional — enables Irrigation &amp; Stress Evaluation)</label>
            <select
              value={selectedPlotId}
              onChange={(e) => setSelectedPlotId(e.target.value)}
            >
              <option value="">All / Global Gateway Feed</option>
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.crop_type} ({p.soil_type})
                </option>
              ))}
            </select>
          </div>

          {isSimulated && (
            <div className="form-group">
              <label>Simulation Scenario</label>
              <select
                value={simScenario}
                onChange={(e) => setSimScenario(e.target.value)}
              >
                <option value="auto">Auto Progressive Drift</option>
                <option value="normal">Normal Optimal Moisture (32–48%)</option>
                <option value="moderate_stress">Moderate Water Stress (18–24%)</option>
                <option value="severe_stress">Severe Stress + Heatwave (9–14.5%, &gt;36°C)</option>
                <option value="over_irrigated">High Moisture / Humid (54–72%)</option>
              </select>
            </div>
          )}

          <div className="form-group">
            <label>Polling / Simulation Interval</label>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <select
                value={pollIntervalMs}
                onChange={(e) => setPollIntervalMs(Number(e.target.value))}
              >
                <option value={5000}>Every 5 seconds</option>
                <option value={10000}>Every 10 seconds</option>
                <option value={30000}>Every 30 seconds</option>
              </select>
              <label className="toggle-label" style={{ whiteSpace: "nowrap" }}>
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                />
                <span>Auto</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Offline Banner in Live Mode (never fakes readings) */}
      {mode === "live" && !isOnline && !loading && (
        <div className="sensor-banner banner-offline">
          <AlertTriangle size={20} color="#b45309" />
          <div className="banner-content">
            <strong>Live Sensor Gateway Unreachable (No Fake Data Generated)</strong>
            <p>
              The gateway at <code>{data?.server_url || "http://192.168.100.131:5000"}</code> is offline.
              In Live Sensor Mode, readings are never fabricated. Switch to <strong>Simulation Mode</strong> above to test soil moisture, temperature, humidity, and irrigation rules without hardware.
            </p>
          </div>
        </div>
      )}

      {/* Demo Warning Banner */}
      {mode === "demo" && (
        <div className="sensor-banner banner-demo">
          <Info size={18} />
          <div>
            <strong>HISTORICAL SAMPLE CSV MODE</strong>
            <p>Displaying historical measurements from <code>sensor_data.csv</code>.</p>
          </div>
        </div>
      )}

      {/* Live Plot Irrigation Evaluation Banner */}
      {evaluation && (
        <div className="recommendation-highlight-box">
          <div className="rec-top-row">
            <div>
              <span className="rec-plot-label">
                <Sprout size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
                Active Plot Advisory: <strong>{evaluation.plot_name}</strong> ({evaluation.crop_type} • {evaluation.soil_type})
              </span>
              <div className="rec-badges-row">
                <span className={`status-badge ${evaluation.irrigation_status === "Irrigation Required" ? "badge-critical" : evaluation.irrigation_status === "Monitor Moisture" ? "badge-detected" : "badge-healthy"}`}>
                  <Droplets size={13} /> {evaluation.irrigation_status}
                </span>
                <span className={`status-badge ${evaluation.water_stress_level === "Severe Stress" ? "badge-critical" : evaluation.water_stress_level === "Moderate Stress" ? "badge-detected" : "badge-healthy"}`}>
                  <ShieldAlert size={13} /> Water Stress: {evaluation.water_stress_level}
                </span>
              </div>
            </div>
            <Link to="/irrigation" className="btn-outline-sm">
              Configure Rules &amp; Alerts
            </Link>
          </div>
          <div className="rec-body">
            <p><strong>Reason:</strong> {evaluation.reason}</p>
            <p><strong>Recommendation:</strong> {evaluation.recommendation_text}</p>
          </div>
        </div>
      )}

      {/* Meta Bar */}
      <div className="telemetry-meta-bar">
        <div className="meta-block">
          <span className="meta-title">Operating Mode</span>
          <strong>{isSimulated ? "Simulation Engine" : isDemo ? "Sample CSV" : "Live Hardware Gateway"}</strong>
        </div>
        <div className="meta-separator" />
        <div className="meta-block">
          <span className="meta-title">Device / Node</span>
          <strong>{reading?.device_id || "PH-1"}</strong>
        </div>
        <div className="meta-separator" />
        <div className="meta-block">
          <span className="meta-title">Packet Timestamp</span>
          <strong>{formatTimestamp(reading?.timestamp)}</strong>
        </div>
        <div className="meta-separator" />
        <div className="meta-block">
          <span className="meta-title">Last Poll</span>
          <span>{lastFetchTime ? lastFetchTime.toLocaleTimeString() : "--"}</span>
        </div>
      </div>

      {loading ? (
        <div className="sensor-loading-state">
          <div className="spinner" />
          <p>Loading telemetry stream...</p>
        </div>
      ) : (
        <div className="telemetry-grid">
          {/* 1. SOIL MOISTURE & ROOT ZONE */}
          <div className="sensor-subsystem-card">
            <div className="subsystem-header">
              <div className="subsystem-icon bg-green-light">
                <Sprout size={20} color="#15803d" />
              </div>
              <div>
                <h3>Soil Moisture &amp; Temp</h3>
                <span className="subsystem-tag">{isSimulated ? "Simulated Soil Probe" : "Root-Zone Telemetry"}</span>
              </div>
            </div>

            <div className="primary-metric-display">
              <span className="metric-main-value">
                {moistureDisplay != null ? `${moistureDisplay}%` : "-- %"}
              </span>
              <span className="metric-main-unit">Volumetric Moisture</span>
            </div>

            <div className="sensor-dual-subreadings">
              <div className="subreading-box">
                <span className="sub-label">Soil Temp</span>
                <strong>{soilTempDisplay != null ? `${soilTempDisplay} °C` : "--"}</strong>
              </div>
              <div className="subreading-box">
                <span className="sub-label">Moisture Status</span>
                <strong>
                  {moistureDisplay == null
                    ? "No probe"
                    : moistureDisplay < 25
                    ? "Low (<25%)"
                    : moistureDisplay <= 40
                    ? "Watch (25–40%)"
                    : "Optimal (>40%)"}
                </strong>
              </div>
            </div>
            <small className="subsystem-footnote">
              {isSimulated
                ? "Generated by Simulation Engine for irrigation & water-stress rules."
                : "Hardware gateway does not include a dry-soil moisture probe; switch to Simulation Mode to test."}
            </small>
          </div>

          {/* 2. ATMOSPHERIC / CANOPY TEMPERATURE */}
          <div className="sensor-subsystem-card">
            <div className="subsystem-header">
              <div className="subsystem-icon bg-amber-light">
                <Thermometer size={20} color="#b45309" />
              </div>
              <div>
                <h3>Canopy Temperature</h3>
                <span className="subsystem-tag">Atmospheric Microclimate</span>
              </div>
            </div>

            <div className="primary-metric-display">
              <span className="metric-main-value">
                {tempDisplay != null ? `${tempDisplay} °C` : "-- °C"}
              </span>
              <span className="metric-main-unit">Average</span>
            </div>

            <div className="sensor-dual-subreadings">
              <div className="subreading-box">
                <span className="sub-label">Sensor 1 (T1)</span>
                <strong>{reading?.temperature1 != null ? `${reading.temperature1} °C` : "--"}</strong>
              </div>
              <div className="subreading-box">
                <span className="sub-label">Sensor 2 (T2)</span>
                <strong>{reading?.temperature2 != null ? `${reading.temperature2} °C` : "--"}</strong>
              </div>
            </div>
            <small className="subsystem-footnote">Measured across canopy probes or simulation stream.</small>
          </div>

          {/* 3. RELATIVE HUMIDITY */}
          <div className="sensor-subsystem-card">
            <div className="subsystem-header">
              <div className="subsystem-icon bg-blue-light">
                <Droplets size={20} color="#2563eb" />
              </div>
              <div>
                <h3>Relative Humidity</h3>
                <span className="subsystem-tag">Evapotranspiration &amp; Wetness</span>
              </div>
            </div>

            <div className="primary-metric-display">
              <span className="metric-main-value">
                {humDisplay != null ? `${humDisplay}%` : "-- %"}
              </span>
              <span className="metric-main-unit">Average RH</span>
            </div>

            <div className="sensor-dual-subreadings">
              <div className="subreading-box">
                <span className="sub-label">Sensor 1 (RH1)</span>
                <strong>{reading?.humidity1 != null ? `${reading.humidity1}%` : "--"}</strong>
              </div>
              <div className="subreading-box">
                <span className="sub-label">Sensor 2 (RH2)</span>
                <strong>{reading?.humidity2 != null ? `${reading.humidity2}%` : "--"}</strong>
              </div>
            </div>
            <small className="subsystem-footnote">Alerts below 40% (dry air) or above 85% (fungal risk).</small>
          </div>

          {/* 4. WATER & NUTRIENT SOLUTION (FERTIGATION / HYDROPONICS) */}
          <div className="sensor-subsystem-card wide-card">
            <div className="subsystem-header">
              <div className="subsystem-icon bg-green-light">
                <Zap size={20} color="#15803d" />
              </div>
              <div>
                <h3>Irrigation &amp; Nutrient Solution (Gateway Tank)</h3>
                <span className="subsystem-tag">Live Water Chemistry</span>
              </div>
            </div>

            <div className="nutrient-metrics-row">
              <div className="nutrient-item">
                <span className="nutrient-label">pH Level</span>
                <strong className="nutrient-value">{reading?.ph != null ? reading.ph : "--"}</strong>
                <small className="nutrient-status">
                  {reading?.ph != null
                    ? reading.ph < 6.0
                      ? "Acidic"
                      : reading.ph > 7.5
                      ? "Alkaline"
                      : "Optimal (6.0 - 7.5)"
                    : "Live gateway only"}
                </small>
              </div>

              <div className="nutrient-item">
                <span className="nutrient-label">TDS (Total Dissolved)</span>
                <strong className="nutrient-value">{reading?.tds != null ? reading.tds : "--"}</strong>
                <small className="nutrient-status">PPM dissolved solids</small>
              </div>

              <div className="nutrient-item">
                <span className="nutrient-label">EC (Conductivity)</span>
                <strong className="nutrient-value">{reading?.ec != null ? reading.ec : "--"}</strong>
                <small className="nutrient-status">µS/cm conductivity</small>
              </div>

              <div className="nutrient-item">
                <span className="nutrient-label">Salinity</span>
                <strong className="nutrient-value">{reading?.salinity != null ? reading.salinity : "--"}</strong>
                <small className="nutrient-status">PPT salinity index</small>
              </div>
            </div>
          </div>

          {/* 5. SOLAR ILLUMINATION */}
          <div className="sensor-subsystem-card">
            <div className="subsystem-header">
              <div className="subsystem-icon bg-amber-light">
                <Sun size={20} color="#d97706" />
              </div>
              <div>
                <h3>Ambient Illumination</h3>
                <span className="subsystem-tag">Solar Radiation Intensity</span>
              </div>
            </div>

            <div className="primary-metric-display">
              <span className="metric-main-value">
                {reading?.ldr1 != null ? Math.round(reading.ldr1) : "--"}
              </span>
              <span className="metric-main-unit">LDR1 Reading</span>
            </div>

            <div className="sensor-dual-subreadings">
              <div className="subreading-box">
                <span className="sub-label">Light Sensor 1</span>
                <strong>{reading?.ldr1 != null ? reading.ldr1 : "--"}</strong>
              </div>
              <div className="subreading-box">
                <span className="sub-label">Light Sensor 2</span>
                <strong>{reading?.ldr2 != null ? reading.ldr2 : "--"}</strong>
              </div>
            </div>
          </div>

          {/* 6. ARCHITECTURE NOTE */}
          <div className="sensor-subsystem-card">
            <div className="subsystem-header">
              <div className="subsystem-icon bg-purple-light">
                <Layers size={20} color="#7c3aed" />
              </div>
              <div>
                <h3>Telemetry Logging</h3>
                <span className="subsystem-tag">Dual CSV + SQLite History</span>
              </div>
            </div>
            <div className="architecture-notes">
              <div className="arch-step">
                <span className="arch-dot" />
                <span>Live Gateway &rarr; <code>sensor_readings_live.csv</code></span>
              </div>
              <div className="arch-step">
                <span className="arch-dot" />
                <span>Simulated Stream &rarr; <code>sensor_readings_simulated.csv</code></span>
              </div>
              <div className="arch-step">
                <span className="arch-dot" />
                <span>Plot Telemetry &rarr; SQLite + Rule Engine</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Historical Charts & Trend Table */}
      <TelemetryChart
        data={historyRows}
        title={`Sensor Reading History (${selectedPlotId ? "Selected Plot" : isSimulated ? "Simulated Log" : "Live Gateway Log"})`}
      />

      {historyRows.length > 0 && (
        <div className="smart-card">
          <div className="card-header-row">
            <div>
              <h3>Recent Telemetry Log ({historyRows.length} entries)</h3>
              <p className="card-subtitle">Chronological readings stored in local history.</p>
            </div>
          </div>
          <div className="table-responsive">
            <table className="recent-table">
              <thead>
                <tr>
                  <th>Recorded At</th>
                  <th>Source</th>
                  <th>Soil Moisture</th>
                  <th>Temp (°C)</th>
                  <th>Humidity (%)</th>
                  <th>pH / EC</th>
                </tr>
              </thead>
              <tbody>
                {[...historyRows].reverse().slice(0, 12).map((row, idx) => (
                  <tr key={row.id || idx}>
                    <td className="text-muted">
                      {row.recorded_at ? new Date(row.recorded_at).toLocaleString() : row.sensor_timestamp || "--"}
                    </td>
                    <td>{row.source_mode || row.data_source || mode}</td>
                    <td><strong>{row.soil_moisture !== "" && row.soil_moisture != null ? `${row.soil_moisture}%` : "--"}</strong></td>
                    <td>{(row.temperature ?? row.temp_avg) || "--"}</td>
                    <td>{(row.humidity ?? row.humidity_avg) || "--"}</td>
                    <td>{row.ph || "--"} / {row.ec || "--"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Raw Payload Inspector */}
      {data?.raw_payload && (
        <details className="raw-payload-inspector">
          <summary>
            <span>View Raw Telemetry Payload</span>
            <ChevronDown size={14} />
          </summary>
          <pre>{JSON.stringify(data.raw_payload, null, 2)}</pre>
        </details>
      )}
    </div>
  );
}
