import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet,
  Printer,
  Filter,
  Droplets,
  Thermometer,
  Wind,
  AlertTriangle,
  Sprout,
  Languages
} from "lucide-react";
import { farmsAPI, reportsAPI, translationAPI } from "../services/api";

export default function ReportsPage() {
  const [farms, setFarms] = useState([]);
  const [plots, setPlots] = useState([]);
  const [filters, setFilters] = useState({
    farmId: "",
    plotId: "",
    startDate: "",
    endDate: ""
  });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("en");
  const [translatedNotes, setTranslatedNotes] = useState(null);
  const [translating, setTranslating] = useState(false);

  const loadInitial = async () => {
    try {
      const [farmsData, plotsData] = await Promise.all([
        farmsAPI.list(),
        farmsAPI.listAllPlots()
      ]);
      setFarms(farmsData);
      setPlots(plotsData);
    } catch (err) {
      console.error("Failed loading filter options:", err);
    }
  };

  const fetchReport = async (overrideFilters = filters) => {
    try {
      setLoading(true);
      setError("");
      const data = await reportsAPI.getSummary({
        farmId: overrideFilters.farmId || null,
        plotId: overrideFilters.plotId || null,
        startDate: overrideFilters.startDate || null,
        endDate: overrideFilters.endDate || null
      });
      setReport(data);
      setTranslatedNotes(null);
      setLanguage("en");
    } catch (err) {
      setError(err.message || "Failed to generate report.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitial();
    fetchReport();
  }, []);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    fetchReport(filters);
  };

  const handleDownloadCSV = async () => {
    try {
      setExporting(true);
      await reportsAPI.downloadCSV({
        farmId: filters.farmId || null,
        plotId: filters.plotId || null,
        startDate: filters.startDate || null,
        endDate: filters.endDate || null
      });
    } catch (err) {
      setError(err.message || "CSV download failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleTranslateToggle = async (targetLang) => {
    setLanguage(targetLang);
    if (targetLang === "en" || !report) {
      setTranslatedNotes(null);
      return;
    }
    try {
      setTranslating(true);
      const topRecs = (report.recommendations || []).slice(0, 5).map(
        (r) => `${r.plot_name} (${r.crop_type}): ${r.irrigation_status} - ${r.recommendation_text}`
      );
      const res = await translationAPI.translateReport(
        {
          title: "Smart Agriculture Crop & Irrigation Summary Report",
          highlights: topRecs.length > 0 ? topRecs : ["No irrigation recommendations recorded yet."]
        },
        "ta"
      );
      setTranslatedNotes(res.report);
    } catch (err) {
      setError("Tamil translation failed: " + (err.message || "Error"));
      setLanguage("en");
    } finally {
      setTranslating(false);
    }
  };

  const visiblePlots = filters.farmId
    ? plots.filter((p) => String(p.farm_id) === String(filters.farmId))
    : plots;

  return (
    <div className="smart-page-view print-report-root">
      <div className="view-header-row no-print">
        <div>
          <h2>Crop &amp; Irrigation Reports</h2>
          <p>Aggregated soil moisture, climate averages, water-stress events, irrigation logs, and disease scans.</p>
        </div>

        <div className="report-actions-row">
          <button
            type="button"
            className="btn-outline-sm"
            onClick={() => handleTranslateToggle(language === "en" ? "ta" : "en")}
            disabled={translating || !report}
          >
            <Languages size={15} />
            <span>{translating ? "Translating..." : language === "en" ? "Translate Summary (Tamil)" : "Show English"}</span>
          </button>

          <button
            type="button"
            className="btn-outline-sm"
            onClick={handleDownloadCSV}
            disabled={exporting || !report}
          >
            <FileSpreadsheet size={15} />
            <span>{exporting ? "Exporting..." : "Download CSV"}</span>
          </button>

          <button
            type="button"
            className="btn-action-primary"
            onClick={() => window.print()}
            disabled={!report}
          >
            <Printer size={15} />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <form className="smart-card filter-bar-card no-print" onSubmit={handleApplyFilters}>
        <div className="smart-form-grid">
          <div className="form-group">
            <label>Farm</label>
            <select
              value={filters.farmId}
              onChange={(e) => setFilters({ ...filters, farmId: e.target.value, plotId: "" })}
            >
              <option value="">All Farms</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Plot</label>
            <select
              value={filters.plotId}
              onChange={(e) => setFilters({ ...filters, plotId: e.target.value })}
            >
              <option value="">All Plots</option>
              {visiblePlots.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.crop_type})</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>End Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </div>
        </div>

        <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="btn-action-primary">
            <Filter size={15} />
            <span>Generate Report</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="alert-banner alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="loading-placeholder">
          <div className="spinner" />
          <p>Compiling crop and irrigation report...</p>
        </div>
      ) : report && (
        <>
          {/* Print Header */}
          <div className="print-only-header">
            <h1>Smart Agriculture Crop &amp; Irrigation Report</h1>
            <p>Generated: {new Date(report.generated_at).toLocaleString()}</p>
          </div>

          {translatedNotes && (
            <div className="smart-card form-card-highlight">
              <h3>{translatedNotes.title}</h3>
              <ul className="checklist" style={{ marginTop: 10 }}>
                {(translatedNotes.highlights || []).map((item, idx) => (
                  <li key={idx}>
                    <span className="bullet-indicator" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Environmental Averages & Event Counts */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-icon-box bg-green-100">
                <Droplets size={22} color="#16a34a" />
              </div>
              <div className="metric-details">
                <span className="metric-label">Avg Soil Moisture</span>
                <strong className="metric-value">
                  {report.metrics.avg_soil_moisture != null ? `${report.metrics.avg_soil_moisture}%` : "--"}
                </strong>
                <small className="metric-sub">Across {report.metrics.total_readings} readings</small>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon-box bg-amber-100">
                <Thermometer size={22} color="#d97706" />
              </div>
              <div className="metric-details">
                <span className="metric-label">Avg Temperature</span>
                <strong className="metric-value">
                  {report.metrics.avg_temperature != null ? `${report.metrics.avg_temperature}°C` : "--"}
                </strong>
                <small className="metric-sub">Mean recorded temperature</small>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon-box bg-blue-100">
                <Wind size={22} color="#2563eb" />
              </div>
              <div className="metric-details">
                <span className="metric-label">Avg Humidity</span>
                <strong className="metric-value">
                  {report.metrics.avg_humidity != null ? `${report.metrics.avg_humidity}%` : "--"}
                </strong>
                <small className="metric-sub">Mean relative humidity</small>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon-box bg-purple-100">
                <AlertTriangle size={22} color="#dc2626" />
              </div>
              <div className="metric-details">
                <span className="metric-label">Stress &amp; Alert Events</span>
                <strong className="metric-value">
                  {report.metrics.water_stress_events_count} / {report.metrics.alerts_count}
                </strong>
                <small className="metric-sub">Water-stress / Environmental alerts</small>
              </div>
            </div>
          </div>

          {/* Registered Farms & Plots */}
          <div className="smart-card">
            <h3><Sprout size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />Farm &amp; Plot Cultivation Details</h3>
            {report.plots.length === 0 ? (
              <p className="text-muted" style={{ marginTop: 8 }}>No plots match the selected filters.</p>
            ) : (
              <div className="table-responsive" style={{ marginTop: 12 }}>
                <table className="recent-table">
                  <thead>
                    <tr>
                      <th>Plot</th>
                      <th>Farm</th>
                      <th>Crop</th>
                      <th>Stage</th>
                      <th>Soil Type</th>
                      <th>Cultivation Date</th>
                      <th>Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.plots.map((p) => (
                      <tr key={p.id}>
                        <td><strong>{p.name}</strong></td>
                        <td>{p.farm_name}</td>
                        <td>{p.crop_type}</td>
                        <td>{p.growth_stage}</td>
                        <td>{p.soil_type}</td>
                        <td>{p.cultivation_date || "--"}</td>
                        <td>{p.irrigation_method}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Irrigation Recommendations & Water Stress */}
          <div className="smart-card">
            <h3>Irrigation Recommendations &amp; Water-Stress Events</h3>
            {report.recommendations.length === 0 ? (
              <p className="text-muted" style={{ marginTop: 8 }}>No irrigation evaluations recorded in this range.</p>
            ) : (
              <div className="table-responsive" style={{ marginTop: 12 }}>
                <table className="recent-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Plot / Crop</th>
                      <th>Moisture</th>
                      <th>Temp / RH</th>
                      <th>Irrigation Status</th>
                      <th>Water Stress</th>
                      <th>Recommendation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.recommendations.map((r) => (
                      <tr key={r.id}>
                        <td className="text-muted">{r.created_at ? new Date(r.created_at).toLocaleString() : "--"}</td>
                        <td><strong>{r.plot_name}</strong> ({r.crop_type})</td>
                        <td>{r.soil_moisture != null ? `${r.soil_moisture}%` : "--"}</td>
                        <td>{r.temperature ?? "--"}°C / {r.humidity ?? "--"}%</td>
                        <td><strong>{r.irrigation_status}</strong></td>
                        <td>{r.water_stress_level}</td>
                        <td style={{ maxWidth: 280 }}>{r.recommendation_text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Environmental Alerts */}
          <div className="smart-card">
            <h3>Environmental Alerts Log</h3>
            {report.alerts.length === 0 ? (
              <p className="text-muted" style={{ marginTop: 8 }}>No alerts recorded in this range.</p>
            ) : (
              <div className="table-responsive" style={{ marginTop: 12 }}>
                <table className="recent-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Plot</th>
                      <th>Alert Type</th>
                      <th>Severity</th>
                      <th>Value / Threshold</th>
                      <th>Status</th>
                      <th>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.alerts.map((a) => (
                      <tr key={a.id}>
                        <td className="text-muted">{a.created_at ? new Date(a.created_at).toLocaleString() : "--"}</td>
                        <td>{a.plot_name}</td>
                        <td><strong>{a.alert_type}</strong></td>
                        <td>{a.severity.toUpperCase()}</td>
                        <td>{a.current_value}{a.unit} / {a.threshold_value}{a.unit}</td>
                        <td>{a.acknowledged ? "Acknowledged" : "Active"}</td>
                        <td>{a.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
