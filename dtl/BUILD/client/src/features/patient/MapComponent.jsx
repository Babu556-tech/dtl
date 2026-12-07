import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Circle } from 'react-leaflet';
import L from 'leaflet';

// Create SVG-based custom Leaflet icons
function createCustomIcon(status, isUser = false) {
  if (isUser) {
    return L.divIcon({
      className: 'user-pin',
      html: `
        <div style="
          width: 20px;
          height: 20px;
          background: #0284c7;
          border: 3px solid white;
          border-radius: 50%;
          box-shadow: 0 0 12px rgba(2, 132, 199, 0.6);
        "></div>
      `,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
  }

  let color = '#10b981'; // in_stock
  if (status === 'low') color = '#f59e0b';
  else if (status === 'out_of_stock') color = '#ef4444';
  else if (status === 'stale') color = '#94a3b8';

  return L.divIcon({
    className: 'facility-pin',
    html: `
      <div style="
        background: ${color};
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 10px rgba(0,0,0,0.25);
        border: 2px solid white;
      ">
        <span style="transform: rotate(45deg); font-size: 14px; font-weight: bold;">🏥</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
  });
}

function MapUpdater({ center, facilities = [], selectedFacility }) {
  const map = useMap();

  useEffect(() => {
    // 1. If a specific pharmacy is selected, fly straight to its registered location
    if (selectedFacility) {
      const fac = selectedFacility.facility || selectedFacility;
      if (fac.latitude && fac.longitude) {
        map.flyTo([fac.latitude, fac.longitude], 15, { duration: 1 });
        return;
      }
    }

    // 2. If single or multiple facilities exist, focus on registered pharmacy
    const validCoords = [];
    facilities.forEach(item => {
      const fac = item.facility || item;
      if (fac.latitude && fac.longitude) {
        validCoords.push([fac.latitude, fac.longitude]);
      }
    });

    if (validCoords.length === 1) {
      // Exactly 1 registered pharmacy: zoom directly into its pin
      map.flyTo(validCoords[0], 15, { duration: 1 });
    } else if (validCoords.length > 1) {
      // Multiple pharmacies: fit bounds to encompass registered shops
      const bounds = L.latLngBounds(validCoords);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    } else if (center && center[0] && center[1]) {
      map.flyTo(center, 14, { duration: 1 });
    }
  }, [center, facilities, selectedFacility, map]);

  return null;
}

export default function MapComponent({ userLocation, facilities = [], selectedFacility, onSelectFacility }) {
  // Always prioritize registered pharmacy location as the default center
  const firstFac = selectedFacility?.facility || selectedFacility || (facilities.length > 0 ? (facilities[0].facility || facilities[0]) : null);
  const pharmacyCenter = (firstFac && firstFac.latitude && firstFac.longitude)
    ? [firstFac.latitude, firstFac.longitude]
    : (userLocation ? [userLocation.latitude, userLocation.longitude] : [12.9492666, 77.5063543]); // Default to registered Sri Omkara Pharmacy

  return (
    <div style={{ width: '100%', height: '100%', minHeight: '380px', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
      <MapContainer
        center={pharmacyCenter}
        zoom={14}
        scrollWheelZoom={false}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapUpdater
          center={pharmacyCenter}
          facilities={facilities}
          selectedFacility={selectedFacility}
        />

        {/* Facility Markers */}
        {facilities.map((item, idx) => {
          const fac = item.facility || item;
          if (!fac.latitude || !fac.longitude) return null;

          const isSelected = selectedFacility && (selectedFacility.id === fac.id || selectedFacility.facility?.id === fac.id);

          return (
            <Marker
              key={fac.id || idx}
              position={[fac.latitude, fac.longitude]}
              icon={createCustomIcon(item.freshness === 'stale' ? 'stale' : item.status)}
              eventHandlers={{
                click: () => onSelectFacility && onSelectFacility(item)
              }}
            >
              <Popup>
                <div style={{ minWidth: '180px', padding: '4px' }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>{fac.name}</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{fac.address}</div>

                  <div style={{ display: 'flex', gap: '6px', marginTop: '8px', alignItems: 'center' }}>
                    <span style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      background: item.status === 'in_stock' ? '#dcfce7' : '#fef3c7',
                      color: item.status === 'in_stock' ? '#166534' : '#92400e',
                      fontWeight: 600
                    }}>
                      {item.status ? item.status.replace('_', ' ').toUpperCase() : 'VERIFIED'}
                    </span>
                    {fac.distance_km !== undefined && (
                      <span style={{ fontSize: '11px', color: '#64748b' }}>{fac.distance_km} km away</span>
                    )}
                  </div>

                  <div style={{ marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${fac.latitude},${fac.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: '11px',
                        background: '#f0fdf4',
                        color: '#166534',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        textDecoration: 'none',
                        fontWeight: 700,
                        border: '1px solid #bbf7d0'
                      }}
                    >
                      📍 Google Maps
                    </a>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: '11px',
                        background: '#059669',
                        color: '#ffffff',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        textDecoration: 'none',
                        fontWeight: 700
                      }}
                    >
                      🧭 Directions &rarr;
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
