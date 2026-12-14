import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, AlertTriangle } from 'lucide-react';
import { SERVICE_ZONES, SERVICE_AREA_LIST, checkServiceArea, type ServiceArea } from '../lib/serviceArea';

declare global {
  interface Window { L?: any; }
}

export interface PickedJobLocation {
  latitude: number;
  longitude: number;
  area: ServiceArea;
  address: string;
}

interface MapLocationPickerProps {
  value: PickedJobLocation | null;
  onChange: (location: PickedJobLocation | null) => void;
}

// Best-effort street address lookup. Never blocks the pin: the circles decide validity.
async function lookupAddress(lat: number, lng: number): Promise<string> {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18`
    );
    if (!r.ok) return '';
    const j = await r.json();
    return j.display_name || '';
  } catch {
    return '';
  }
}

export function MapLocationPicker({ value, onChange }: MapLocationPickerProps) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [outside, setOutside] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadMap = async () => {
      if (!document.querySelector('link[data-leaflet-css]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        link.dataset.leafletCss = 'true';
        document.head.appendChild(link);
      }
      if (!window.L) {
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector('script[data-leaflet-js]') as HTMLScriptElement | null;
          if (existing) {
            existing.addEventListener('load', () => resolve(), { once: true });
            if (window.L) resolve();
            return;
          }
          const script = document.createElement('script');
          script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
          script.dataset.leafletJs = 'true';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Map library could not be loaded.'));
          document.body.appendChild(script);
        });
      }
      if (cancelled || !mapElement.current || !window.L || mapRef.current) return;
      const L = window.L;
      const map = L.map(mapElement.current).setView([9.04, 126.22], 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      // Red "restricted" overlay: whole map tinted red EXCEPT the Tandag / Tago circles.
      map.createPane('restricted');
      map.getPane('restricted').style.zIndex = 350;
      map.getPane('restricted').style.pointerEvents = 'none';
      const RestrictedLayer = L.GridLayer.extend({
        createTile(coords: any) {
          const tile = document.createElement('canvas');
          tile.width = tile.height = 256;
          const ctx = tile.getContext('2d')!;
          ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
          ctx.fillRect(0, 0, 256, 256);
          ctx.globalCompositeOperation = 'destination-out';
          ctx.fillStyle = '#000';
          const z = coords.z, ox = coords.x * 256, oy = coords.y * 256;
          SERVICE_ZONES.forEach((zn) => {
            const c = map.project([zn.lat, zn.lng], z);
            const mPerPx = (40075016.686 * Math.cos((zn.lat * Math.PI) / 180)) / (256 * Math.pow(2, z));
            ctx.beginPath();
            ctx.arc(c.x - ox, c.y - oy, (zn.km * 1000) / mPerPx, 0, Math.PI * 2);
            ctx.fill();
          });
          return tile;
        },
      });
      new RestrictedLayer({ pane: 'restricted', tileSize: 256, maxZoom: 19 }).addTo(map);

      mapRef.current = map;
      if (value) {
        markerRef.current = L.marker([value.latitude, value.longitude]).addTo(map);
        map.setView([value.latitude, value.longitude], 16);
      }

      map.on('click', async (event: any) => {
        const { lat, lng } = event.latlng;
        const area = checkServiceArea(lat, lng);
        if (!area) {
          setOutside(true);
          onChangeRef.current(null);
          return;
        }
        setOutside(false);
        if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
        else markerRef.current = L.marker([lat, lng]).addTo(map);
        setChecking(true);
        const found = await lookupAddress(lat, lng);
        setChecking(false);
        onChangeRef.current({
          latitude: lat,
          longitude: lng,
          area,
          address: found || `${area}, Surigao del Sur (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        });
      });
      setTimeout(() => map.invalidateSize(), 100);
    };
    loadMap().catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <MapPin size={16} /> Pin your workplace
        </span>
        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
          {SERVICE_AREA_LIST} only
        </span>
      </div>
      <div ref={mapElement} className="h-72 w-full rounded-xl border border-slate-300 overflow-hidden bg-slate-100 z-0" />
      <p className="text-[11px] text-slate-500">
        <span className="inline-block w-2.5 h-2.5 rounded-sm bg-red-500/40 border border-red-400 align-middle mr-1" />
        Red = restricted. Click inside the clear area to pin the workplace.
      </p>
      {outside && (
        <div className="rounded-lg px-3 py-2 text-xs flex items-center gap-2 bg-red-50 text-red-700">
          <AlertTriangle size={14} />
          That point is outside the allowed area. Jobs are only valid in {SERVICE_AREA_LIST}.
        </div>
      )}
      {value && !outside && (
        <div className="rounded-lg px-3 py-2 text-xs flex items-center gap-2 bg-emerald-50 text-emerald-700">
          {checking ? <Loader2 size={14} className="animate-spin" /> : <MapPin size={14} />}
          Valid: {value.area}, Surigao del Sur
        </div>
      )}
      {value && (
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Workplace address (edit if needed)</label>
          <input
            type="text"
            value={value.address}
            onChange={(e) => onChange({ ...value, address: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      )}
    </div>
  );
}
