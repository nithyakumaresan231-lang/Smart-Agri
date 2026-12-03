import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Plus,
  Trash2,
  Edit3,
  Sprout,
  Droplets,
  Cpu,
  CheckCircle2,
  AlertCircle,
  Layers,
  Calendar,
  ArrowRight
} from "lucide-react";
import { farmsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";

const SOIL_TYPES = ["Loam", "Sandy", "Clay", "Silt", "Red Soil", "Black Cotton"];
const CROP_TYPES = ["Tomato", "Potato", "Pepper"];
const GROWTH_STAGES = ["Seedling", "Vegetative", "Flowering", "Fruiting", "Maturity"];
const IRRIGATION_METHODS = ["Drip", "Sprinkler", "Furrow", "Manual"];

export default function FarmsPage() {
  const { user } = useAuth();
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Farm Form State
  const [showFarmForm, setShowFarmForm] = useState(false);
  const [editingFarmId, setEditingFarmId] = useState(null);
  const [farmForm, setFarmForm] = useState({
    name: "",
    location: "",
    total_area: "2.5",
    area_unit: "acres",
    owner_name: "",
    notes: ""
  });

  // Plot Form State
  const [activeFarmForPlot, setActiveFarmForPlot] = useState(null);
  const [editingPlotId, setEditingPlotId] = useState(null);
  const [plotForm, setPlotForm] = useState({
    name: "",
    area: "0.5",
    soil_type: "Loam",
    crop_type: "Tomato",
    growth_stage: "Vegetative",
    cultivation_date: new Date().toISOString().slice(0, 10),
    irrigation_method: "Drip",
    sensor_mode: "simulated"
  });

  const loadFarms = async () => {
    try {
      setLoading(true);
      const data = await farmsAPI.list();
      setFarms(data);
    } catch (err) {
      setError(err.message || "Failed to load farms.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFarms();
  }, []);

  const flashSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 3500);
  };

  const handleOpenNewFarm = () => {
    setEditingFarmId(null);
    setFarmForm({
      name: "",
      location: user?.location || "",
      total_area: "2.5",
      area_unit: "acres",
      owner_name: user?.name || "",
      notes: ""
    });
    setShowFarmForm(true);
  };

  const handleEditFarm = (farm) => {
    setEditingFarmId(farm.id);
    setFarmForm({
      name: farm.name,
      location: farm.location,
      total_area: String(farm.total_area),
      area_unit: farm.area_unit || "acres",
      owner_name: farm.owner_name || "",
      notes: farm.notes || ""
    });
    setShowFarmForm(true);
  };

  const handleSaveFarm = async (e) => {
    e.preventDefault();
    setError("");
    const payload = {
      ...farmForm,
      total_area: parseFloat(farmForm.total_area) || 1.0
    };
    try {
      if (editingFarmId) {
        await farmsAPI.update(editingFarmId, payload);
        flashSuccess("Farm updated successfully.");
      } else {
        await farmsAPI.create(payload);
        flashSuccess("New farm registered successfully.");
      }
      setShowFarmForm(false);
      await loadFarms();
    } catch (err) {
      setError(err.message || "Failed to save farm.");
    }
  };

  const handleDeleteFarm = async (farmId) => {
    if (!window.confirm("Delete this farm and all its registered plots?")) return;
    try {
      await farmsAPI.delete(farmId);
      flashSuccess("Farm deleted.");
      await loadFarms();
    } catch (err) {
      setError(err.message || "Failed to delete farm.");
    }
  };

  const handleOpenNewPlot = (farmId) => {
    setEditingPlotId(null);
    setActiveFarmForPlot(farmId);
    setPlotForm({
      name: "",
      area: "0.5",
      soil_type: "Loam",
      crop_type: "Tomato",
      growth_stage: "Vegetative",
      cultivation_date: new Date().toISOString().slice(0, 10),
      irrigation_method: "Drip",
      sensor_mode: "simulated"
    });
  };

  const handleEditPlot = (plot) => {
    setEditingPlotId(plot.id);
    setActiveFarmForPlot(plot.farm_id);
    setPlotForm({
      name: plot.name,
      area: String(plot.area),
      soil_type: plot.soil_type,
      crop_type: plot.crop_type,
      growth_stage: plot.growth_stage,
      cultivation_date: plot.cultivation_date || "",
      irrigation_method: plot.irrigation_method || "Drip",
      sensor_mode: plot.sensor_mode || "simulated"
    });
  };

  const handleSavePlot = async (e) => {
    e.preventDefault();
    setError("");
    const payload = {
      ...plotForm,
      area: parseFloat(plotForm.area) || 0.5
    };
    try {
      if (editingPlotId) {
        await farmsAPI.updatePlot(editingPlotId, payload);
        flashSuccess("Plot updated successfully.");
      } else {
        await farmsAPI.createPlot(activeFarmForPlot, payload);
        flashSuccess("Plot registered successfully.");
      }
      setActiveFarmForPlot(null);
      setEditingPlotId(null);
      await loadFarms();
    } catch (err) {
      setError(err.message || "Failed to save plot.");
    }
  };

  const handleDeletePlot = async (plotId) => {
    if (!window.confirm("Delete this plot and its sensor/irrigation logs?")) return;
    try {
      await farmsAPI.deletePlot(plotId);
      flashSuccess("Plot deleted.");
      await loadFarms();
    } catch (err) {
      setError(err.message || "Failed to delete plot.");
    }
  };

  return (
    <div className="smart-page-view">
      <div className="view-header-row">
        <div>
          <h2>Farms &amp; Agricultural Plots</h2>
          <p>Register farms, manage field plots, crop varieties, soil types, and sensor operating modes.</p>
        </div>

        <button type="button" className="btn-action-primary" onClick={handleOpenNewFarm}>
          <Plus size={16} />
          <span>Register Farm</span>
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
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Farm Create / Edit Form */}
      {showFarmForm && (
        <div className="smart-card form-card-highlight">
          <div className="card-header-row">
            <h3>{editingFarmId ? "Edit Farm Details" : "Register New Farm"}</h3>
            <button type="button" className="btn-text-cancel" onClick={() => setShowFarmForm(false)}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSaveFarm} className="smart-form-grid">
            <div className="form-group">
              <label>Farm Name *</label>
              <input
                type="text"
                placeholder="e.g. Green Valley Polyhouse"
                value={farmForm.name}
                onChange={(e) => setFarmForm({ ...farmForm, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Location *</label>
              <input
                type="text"
                placeholder="e.g. Coimbatore, Tamil Nadu"
                value={farmForm.location}
                onChange={(e) => setFarmForm({ ...farmForm, location: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Total Area *</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={farmForm.total_area}
                onChange={(e) => setFarmForm({ ...farmForm, total_area: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Area Unit</label>
              <select
                value={farmForm.area_unit}
                onChange={(e) => setFarmForm({ ...farmForm, area_unit: e.target.value })}
              >
                <option value="acres">Acres</option>
                <option value="hectares">Hectares</option>
                <option value="sq_meters">Sq. Meters</option>
              </select>
            </div>

            <div className="form-group">
              <label>Owner Name</label>
              <input
                type="text"
                placeholder="Farmer / Owner name"
                value={farmForm.owner_name}
                onChange={(e) => setFarmForm({ ...farmForm, owner_name: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Notes</label>
              <input
                type="text"
                placeholder="Optional water source or greenhouse notes"
                value={farmForm.notes}
                onChange={(e) => setFarmForm({ ...farmForm, notes: e.target.value })}
              />
            </div>

            <div className="form-actions-span">
              <button type="submit" className="btn-action-primary">
                {editingFarmId ? "Update Farm" : "Save Farm"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Plot Create / Edit Modal Panel */}
      {activeFarmForPlot !== null && (
        <div className="smart-card form-card-highlight">
          <div className="card-header-row">
            <h3>{editingPlotId ? "Edit Plot & Crop Details" : "Add Agricultural Plot"}</h3>
            <button
              type="button"
              className="btn-text-cancel"
              onClick={() => {
                setActiveFarmForPlot(null);
                setEditingPlotId(null);
              }}
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSavePlot} className="smart-form-grid">
            <div className="form-group">
              <label>Plot Name / ID *</label>
              <input
                type="text"
                placeholder="e.g. Tomato Plot 1"
                value={plotForm.name}
                onChange={(e) => setPlotForm({ ...plotForm, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Plot Area (acres / unit) *</label>
              <input
                type="number"
                step="0.05"
                min="0.05"
                value={plotForm.area}
                onChange={(e) => setPlotForm({ ...plotForm, area: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label>Crop Type *</label>
              <select
                value={plotForm.crop_type}
                onChange={(e) => setPlotForm({ ...plotForm, crop_type: e.target.value })}
              >
                {CROP_TYPES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Soil Type *</label>
              <select
                value={plotForm.soil_type}
                onChange={(e) => setPlotForm({ ...plotForm, soil_type: e.target.value })}
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Growth Stage</label>
              <select
                value={plotForm.growth_stage}
                onChange={(e) => setPlotForm({ ...plotForm, growth_stage: e.target.value })}
              >
                {GROWTH_STAGES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Cultivation / Sowing Date</label>
              <input
                type="date"
                value={plotForm.cultivation_date}
                onChange={(e) => setPlotForm({ ...plotForm, cultivation_date: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Irrigation Method</label>
              <select
                value={plotForm.irrigation_method}
                onChange={(e) => setPlotForm({ ...plotForm, irrigation_method: e.target.value })}
              >
                {IRRIGATION_METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Telemetry Mode</label>
              <select
                value={plotForm.sensor_mode}
                onChange={(e) => setPlotForm({ ...plotForm, sensor_mode: e.target.value })}
              >
                <option value="simulated">Simulation Mode (Soil Moisture + Climate)</option>
                <option value="live">Live Sensor Mode (Gateway :5000)</option>
              </select>
            </div>

            <div className="form-actions-span">
              <button type="submit" className="btn-action-primary">
                {editingPlotId ? "Update Plot" : "Save Plot"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Farms List */}
      {loading ? (
        <div className="loading-placeholder">
          <div className="spinner" />
          <p>Loading registered farms and plots...</p>
        </div>
      ) : farms.length === 0 ? (
        <div className="empty-state-card">
          <Sprout size={46} color="#2e5b3b" />
          <h3>No farms registered yet</h3>
          <p>Register your first farm and agricultural plot to start simulating soil moisture and generating irrigation recommendations.</p>
          <button type="button" className="btn-action-primary" onClick={handleOpenNewFarm}>
            <Plus size={16} />
            <span>Register Your First Farm</span>
          </button>
        </div>
      ) : (
        <div className="farms-list-stack">
          {farms.map((farm) => (
            <div key={farm.id} className="smart-card farm-block-card">
              <div className="farm-block-header">
                <div>
                  <div className="farm-title-row">
                    <h3>{farm.name}</h3>
                    <span className="chip-badge-neutral">{farm.total_area} {farm.area_unit}</span>
                  </div>
                  <div className="farm-meta-sub">
                    <span><MapPin size={14} /> {farm.location}</span>
                    <span>Owner: <strong>{farm.owner_name || user?.name}</strong></span>
                    {farm.notes && <span>Notes: {farm.notes}</span>}
                  </div>
                </div>

                <div className="farm-action-btns">
                  <button
                    type="button"
                    className="btn-outline-sm"
                    onClick={() => handleOpenNewPlot(farm.id)}
                  >
                    <Plus size={14} />
                    <span>Add Plot</span>
                  </button>
                  <button
                    type="button"
                    className="btn-icon-sm"
                    onClick={() => handleEditFarm(farm)}
                    title="Edit farm"
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon-sm btn-danger-outline"
                    onClick={() => handleDeleteFarm(farm.id)}
                    title="Delete farm"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {/* Plots Grid inside Farm */}
              {(!farm.plots || farm.plots.length === 0) ? (
                <div className="empty-plots-strip">
                  <span>No plots added to this farm yet.</span>
                  <button
                    type="button"
                    className="btn-link-inline"
                    onClick={() => handleOpenNewPlot(farm.id)}
                  >
                    + Add Plot
                  </button>
                </div>
              ) : (
                <div className="plots-grid">
                  {farm.plots.map((plot) => (
                    <div key={plot.id} className="plot-card">
                      <div className="plot-card-top">
                        <div>
                          <h4>{plot.name}</h4>
                          <span className="plot-crop-pill">
                            <Sprout size={12} /> {plot.crop_type} ({plot.growth_stage})
                          </span>
                        </div>
                        <span className={`mode-badge ${plot.sensor_mode === "live" ? "mode-live" : "mode-sim"}`}>
                          <Cpu size={12} /> {plot.sensor_mode === "live" ? "LIVE" : "SIMULATED"}
                        </span>
                      </div>

                      <div className="plot-specs-list">
                        <div><Layers size={13} /> Soil: <strong>{plot.soil_type}</strong></div>
                        <div><Droplets size={13} /> Method: <strong>{plot.irrigation_method}</strong></div>
                        <div>Area: <strong>{plot.area} {farm.area_unit}</strong></div>
                        {plot.cultivation_date && (
                          <div><Calendar size={13} /> Planted: <strong>{plot.cultivation_date}</strong></div>
                        )}
                      </div>

                      <div className="plot-card-footer">
                        <Link to={`/sensors?plotId=${plot.id}`} className="btn-plot-link">
                          <span>Monitor</span>
                          <ArrowRight size={13} />
                        </Link>
                        <div className="plot-edit-btns">
                          <button type="button" className="btn-icon-xs" onClick={() => handleEditPlot(plot)} title="Edit plot">
                            <Edit3 size={13} />
                          </button>
                          <button type="button" className="btn-icon-xs btn-danger-outline" onClick={() => handleDeletePlot(plot.id)} title="Delete plot">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
