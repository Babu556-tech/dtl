import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

// Create SVG-based custom Leaflet icons
function createCustomIcon(status, isUser = false) {
  if (isUser) {
    return L.divIcon({
      className: 'user-pin',
      html: `
        <div style="
          width: 22px;
          height: 22px;
          background: #0284c7;
          border: 3px solid white;
          border-radius: 50%;
          box-shadow: 0 0 12px rgba(2, 132, 199, 0.65);
        "></div>
      `,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      popupAnchor: [0, -12]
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
        <span style="transform: rotate(45deg); font-size: 14px; font-weight: bold;">+</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
  });
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function PickerClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      if (onPick) onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    }
  });
  return null;
}

function MapUpdater({ center, facilities = [], selectedFacility, userLocation, showRoute, pickerMode, pickedLocation }) {
  const map = useMap();

  useEffect(() => {
    if (pickerMode && pickedLocation?.lat && pickedLocation?.lng) {
      map.panTo([pickedLocation.lat, pickedLocation.lng], { animate: true });
      return;
    }

    const validCoords = [];
    facilities.forEach((item) => {
      const fac = item.facility || item;
      if (fac.latitude && fac.longitude) {
        validCoords.push([fac.latitude, fac.longitude]);
      }
    });

    if (showRoute && userLocation?.latitude && userLocation?.longitude && validCoords.length > 0) {
      const bounds = L.latLngBounds([[userLocation.latitude, userLocation.longitude], ...validCoords]);
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
      return;
    }

    if (selectedFacility) {
      const fac = selectedFacility.facility || selectedFacility;
      if (fac.latitude && fac.longitude) {
        map.flyTo([fac.latitude, fac.longitude], 15, { duration: 0.7 });
        return;
      }
    }

    if (validCoords.length === 1) {
      map.flyTo(validCoords[0], 15, { duration: 0.7 });
    } else if (validCoords.length > 1) {
      const bounds = L.latLngBounds(validCoords);
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
    } else if (center && center[0] && center[1]) {
      map.flyTo(center, 14, { duration: 0.7 });
    }
  }, [center, facilities, selectedFacility, userLocation, showRoute, pickerMode, pickedLocation, map]);

  return null;
}

export default function MapComponent({
  userLocation = null,
  facilities = [],
  selectedFacility = null,
  onSelectFacility = undefined,
  showRoute = false,
  pickerMode = false,
  pickedLocation = null,
  onPickLocation = undefined,
  height = '380px'
}) {
  const firstFac = selectedFacility?.facility || selectedFacility || (facilities.length > 0 ? (facilities[0].facility || facilities[0]) : null);
  const initialCenter = pickerMode && pickedLocation?.lat && pickedLocation?.lng
    ? [pickedLocation.lat, pickedLocation.lng]
    : (firstFac && firstFac.latitude && firstFac.longitude)
      ? [firstFac.latitude, firstFac.longitude]
      : (userLocation?.latitude && userLocation?.longitude
        ? [userLocation.latitude, userLocation.longitude]
        : [12.9298, 77.5838]);

  const routeTarget = showRoute && firstFac && firstFac.latitude && firstFac.longitude ? firstFac : null;
  const routeDistanceKm =
    routeTarget && userLocation?.latitude && userLocation?.longitude
      ? haversineKm(userLocation.latitude, userLocation.longitude, routeTarget.latitude, routeTarget.longitude).toFixed(1)
      : null;

  return (
    <div style={{ width: '100%', height, minHeight: height, borderRadius: '14px', overflow: 'hidden', border: '1px solid #cbd5e1', position: 'relative' }}>
      <MapContainer
        center={initialCenter}
        zoom={pickerMode ? 14 : 14}
        scrollWheelZoom={pickerMode}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapUpdater
          center={initialCenter}
          facilities={facilities}
          selectedFacility={selectedFacility}
          userLocation={userLocation}
          showRoute={showRoute}
          pickerMode={pickerMode}
          pickedLocation={pickedLocation}
        />

        {pickerMode && <PickerClickHandler onPick={onPickLocation} />}

        {/* Picker draggable marker */}
        {pickerMode && pickedLocation?.lat && pickedLocation?.lng && (
          <Marker
            position={[pickedLocation.lat, pickedLocation.lng]}
            icon={createCustomIcon(null, true)}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const pos = e.target.getLatLng();
                if (onPickLocation) onPickLocation({ lat: pos.lat, lng: pos.lng });
              }
            }}
          >
            <Popup>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                Selected location ({pickedLocation.lat.toFixed(4)}, {pickedLocation.lng.toFixed(4)})
              </div>
              <div style={{ fontSize: '11px', color: '#475569' }}>Drag pin or click anywhere on map</div>
            </Popup>
          </Marker>
        )}

        {/* User current area marker (non-picker mode) */}
        {!pickerMode && userLocation?.latitude && userLocation?.longitude && (
          <Marker
            position={[userLocation.latitude, userLocation.longitude]}
            icon={createCustomIcon(null, true)}
          >
            <Popup>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>Your selected area</div>
              {routeDistanceKm !== null && routeTarget && (
                <div style={{ fontSize: '11px', color: '#0f766e', fontWeight: 600 }}>
                  ~{routeDistanceKm} km straight-line to {routeTarget.name}
                </div>
              )}
            </Popup>
          </Marker>
        )}

        {/* Route Path Line between user area and target pharmacy */}
        {!pickerMode && showRoute && routeTarget && userLocation?.latitude && userLocation?.longitude && (
          <Polyline
            positions={[
              [userLocation.latitude, userLocation.longitude],
              [routeTarget.latitude, routeTarget.longitude]
            ]}
            pathOptions={{ color: '#0f766e', weight: 4, dashArray: '8 8' }}
          />
        )}

        {/* Facility Markers */}
        {!pickerMode && facilities.map((item, idx) => {
          const fac = item.facility || item;
          if (!fac.latitude || !fac.longitude) return null;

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

                  <div style={{ display: 'flex', gap: '6px', marginTop: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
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
                    {onSelectFacility && (
                      <button
                        type="button"
                        onClick={() => onSelectFacility(item)}
                        style={{
                          fontSize: '11px',
                          background: '#0f766e',
                          color: '#ffffff',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: 'none',
                          cursor: 'pointer',
                          fontWeight: 700
                        }}
                      >
                        Show path on map
                      </button>
                    )}
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${fac.latitude},${fac.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: '11px',
                        background: '#f8fafc',
                        color: '#334155',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        textDecoration: 'none',
                        fontWeight: 600,
                        border: '1px solid #cbd5e1'
                      }}
                    >
                      Google Maps &#8599;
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
