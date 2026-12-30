// src/pages/MyCrops.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from '../api/client'; // API client
import "../styles/dashboard.css"; // Your existing styles
import { FALLBACK_CROP_IMAGE, getCropImageUrl } from "../utils/cropImage";
import VoiceInputButton from "../components/VoiceInputButton";

const MyCrops = () => {
  // 1. Remove hard-coded data, add loading/error states
  const [crops, setCrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingCrop, setEditingCrop] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", description: "", price: "", quantity: "", image: "" });
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("ta-IN");

  const navigate = useNavigate();
  // 2. Fetch the farmer's specific crops on component mount
  useEffect(() => {
    const fetchMyCrops = async () => {
      setLoading(true);
      setError("");
      try {
        // 3. Get the farmer's token
        const token = localStorage.getItem("farmerToken");
        if (!token) {
          setError("Not authorized. Please login as a farmer.");
          setLoading(false);
          navigate('/login');
          return;
        }

        // 4. Make the authorized GET request to the 'my-crops' endpoint
        const response = await api.get('/crops/my-crops/all', {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        setCrops(response.data.data); // Set state with the fetched crops

      } catch (err) {
        setError(err.response?.data?.message || "Failed to fetch your crops.");
      } finally {
        setLoading(false);
      }
    };

    fetchMyCrops();
  }, [navigate]);

  // 5. Update the handleDelete function to call the API
  const handleDelete = async (e, cropId) => {
    e.stopPropagation(); // Prevent navigation when clicking delete button
    if (window.confirm('Are you sure you want to delete this crop?')) {
      try {
        const token = localStorage.getItem("farmerToken");
        
        await api.delete(`/crops/${cropId}`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        // 6. Remove the crop from the state to update the UI
        setCrops(crops.filter((crop) => crop._id !== cropId));
        alert("Crop deleted successfully!");

      } catch (err) {
        alert("Failed to delete crop: " + (err.response?.data?.message || "Unknown error"));
      }
    }
  };

  const handleEdit = (e, crop) => {
    e.stopPropagation();
    setEditForm({
      name: crop.name || "",
      description: crop.description || "",
      price: crop.price || "",
      quantity: crop.quantity || "",
      image: crop.image || "",
    });
    setEditError("");
    setEditingCrop(crop);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");

    if (!editForm.name.trim() || !editForm.price || !editForm.quantity) {
      setEditError("Please fill crop name, price, and quantity.");
      return;
    }

    const token = localStorage.getItem("farmerToken");
    if (!token) {
      setEditError("Your farmer session has expired. Please log in again.");
      navigate("/login");
      return;
    }

    setSavingEdit(true);
    try {
      const response = await api.put(`/crops/${editingCrop._id}`, {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        price: editForm.price,
        quantity: editForm.quantity,
        image: editForm.image,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setCrops((currentCrops) => currentCrops.map((crop) =>
        crop._id === editingCrop._id ? response.data.data : crop
      ));
      setEditingCrop(null);
    } catch (err) {
      setEditError(err.response?.data?.message || "Failed to update crop. Please try again.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleEditImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        setEditForm((currentForm) => ({ ...currentForm, image: reader.result }));
      }
    };
    reader.onerror = () => setEditError("Failed to load the selected image.");
    reader.readAsDataURL(file);
  };

  // 7. Update handleCropClick to use the API data
  const handleCropClick = (crop) => {
    // Navigate to crop details page with the crop _id
    // We pass the crop object in 'state' to avoid a re-fetch,
    // but CropDetails.jsx can also fetch if it needs to.
    navigate(`/crop/${crop._id}`, { state: { crop: crop } });
  };

  // 8. Add Loading and Error UI states
  if (loading) {
    return (
      <div className="my-crops-container">
        <h2>My Crops</h2>
        <p className="no-crops">Loading your crops...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-crops-container">
        <h2>My Crops</h2>
        <p className="no-crops" style={{ color: 'red' }}>{error}</p>
      </div>
    );
  }

  return (
    <div className="my-crops-container">
      <h2>My Crops</h2>

      {crops.length === 0 ? (
        <p className="no-crops">No crops added yet! <span onClick={() => navigate('/add-crop')} style={{color: '#2c7a4b', cursor: 'pointer', textDecoration: 'underline'}}>Add one now.</span></p>
      ) : (
        <div className="crops-grid">
          {crops.map((crop) => (
            <div 
              key={crop._id} // Use MongoDB _id
              className="crop-card"
              onClick={() => handleCropClick(crop)}
              style={{ cursor: 'pointer' }}
            >
              <img
                src={getCropImageUrl(crop)}
                alt={crop.name}
                className="crop-image"
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_CROP_IMAGE;
                }}
              />
              <h3>{crop.name}</h3>
              <p>{crop.description}</p>
              <p>
                <strong>Price:</strong> ₹{crop.price}/kg
              </p>
              <p>
                <strong>Quantity:</strong> {crop.quantity} kg
              </p>
              {/* 9. Show the crop's approval status */}
              <p>
                <strong>Status:</strong> 
                <span 
                  className={`status-badge ${crop.status.toLowerCase()}`}
                  style={{
                    padding: '4px 8px', 
                    borderRadius: '12px', 
                    fontSize: '12px',
                    marginLeft: '8px',
                    background: crop.status === 'active' ? '#c6f6d5' : (crop.status === 'pending' ? '#fff3cd' : '#f8d7da'),
                    color: crop.status === 'active' ? '#22543d' : (crop.status === 'pending' ? '#856404' : '#721c24')
                  }}
                >
                  {crop.status}
                </span>
              </p>
              <div className="card-actions">
                <button className="edit-btn" onClick={(e) => handleEdit(e, crop)}>
                  Edit
                </button>
                <button className="delete-btn" onClick={(e) => handleDelete(e, crop._id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingCrop && (
        <div className="edit-crop-overlay">
          <section className="edit-crop-modal" role="dialog" aria-modal="true" aria-labelledby="edit-crop-title">
            <h2 id="edit-crop-title">Edit {editingCrop.name}</h2>
            {editError && <p className="edit-crop-error" role="alert">{editError}</p>}
            <form className="add-crop-form" onSubmit={handleEditSubmit}>
              <div className="voice-language-control">
                <label htmlFor="edit-crop-voice-language">Voice language</label>
                <select
                  id="edit-crop-voice-language"
                  value={voiceLanguage}
                  onChange={(e) => setVoiceLanguage(e.target.value)}
                >
                  <option value="ta-IN">Tamil</option>
                  <option value="en-IN">English (India)</option>
                </select>
              </div>
              <div className="crop-field-label">
                <label htmlFor="edit-crop-name">Crop Name <span className="required">*</span></label>
                <VoiceInputButton
                  fieldName="crop name"
                  language={voiceLanguage}
                  onTranscript={(name) => setEditForm((current) => ({ ...current, name }))}
                />
              </div>
              <input
                id="edit-crop-name"
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm((current) => ({ ...current, name: e.target.value }))}
                required
              />

              <div className="crop-field-label">
                <label htmlFor="edit-crop-description">Description</label>
                <VoiceInputButton
                  fieldName="description"
                  language={voiceLanguage}
                  onTranscript={(description) => setEditForm((current) => ({ ...current, description }))}
                />
              </div>
              <textarea
                id="edit-crop-description"
                value={editForm.description}
                onChange={(e) => setEditForm((current) => ({ ...current, description: e.target.value }))}
              />

              <div className="crop-field-label">
                <label htmlFor="edit-crop-price">Price per kg (₹) <span className="required">*</span></label>
                <VoiceInputButton
                  fieldName="price"
                  language={voiceLanguage}
                  numeric
                  onTranscript={(price) => setEditForm((current) => ({ ...current, price }))}
                />
              </div>
              <input
                id="edit-crop-price"
                type="number"
                min="0"
                step="0.01"
                value={editForm.price}
                onChange={(e) => setEditForm((current) => ({ ...current, price: e.target.value }))}
                required
              />

              <div className="crop-field-label">
                <label htmlFor="edit-crop-quantity">Quantity (kg) <span className="required">*</span></label>
                <VoiceInputButton
                  fieldName="quantity"
                  language={voiceLanguage}
                  numeric
                  onTranscript={(quantity) => setEditForm((current) => ({ ...current, quantity }))}
                />
              </div>
              <input
                id="edit-crop-quantity"
                type="number"
                min="0"
                step="0.01"
                value={editForm.quantity}
                onChange={(e) => setEditForm((current) => ({ ...current, quantity: e.target.value }))}
                required
              />

              <label htmlFor="edit-crop-image">Replace image (optional)</label>
              <input id="edit-crop-image" type="file" accept="image/*" onChange={handleEditImageUpload} />
              {editForm.image && (
                <img
                  src={editForm.image}
                  alt={`${editForm.name} preview`}
                  className="edit-crop-image-preview"
                  onError={(e) => { e.currentTarget.src = FALLBACK_CROP_IMAGE; }}
                />
              )}

              <div className="edit-crop-actions">
                <button type="button" className="edit-btn" onClick={() => setEditingCrop(null)} disabled={savingEdit}>
                  Cancel
                </button>
                <button type="submit" className="btn-submit" disabled={savingEdit}>
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default MyCrops;
