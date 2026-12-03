import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  Activity,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Leaf,
  Sprout,
  Droplets,
  Thermometer,
  Wind,
  ShieldAlert,
  Bell,
  Cpu,
  Plus,
  Play
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { profileAPI, historyAPI, farmsAPI, alertsAPI, sensorAPI } from "../services/api";

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    total_analyses: 0,
    diseases_detected: 0,
    healthy_results: 0,
    recent_analysis_at: null
  });
  const [farmSummary, setFarmSummary] = useState({
    total_farms: 0,
    total_plots: 0,
    avg_soil_moisture: null,
    current_temperature: null,
    current_humidity: null,
    plots_requiring_irrigation: 0,
    water_stress_alerts: 0,
    active_alerts_count: 0,
    operating_mode: "none",
    latest_recommendations: [],
    active_alerts: []
  });
  const [recentAnalyses, setRecentAnalyses] = useState([]);
  const [plots, setPlots] = useState([]);
  const [simulating, setSimulating] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    try {
      const [statsData, historyData, summaryData, plotsData] = await Promise.all([
        profileAPI.getStats(),
        historyAPI.getAll({ sort: "desc" }),
        farmsAPI.getDashboardSummary(),
        farmsAPI.listAllPlots()
      ]);

      setStats(statsData);
      setRecentAnalyses(historyData.slice(0, 5));
      setFarmSummary(summaryData);
      setPlots(plotsData);
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleQuickSimulateAll = async () => {
    if (plots.length === 0) return;
    setSimulating(true);
    try {
      await Promise.all(plots.map((p) => sensorAPI.simulate(p.id, "auto")));
      await loadDashboardData();
    } catch (err) {
      console.error("Quick simulation error:", err);
    } finally {
      setSimulating(false);
    }
  };

  const handleAcknowledge = async (alertId) => {
    try {
      await alertsAPI.acknowledge(alertId);
      await loadDashboardData();
    } catch (err) {
      console.error("Failed to acknowledge alert:", err);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  };

  const modeBadgeLabel =
    farmSummary.operating_mode === "live"
      ? "LIVE SENSOR MODE"
      : farmSummary.operating_mode === "hybrid"
      ? "HYBRID (LIVE + SIMULATED)"
      : "SIMULATION MODE READY";

  return (
    <div className="dashboard-view">
      {/* Smart Agriculture Welcome Banner */}
      <section className="welcome-banner">
        <div className="welcome-text">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
            <span className="welcome-tag" style={{ marginBottom: 0 }}>SMART AGRICULTURE COMMAND CENTER</span>
            <span className="welcome-tag" style={{ marginBottom: 0, background: "rgba(255,255,255,0.22)" }}>
              <Cpu size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
              {modeBadgeLabel}
            </span>
          </div>
          <h2>Welcome back, {user?.name || "Farmer"}</h2>
          <p>
            Monitor soil moisture, microclimate conditions, crop water stress, and rule-based irrigation recommendations across your registered plots.
          </p>
        </div>

        <div className="welcome-action" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {plots.length > 0 ? (
            <button
              type="button"
              className="btn-large-cta"
              onClick={handleQuickSimulateAll}
              disabled={simulating}
            >
              <Play size={18} />
              <span>{simulating ? "Simulating..." : "Simulate Plot Telemetry"}</span>
            </button>
          ) : (
            <Link to="/farms" className="btn-large-cta">
              <Plus size={18} />
              <span>Register Farm &amp; Plot</span>
            </Link>
          )}
          <Link to="/detect" className="btn-large-cta" style={{ background: "rgba(255,255,255,0.16)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.35)" }}>
            <Camera size={18} />
            <span>Disease Scan</span>
          </Link>
        </div>
      </section>

      {/* 8 Smart Agriculture Summary Cards */}
      <section className="metrics-grid">
        <div className="metric-card">
          <div className="metric-icon-box bg-green-100">
            <Sprout size={22} color="#16a34a" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Total Farms</span>
            <strong className="metric-value">{farmSummary.total_farms}</strong>
            <small className="metric-sub"><Link to="/farms" className="inline-link">Manage farms</Link></small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-blue-100">
            <Activity size={22} color="#2563eb" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Total Plots</span>
            <strong className="metric-value">{farmSummary.total_plots}</strong>
            <small className="metric-sub">Registered crop plots</small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-green-100">
            <Droplets size={22} color="#16a34a" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Avg Soil Moisture</span>
            <strong className="metric-value text-green">
              {farmSummary.avg_soil_moisture != null ? `${farmSummary.avg_soil_moisture}%` : "--"}
            </strong>
            <small className="metric-sub">Latest across plots</small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-amber-100">
            <Thermometer size={22} color="#d97706" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Current Temperature</span>
            <strong className="metric-value">
              {farmSummary.current_temperature != null ? `${farmSummary.current_temperature}°C` : "--"}
            </strong>
            <small className="metric-sub">Ambient field average</small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-blue-100">
            <Wind size={22} color="#2563eb" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Current Humidity</span>
            <strong className="metric-value">
              {farmSummary.current_humidity != null ? `${farmSummary.current_humidity}%` : "--"}
            </strong>
            <small className="metric-sub">Relative humidity</small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-amber-100">
            <Droplets size={22} color="#d97706" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Plots Need Irrigation</span>
            <strong className="metric-value text-amber">{farmSummary.plots_requiring_irrigation}</strong>
            <small className="metric-sub">Rule-triggered plots</small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-purple-100">
            <ShieldAlert size={22} color="#dc2626" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Water-Stress Alerts</span>
            <strong className="metric-value" style={{ color: "#dc2626" }}>{farmSummary.water_stress_alerts}</strong>
            <small className="metric-sub">Moderate or severe stress</small>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box bg-amber-100">
            <Bell size={22} color="#b45309" />
          </div>
          <div className="metric-details">
            <span className="metric-label">Active Alerts</span>
            <strong className="metric-value text-amber">{farmSummary.active_alerts_count}</strong>
            <small className="metric-sub"><Link to="/irrigation" className="inline-link">Open Alert Center</Link></small>
          </div>
        </div>
      </section>

      {/* Irrigation Recommendations Section */}
      <section className="recent-analyses-card">
        <div className="card-header-row">
          <div>
            <h3>Plot Irrigation Recommendations &amp; Water-Stress Status</h3>
            <p className="card-subtitle">Real-time rule engine decisions based on crop, soil type, moisture, temperature, and humidity.</p>
          </div>
          <Link to="/irrigation" className="view-all-link">
            <span>Rules &amp; Alerts</span>
            <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <p>Loading farm irrigation status...</p>
        ) : farmSummary.latest_recommendations.length === 0 ? (
          <div className="empty-state-box">
            <Droplets size={40} color="#2e5b3b" />
            <h4>No plot evaluations recorded yet</h4>
            <p>
              {plots.length === 0
                ? "Register a farm and plot first, then simulate or poll telemetry to generate irrigation recommendations."
                : "Click 'Simulate Plot Telemetry' above or open Sensor Monitoring to evaluate irrigation rules."}
            </p>
            <Link to={plots.length === 0 ? "/farms" : "/sensors"} className="btn-empty-action">
              <span>{plots.length === 0 ? "Register Farm & Plot" : "Open Sensor Monitoring"}</span>
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="recent-table">
              <thead>
                <tr>
                  <th>Plot / Farm</th>
                  <th>Crop &amp; Soil</th>
                  <th>Moisture / Temp / RH</th>
                  <th>Irrigation Status</th>
                  <th>Water Stress</th>
                  <th>Recommendation</th>
                </tr>
              </thead>
              <tbody>
                {farmSummary.latest_recommendations.map((rec) => {
                  const statusClass =
                    rec.irrigation_status === "Irrigation Required"
                      ? "badge-critical"
                      : rec.irrigation_status === "Monitor Moisture"
                      ? "badge-detected"
                      : "badge-healthy";
                  const stressClass =
                    rec.water_stress_level === "Severe Stress"
                      ? "badge-critical"
                      : rec.water_stress_level === "Moderate Stress"
                      ? "badge-detected"
                      : "badge-healthy";
                  return (
                    <tr key={rec.plot_id}>
                      <td>
                        <strong>{rec.plot_name}</strong>
                        <div className="text-muted" style={{ fontSize: 12 }}>{rec.farm_name}</div>
                      </td>
                      <td>{rec.crop_type} ({rec.soil_type})</td>
                      <td>
                        {rec.soil_moisture != null ? `${rec.soil_moisture}%` : "--"} /{" "}
                        {rec.temperature != null ? `${rec.temperature}°C` : "--"} /{" "}
                        {rec.humidity != null ? `${rec.humidity}%` : "--"}
                      </td>
                      <td><span className={`status-badge ${statusClass}`}>{rec.irrigation_status}</span></td>
                      <td><span className={`status-badge ${stressClass}`}>{rec.water_stress_level}</span></td>
                      <td style={{ maxWidth: 280, fontSize: 13 }}>{rec.recommendation_text}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Active Environmental Alerts */}
      {farmSummary.active_alerts.length > 0 && (
        <section className="recent-analyses-card">
          <div className="card-header-row">
            <div>
              <h3>Active Environmental Alerts</h3>
              <p className="card-subtitle">Unacknowledged abnormal conditions detected across your plots.</p>
            </div>
            <Link to="/irrigation" className="view-all-link">
              <span>Manage All Alerts</span>
              <ArrowRight size={16} />
            </Link>
          </div>
          <div className="alerts-stack">
            {farmSummary.active_alerts.slice(0, 4).map((al) => (
              <div key={al.id} className={`alert-item-card ${al.severity === "critical" ? "alert-sev-critical" : "alert-sev-warning"}`}>
                <div className="alert-item-main">
                  <div className="alert-item-header">
                    <span className={`status-badge ${al.severity === "critical" ? "badge-critical" : "badge-detected"}`}>
                      {al.severity.toUpperCase()}
                    </span>
                    <strong>{al.alert_type}</strong>
                    <span className="text-muted">• {al.plot_name}</span>
                  </div>
                  <p className="alert-msg">{al.message}</p>
                </div>
                <button type="button" className="btn-outline-sm" onClick={() => handleAcknowledge(al.id)}>
                  Acknowledge
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Existing Plant Disease Detection Summary + Recent Analyses */}
      <section className="recent-analyses-card">
        <div className="card-header-row">
          <div>
            <h3>Plant Disease Diagnostics ({stats.total_analyses} Total • {stats.diseases_detected} Flagged • {stats.healthy_results} Healthy)</h3>
            <p className="card-subtitle">Your latest 5 crop leaf diagnoses from the preserved ML diagnostic module</p>
          </div>

          <Link to="/history" className="view-all-link">
            <span>View Full History</span>
            <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="loading-placeholder">
            <p>Loading recent scans...</p>
          </div>
        ) : recentAnalyses.length === 0 ? (
          <div className="empty-state-box">
            <Leaf size={44} color="#8fac95" />
            <h4>No disease analyses recorded yet</h4>
            <p>Upload or snap a leaf photo using the camera to receive a diagnostic advisory.</p>
            <Link to="/detect" className="btn-empty-action">
              <Camera size={16} />
              <span>Perform Disease Scan</span>
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="recent-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Crop</th>
                  <th>Detected Condition</th>
                  <th>Confidence</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentAnalyses.map((item) => {
                  const isHealthy = item.status?.toLowerCase() === "healthy";
                  return (
                    <tr key={item.id}>
                      <td className="text-muted">{formatDate(item.created_at)}</td>
                      <td><strong>{item.crop}</strong></td>
                      <td>{item.disease}</td>
                      <td>
                        <div className="confidence-pill">
                          <div className="confidence-mini-bar" style={{ width: `${item.confidence}%` }} />
                          <span>{item.confidence.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td>
                        <span className={`status-badge ${isHealthy ? "badge-healthy" : "badge-detected"}`}>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <Link to={`/analysis/${item.id}`} className="table-view-btn">
                          <span>View Details</span>
                          <ExternalLink size={14} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
