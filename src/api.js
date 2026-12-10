const API_BASE = import.meta.env?.VITE_API_URL || "";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

export function searchFilms(query) {
  return request(`/api/films/search?q=${encodeURIComponent(query)}`);
}

export function searchLocations({ query = "", latitude, longitude } = {}) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (Number.isFinite(latitude)) params.set("lat", latitude);
  if (Number.isFinite(longitude)) params.set("lon", longitude);
  return request(`/api/locations?${params.toString()}`);
}

export function createScan(payload) {
  return request("/api/scans", { method: "POST", body: JSON.stringify(payload) });
}

export function getScan(scanId) {
  return request(`/api/scans/${encodeURIComponent(scanId)}`);
}
