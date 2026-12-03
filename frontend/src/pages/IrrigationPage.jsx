import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Droplets,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Play,
  Plus,
  Trash2,
  RefreshCw,
  Thermometer,
  Wind,
  ShieldAlert,
  Check
} from "lucide-react";
import { farmsAPI, irrigationAPI, alertsAPI } from "../services/api";

export default function IrrigationPage() {
  const [plots, setPlots] = useState([]);
  const [selectedPlotId, setSelectedPlotId] = useState("");
  const [rules, setRules] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [alertFilter, setAlertFilter] = useState("active"); // "active" | "all"
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [latestEval, setLatestEval] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Custom evaluation inputs (optional override to test rule engine directly)
  const [testInputs, setTestInputs] = useState({
    soil_moisture: "20",
    temperature: "36",
    humidity: "42",
    use_custom: false
  });

  // New / Edit rule form
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    crop_type: "Tomato",
    soil_type: "Any",
    critical_soil_moisture: "15",
    min_soil_moisture: "25",
    optimal_soil_moisture: "40",
    max_temperature: "35",
    min_humidity: "40",
    max_humidity: "85",
    recommended_duration_mins: "30"
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [plotsData, rulesData, recsData, alertsData] = await Promise.all([
        farmsAPI.listAllPlots(),
        irrigationAPI.getRules(),
        irrigationAPI.getRecommendations(null, 20),
        alertsAPI.list({ acknowledged: alertFilter === "active" ? false : null, limit: 40 })
      ]);
      setPlots(plotsData);
      if (plotsData.length > 0 && !selectedPlotId) {
        setSelectedPlotId(String(plotsData[0].id));
      }
      setRules(rulesData);
      setRecommendations(recsData);
      if (recsData.length > 0 && !latestEval) {
        setLatestEval(recsData[0]);
      }
      setAlerts(alertsData);
    } catch (err) {
      setError(err.message || "Failed to load irrigation & alert data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [alertFilter]);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 3500);
  };

  const handleEvaluatePlot = async () => {
    if (!selectedPlotId) {
      setError("Please register and select a plot first.");
      return;
    }
    setEvaluating(true);
    setError("");
    try {
      const payload = testInputs.use_custom
        ? {
            soil_moisture: parseFloat(testInputs.soil_moisture),
            temperature: parseFloat(testInputs.temperature),
            humidity: parseFloat(testInputs.humidity),
            source_mode: "manual"
          }
        : { source_mode: "simulated" };

      const res = await irrigationAPI.evaluatePlot(selectedPlotId, payload);
      setLatestEval(res);
      flashSuccess(`Evaluated irrigation rules for ${res.plot_name}.`);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to evaluate irrigation rules.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleOpenNewRule = () => {
    setEditingRuleId(null);
    setRuleForm({
      crop_type: "Tomato",
      soil_type: "Loam",
      critical_soil_moisture: "15",
      min_soil_moisture: "25",
      optimal_soil_moisture: "40",
      max_temperature: "35",
      min_humidity: "40",
      max_humidity: "85",
      recommended_duration_mins: "30"
    });
    setShowRuleForm(true);
  };

  const handleEditRule = (rule) => {
    setEditingRuleId(rule.id);
    setRuleForm({
      crop_type: rule.crop_type,
      soil_type: rule.soil_type,
      critical_soil_moisture: String(rule.critical_soil_moisture),
      min_soil_moisture: String(rule.min_soil_moisture),
      optimal_soil_moisture: String(rule.optimal_soil_moisture),
      max_temperature: String(rule.max_temperature),
      min_humidity: String(rule.min_humidity),
      max_humidity: String(rule.max_humidity),
      recommended_duration_mins: String(rule.recommended_duration_mins)
    });
    setShowRuleForm(true);
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    setError("");
    const payload = {
      crop_type: ruleForm.crop_type,
      soil_type: ruleForm.soil_type,
      critical_soil_moisture: parseFloat(ruleForm.critical_soil_moisture),
      min_soil_moisture: parseFloat(ruleForm.min_soil_moisture),
      optimal_soil_moisture: parseFloat(ruleForm.optimal_soil_moisture),
      max_temperature: parseFloat(ruleForm.max_temperature),
      min_humidity: parseFloat(ruleForm.min_humidity),
      max_humidity: parseFloat(ruleForm.max_humidity),
      recommended_duration_mins: parseInt(ruleForm.recommended_duration_mins, 10)
    };
    try {
      if (editingRuleId) {
        await irrigationAPI.updateRule(editingRuleId, payload);
        flashSuccess("Rule updated successfully.");
      } else {
        await irrigationAPI.createRule(payload);
        flashSuccess("New irrigation rule created.");
      }
      setShowRuleForm(false);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to save rule.");
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!window.confirm("Delete this irrigation rule?")) return;
    try {
      await irrigationAPI.deleteRule(ruleId);
      flashSuccess("Rule removed.");
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to delete rule.");
    }
  };

  const handleAcknowledgeAlert = async (alertId) => {
    try {
      await alertsAPI.acknowledge(alertId);
      flashSuccess("Alert acknowledged.");
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to acknowledge alert.");
    }
  };

  const getStressClass = (level) => {
    if (level === "Severe Stress") return "badge-critical";
    if (level === "Moderate Stress") return "badge-detected";
    return "badge-healthy";
  };

  const getIrrigationClass = (statusText) => {
    if (statusText === "Irrigation Required") return "badge-critical";
    if (statusText === "Monitor Moisture") return "badge-detected";
    return "badge-healthy";
  };

  return (
    <div className="smart-page-view">
      <div className="view-header-row">
        <div>
          <h2>Irrigation Recommendations &amp; Environmental Alerts</h2>
          <p>Rule-based irrigation decisions, crop water-stress detection, and configurable threshold management.</p>
        </div>

        <button type="button" className="btn-outline-sm" onClick={loadData}>
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {success && (
        <div className="alert-banner alert-success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="alert-banner alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Rule Evaluation Simulator / Trigger Box */}
      <div className="smart-card">
        <div className="card-header-row">
          <div>
            <h3>Run Irrigation &amp; Water-Stress Evaluation</h3>
            <p className="card-subtitle">Evaluate a plot using its latest sensor reading or test custom moisture, temperature, and humidity inputs.</p>
          </div>
        </div>

        {plots.length === 0 ? (
          <div className="empty-plots-strip">
            <span>You need at least one farm plot before evaluating irrigation rules.</span>
            <Link to="/farms" className="btn-action-primary">Register Farm &amp; Plot</Link>
          </div>
        ) : (
          <div className="eval-controls-box">
            <div className="eval-row">
              <div className="form-group">
                <label>Select Plot</label>
                <select
                  value={selectedPlotId}
                  onChange={(e) => setSelectedPlotId(e.target.value)}
                >
                  {plots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.crop_type} ({p.soil_type})
                    </option>
                  ))}
                </select>
              </div>

              <label className="toggle-label" style={{ alignSelf: "flex-end", paddingBottom: "10px" }}>
                <input
                  type="checkbox"
                  checked={testInputs.use_custom}
                  onChange={(e) => setTestInputs({ ...testInputs, use_custom: e.target.checked })}
                />
                <span>Use Manual Test Sensor Inputs</span>
              </label>

              <button
                type="button"
                className="btn-action-primary"
                style={{ alignSelf: "flex-end" }}
                onClick={handleEvaluatePlot}
                disabled={evaluating}
              >
                <Play size={15} />
                <span>{evaluating ? "Evaluating..." : "Evaluate Irrigation Rule"}</span>
              </button>
            </div>

            {testInputs.use_custom && (
              <div className="smart-form-grid" style={{ marginTop: "14px" }}>
                <div className="form-group">
                  <label>Soil Moisture (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={testInputs.soil_moisture}
                    onChange={(e) => setTestInputs({ ...testInputs, soil_moisture: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Temperature (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={testInputs.temperature}
                    onChange={(e) => setTestInputs({ ...testInputs, temperature: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Relative Humidity (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={testInputs.humidity}
                    onChange={(e) => setTestInputs({ ...testInputs, humidity: e.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Latest Recommendation Display Card */}
        {latestEval && (
          <div className="recommendation-highlight-box">
            <div className="rec-top-row">
              <div>
                <span className="rec-plot-label">
                  Plot: <strong>{latestEval.plot_name || `Plot #${latestEval.plot_id}`}</strong> • {latestEval.crop_type} ({latestEval.soil_type} soil)
                </span>
                <div className="rec-badges-row">
                  <span className={`status-badge ${getIrrigationClass(latestEval.irrigation_status)}`}>
                    <Droplets size={13} /> {latestEval.irrigation_status}
                  </span>
                  <span className={`status-badge ${getStressClass(latestEval.water_stress_level)}`}>
                    <ShieldAlert size={13} /> Water Stress: {latestEval.water_stress_level}
                  </span>
                </div>
              </div>

              <div className="rec-metrics-chips">
                <span><Droplets size={14} color="#16a34a" /> Moisture: <strong>{latestEval.soil_moisture != null ? `${latestEval.soil_moisture}%` : "--"}</strong></span>
                <span><Thermometer size={14} color="#d97706" /> Temp: <strong>{latestEval.temperature != null ? `${latestEval.temperature}°C` : "--"}</strong></span>
                <span><Wind size={14} color="#2563eb" /> Humidity: <strong>{latestEval.humidity != null ? `${latestEval.humidity}%` : "--"}</strong></span>
              </div>
            </div>

            <div className="rec-body">
              <p><strong>Reason:</strong> {latestEval.reason}</p>
              <p><strong>Recommendation:</strong> {latestEval.recommendation_text}</p>
            </div>
          </div>
        )}
      </div>

      {/* Environmental Alerts Center */}
      <div className="smart-card">
        <div className="card-header-row">
          <div>
            <h3>Environmental &amp; Water-Stress Alerts</h3>
            <p className="card-subtitle">Abnormal condition alerts with automatic 15-minute cooldown deduplication.</p>
          </div>
          <div className="filter-pills">
            <button
              type="button"
              className={`btn-pill ${alertFilter === "active" ? "active" : ""}`}
              onClick={() => setAlertFilter("active")}
            >
              Active Only
            </button>
            <button
              type="button"
              className={`btn-pill ${alertFilter === "all" ? "active" : ""}`}
              onClick={() => setAlertFilter("all")}
            >
              All Alerts
            </button>
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="empty-plots-strip">
            <CheckCircle2 size={18} color="#16a34a" />
            <span>No {alertFilter === "active" ? "unacknowledged" : ""} environmental alerts right now.</span>
          </div>
        ) : (
          <div className="alerts-stack">
            {alerts.map((al) => (
              <div key={al.id} className={`alert-item-card ${al.severity === "critical" ? "alert-sev-critical" : "alert-sev-warning"} ${al.acknowledged ? "alert-acked" : ""}`}>
                <div className="alert-item-main">
                  <div className="alert-item-header">
                    <span className={`status-badge ${al.severity === "critical" ? "badge-critical" : "badge-detected"}`}>
                      {al.severity.toUpperCase()}
                    </span>
                    <strong>{al.alert_type}</strong>
                    <span className="text-muted">• {al.plot_name}{al.farm_name ? ` (${al.farm_name})` : ""}</span>
                  </div>
                  <p className="alert-msg">{al.message}</p>
                  <p className="alert-action"><strong>Action:</strong> {al.recommended_action}</p>
                  <small className="text-muted">
                    Reading: {al.current_value}{al.unit} (Threshold: {al.threshold_value}{al.unit}) • {new Date(al.created_at).toLocaleString()}
                  </small>
                </div>

                <div>
                  {al.acknowledged ? (
                    <span className="status-badge badge-healthy">
                      <Check size={13} /> Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => handleAcknowledgeAlert(al.id)}
                    >
                      <Check size={14} />
                      <span>Acknowledge</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Configurable Irrigation Rules */}
      <div className="smart-card">
        <div className="card-header-row">
          <div>
            <h3><Sliders size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />Configurable Crop &amp; Soil Rules</h3>
            <p className="card-subtitle">Default demonstration thresholds can be tuned per crop and soil type without changing code.</p>
          </div>
          <button type="button" className="btn-action-primary" onClick={handleOpenNewRule}>
            <Plus size={15} />
            <span>Add Custom Rule</span>
          </button>
        </div>

        {showRuleForm && (
          <form onSubmit={handleSaveRule} className="smart-form-grid rule-editor-box">
            <div className="form-group">
              <label>Crop Type</label>
              <select value={ruleForm.crop_type} onChange={(e) => setRuleForm({ ...ruleForm, crop_type: e.target.value })}>
                <option value="Tomato">Tomato</option>
                <option value="Potato">Potato</option>
                <option value="Pepper">Pepper</option>
              </select>
            </div>
            <div className="form-group">
              <label>Soil Type</label>
              <select value={ruleForm.soil_type} onChange={(e) => setRuleForm({ ...ruleForm, soil_type: e.target.value })}>
                <option value="Any">Any Soil</option>
                <option value="Loam">Loam</option>
                <option value="Sandy">Sandy</option>
                <option value="Clay">Clay</option>
                <option value="Red Soil">Red Soil</option>
              </select>
            </div>
            <div className="form-group">
              <label>Critical Moisture (% Severe Stress)</label>
              <input type="number" step="0.5" value={ruleForm.critical_soil_moisture} onChange={(e) => setRuleForm({ ...ruleForm, critical_soil_moisture: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Min Moisture (% Irrigation Trigger)</label>
              <input type="number" step="0.5" value={ruleForm.min_soil_moisture} onChange={(e) => setRuleForm({ ...ruleForm, min_soil_moisture: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Optimal Upper Moisture (%)</label>
              <input type="number" step="0.5" value={ruleForm.optimal_soil_moisture} onChange={(e) => setRuleForm({ ...ruleForm, optimal_soil_moisture: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Max Temp Warning (°C)</label>
              <input type="number" step="0.5" value={ruleForm.max_temperature} onChange={(e) => setRuleForm({ ...ruleForm, max_temperature: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Min Humidity Warning (%)</label>
              <input type="number" step="0.5" value={ruleForm.min_humidity} onChange={(e) => setRuleForm({ ...ruleForm, min_humidity: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Recommended Duration (mins)</label>
              <input type="number" min="5" max="300" value={ruleForm.recommended_duration_mins} onChange={(e) => setRuleForm({ ...ruleForm, recommended_duration_mins: e.target.value })} required />
            </div>
            <div className="form-actions-span" style={{ display: "flex", gap: "10px" }}>
              <button type="submit" className="btn-action-primary">
                {editingRuleId ? "Save Rule Changes" : "Create Rule"}
              </button>
              <button type="button" className="btn-text-cancel" onClick={() => setShowRuleForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="table-responsive">
          <table className="recent-table">
            <thead>
              <tr>
                <th>Crop</th>
                <th>Soil Type</th>
                <th>Severe Stress (&lt;)</th>
                <th>Irrigate Below (&lt;)</th>
                <th>Optimal (&gt;)</th>
                <th>Max Temp</th>
                <th>Min RH</th>
                <th>Duration</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.crop_type}</strong></td>
                  <td>{r.soil_type}</td>
                  <td className="text-red">{r.critical_soil_moisture}%</td>
                  <td className="text-amber">{r.min_soil_moisture}%</td>
                  <td className="text-green">{r.optimal_soil_moisture}%</td>
                  <td>{r.max_temperature}°C</td>
                  <td>{r.min_humidity}%</td>
                  <td>{r.recommended_duration_mins} min</td>
                  <td>
                    <div className="table-actions-cell">
                      <button type="button" className="btn-table-view" onClick={() => handleEditRule(r)}>Edit</button>
                      <button type="button" className="btn-table-del" onClick={() => handleDeleteRule(r.id)} title="Delete rule">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recommendation History Table */}
      <div className="smart-card">
        <div className="card-header-row">
          <div>
            <h3>Recent Irrigation &amp; Water-Stress History</h3>
            <p className="card-subtitle">Chronological log of rule evaluations across your plots.</p>
          </div>
        </div>
        {loading ? (
          <p>Loading recommendations...</p>
        ) : recommendations.length === 0 ? (
          <p className="text-muted">No evaluations recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="recent-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Plot</th>
                  <th>Crop</th>
                  <th>Moisture / Temp / RH</th>
                  <th>Irrigation Status</th>
                  <th>Water Stress</th>
                  <th>Recommendation</th>
                </tr>
              </thead>
              <tbody>
                {recommendations.map((rec) => (
                  <tr key={rec.id}>
                    <td className="text-muted">{rec.created_at ? new Date(rec.created_at).toLocaleString() : "--"}</td>
                    <td><strong>{rec.plot_name}</strong></td>
                    <td>{rec.crop_type}</td>
                    <td>
                      {rec.soil_moisture != null ? `${rec.soil_moisture}%` : "--"} /{" "}
                      {rec.temperature != null ? `${rec.temperature}°C` : "--"} /{" "}
                      {rec.humidity != null ? `${rec.humidity}%` : "--"}
                    </td>
                    <td><span className={`status-badge ${getIrrigationClass(rec.irrigation_status)}`}>{rec.irrigation_status}</span></td>
                    <td><span className={`status-badge ${getStressClass(rec.water_stress_level)}`}>{rec.water_stress_level}</span></td>
                    <td style={{ maxWidth: 280, fontSize: 13 }}>{rec.recommendation_text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
