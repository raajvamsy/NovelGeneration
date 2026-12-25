'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { api } from '@/lib/client';
import { Icon } from './Pix';

// Explore: your real neighbourhood as a pixel map, with 1-2 place quests a week.
// Privacy: location is read only when you tap and is never sent to our server; the server only hears
// "done at a park called X". To draw the map and find places, the approximate area (rounded to about 1 km)
// goes to the OpenStreetMap-based map and place services.
type Place = { id: string; kind: 'park' | 'library' | 'cafe' | 'gym' | 'viewpoint'; name: string; lat: number; lon: number; dist: number };

const TILES = process.env.NEXT_PUBLIC_MAP_TILES_URL || 'https://tiles.openfreemap.org/planet';
const KIND_LABEL: Record<Place['kind'], string> = { park: 'Walk to', library: 'Focus session at', cafe: 'Read a chapter at', gym: 'Train at', viewpoint: 'Watch the sky from' };
const KIND_ICON: Record<Place['kind'], string> = { park: 'move', library: 'read', cafe: 'read', gym: 'move', viewpoint: 'star' };

function dist(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const tileKey = (lat: number, lon: number, z = 16) => {
  const n = 2 ** z, x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return `${x}/${y}`;
};
const tileBounds = (x: number, y: number, z = 16) => {
  const n = 2 ** z;
  const lon = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lon, lat };
};

function style(): any {
  return {
    version: 8,
    sources: { omt: { type: 'vector', url: TILES, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#3E7480' } },
      { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#2F5D6B', 'grass', '#5A9AA3', 'sand', '#D9CBB8', '#3E7480'], 'fill-antialias': false } },
      { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', paint: { 'fill-color': ['match', ['get', 'class'], 'residential', '#55407A', 'commercial', '#55407A', 'school', '#3D2C5C', 'hospital', '#3D2C5C', '#3E7480'], 'fill-opacity': 0.55, 'fill-antialias': false } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#8CC7C4', 'fill-opacity': 0.75, 'fill-antialias': false } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#4C6FA8', 'fill-antialias': false } },
      { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#6F92C9', 'line-width': 2 } },
      { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#F4E6D0', 'fill-outline-color': '#B84E3E', 'fill-antialias': false } },
      { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'path', 'track']]], paint: { 'line-color': '#D9CBB8', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1, 17, 4] } },
      { id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]], paint: { 'line-color': '#F7EBDD', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2, 17, 8] } },
    ],
  };
}

export default function Explore({ state, onDone }: { state: any; onDone: (msg: string) => void }) {
  const [phase, setPhase] = useState<'intro' | 'locating' | 'map' | 'error'>('intro');
  const [err, setErr] = useState('');
  const [me, setMe] = useState<{ lat: number; lon: number } | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const doneNames: string[] = state.explore.done.map((d: any) => d.place_name);
  const night = (() => { const h = new Date().getHours(); return h < 6 || h >= 19; })();

  useEffect(() => { try { setHidden(JSON.parse(localStorage.getItem('lv_hidden_places') || '[]')); } catch {} }, []);

  const locate = () => new Promise<{ lat: number; lon: number }>((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('This browser can\'t share location.'));
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => rej(new Error('Location was not shared. Explore needs it only while this tab is open.')), { enableHighAccuracy: false, timeout: 12000, maximumAge: 120000 });
  });

  const reveal = (p: { lat: number; lon: number }) => {
    const seen = new Set<string>(JSON.parse(localStorage.getItem('lv_revealed') || '[]'));
    const [x, y] = tileKey(p.lat, p.lon).split('/').map(Number);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) seen.add(`${x + dx}/${y + dy}`);
    localStorage.setItem('lv_revealed', JSON.stringify([...seen].slice(-4000)));
  };

  const start = async () => {
    setPhase('locating'); setErr('');
    try {
      const p = await locate();
      setMe(p); reveal(p);
      setPhase('map');
      // only a rounded area (~1 km) goes to the place service; distances are worked out here on the phone
      const la = p.lat.toFixed(2), lo = p.lon.toFixed(2);
      const qy = `[out:json][timeout:20];(nwr["leisure"="park"]["name"](around:2000,${la},${lo});nwr["amenity"="library"]["name"](around:2000,${la},${lo});nwr["amenity"="cafe"]["name"](around:1500,${la},${lo});nwr["leisure"="fitness_centre"]["name"](around:2000,${la},${lo});nwr["tourism"="viewpoint"]["name"](around:2500,${la},${lo}););out center 80;`;
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(qy), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
      if (!r.ok) throw new Error('map-data');
      const j = await r.json();
      const list: Place[] = (j.elements || []).map((e: any) => {
        const t = e.tags || {};
        const kind: Place['kind'] = t.leisure === 'park' ? 'park' : t.amenity === 'library' ? 'library' : t.amenity === 'cafe' ? 'cafe' : t.leisure === 'fitness_centre' ? 'gym' : 'viewpoint';
        const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
        // public places only: skip anything marked private
        if (!lat || !t.name || t.access === 'private' || t.access === 'no') return null;
        return { id: `${e.type}/${e.id}`, kind, name: String(t.name).slice(0, 60), lat, lon, dist: dist(p, { lat, lon }) };
      }).filter(Boolean);
      setPlaces(list.sort((a, b) => a.dist - b.dist));
    } catch (e: any) {
      if (e.message === 'map-data') setErr('Couldn\'t load nearby places right now. The map still works; try again later.');
      else { setErr(e.message); setPhase('error'); }
    }
  };

  // this week's 1-2 quests: a park walk and an indoor place, picked the same way all week
  const quests = useMemo(() => {
    const ok = places.filter((p) => !hidden.includes(p.id) && p.dist < 2000);
    const wk = state.explore.week;
    const pickOne = (kinds: Place['kind'][]) => {
      const c = ok.filter((p) => kinds.includes(p.kind)).slice(0, 6);
      return c.length ? c[hash(wk + kinds.join()) % c.length] : null;
    };
    return [pickOne(['park', 'viewpoint']), pickOne(['library', 'cafe', 'gym'])].filter(Boolean) as Place[];
  }, [places, hidden, state.explore.week]);

  // map
  useEffect(() => {
    if (phase !== 'map' || !me || !mapEl.current || mapRef.current) return;
    let cancelled = false;
    (async () => {
      const mod: any = await import('maplibre-gl'); const maplibre = mod.default ?? mod;
      if (cancelled || !mapEl.current) return;
      const map = new maplibre.Map({
        container: mapEl.current, style: style(), center: [me.lon, me.lat], zoom: 15.2, minZoom: 13, maxZoom: 17,
        pixelRatio: 0.34, attributionControl: { compact: false }, dragRotate: false, pitchWithRotate: false,
      } as any);
      mapRef.current = map;
      const drawFog = () => {
        const seen = new Set<string>(JSON.parse(localStorage.getItem('lv_revealed') || '[]'));
        const b = map.getBounds();
        const [x0, y0] = tileKey(b.getNorth(), b.getWest()).split('/').map(Number);
        const [x1, y1] = tileKey(b.getSouth(), b.getEast()).split('/').map(Number);
        const feats: any[] = [];
        for (let x = x0; x <= Math.min(x1, x0 + 40); x++) for (let y = y0; y <= Math.min(y1, y0 + 40); y++) {
          if (seen.has(`${x}/${y}`)) continue;
          const a = tileBounds(x, y), c = tileBounds(x + 1, y + 1);
          feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[a.lon, a.lat], [c.lon, a.lat], [c.lon, c.lat], [a.lon, c.lat], [a.lon, a.lat]]] } });
        }
        const data = { type: 'FeatureCollection', features: feats } as any;
        const src: any = map.getSource('fog');
        if (src) src.setData(data);
        else {
          map.addSource('fog', { type: 'geojson', data });
          map.addLayer({ id: 'fog', type: 'fill', source: 'fog', paint: { 'fill-color': '#2B1E3F', 'fill-opacity': 0.55, 'fill-antialias': false } });
        }
      };
      map.on('load', drawFog);
      map.on('moveend', drawFog);
      const youEl = document.createElement('div');
      youEl.innerHTML = '<div style="width:18px;height:18px;background:#E8735A;border:3px solid #2B1E3F;box-shadow:0 0 0 6px rgba(255,179,138,.35)"></div>';
      new maplibre.Marker({ element: youEl }).setLngLat([me.lon, me.lat]).addTo(map);
    })();
    return () => { cancelled = true; };
  }, [phase, me]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers: any[] = [];
    (async () => {
      const mod: any = await import('maplibre-gl'); const maplibre = mod.default ?? mod;
      quests.forEach((p) => {
        const el = document.createElement('div');
        el.title = p.name;
        el.innerHTML = `<div style="background:#FFF8EF;border:3px solid #2B1E3F;padding:3px 6px;font:800 12px var(--body);white-space:nowrap;box-shadow:0 3px 0 #2B1E3F">${p.name.replace(/[<>&"]/g, '')}</div>`;
        markers.push(new maplibre.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(map));
      });
    })();
    return () => markers.forEach((m) => m.remove());
  }, [quests]);

  const checkIn = async (p: Place) => {
    setBusy(p.id);
    try {
      const here = await locate();
      reveal(here);
      const d = dist(here, p);
      if (d > 150) { onDone(`You're about ${Math.round(d)} m away. Check in when you're there.`); return; }
      const r = await api('/api/explore', { method: 'POST', body: JSON.stringify({ kind: p.kind, name: p.name }) });
      onDone(r.limit ? 'Two place quests done this week. New ones on Monday.' : `+${r.xp} XP and lantern glass from ${p.name}. Mira will want to see it.`);
    } catch (e: any) { onDone(e.message); } finally { setBusy(null); }
  };
  const hide = (p: Place) => {
    const next = [...hidden, p.id];
    setHidden(next);
    localStorage.setItem('lv_hidden_places', JSON.stringify(next));
  };

  if (phase === 'intro' || phase === 'error' || phase === 'locating') {
    return (
      <div className="page" style={{ color: 'var(--cream)' }}>
        <div className="eyebrow" style={{ color: 'var(--lav)' }}>Explore</div>
        <h1 className="h1" style={{ marginTop: 6 }}>Your neighbourhood, in lantern light</h1>
        <div style={{ marginTop: 18, height: 180, borderRadius: 16, border: '3px solid var(--plum2)', overflow: 'hidden', background: 'repeating-linear-gradient(90deg, #3E7480 0 24px, #2F5D6B 24px 48px)', position: 'relative' }}>
          <div style={{ position: 'absolute', left: '10%', right: '10%', top: '45%', height: 14, background: '#F7EBDD' }} />
          <div style={{ position: 'absolute', left: '48%', top: 0, bottom: 0, width: 10, background: '#D9CBB8' }} />
          <div style={{ position: 'absolute', left: '62%', top: '12%', width: 70, height: 50, background: '#8CC7C4', border: '3px solid #2B1E3F' }} />
          <div style={{ position: 'absolute', left: '18%', top: '62%', width: 56, height: 40, background: '#F4E6D0', border: '3px solid #B84E3E' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(43,30,63,.7), transparent 40%, transparent 60%, rgba(43,30,63,.7))' }} />
        </div>
        <ul style={{ listStyle: 'none', marginTop: 18, display: 'flex', flexDirection: 'column', gap: 10, fontWeight: 700, fontSize: 15 }}>
          <li style={{ display: 'flex', gap: 10 }}><Icon name="pin" color="#FFB38A" accent="#2B1E3F" />1 or 2 place quests a week, at public parks, libraries and cafes near you.</li>
          <li style={{ display: 'flex', gap: 10 }}><Icon name="compass" color="#FFB38A" accent="#2B1E3F" />The map uncovers as you walk.</li>
          <li style={{ display: 'flex', gap: 10 }}><Icon name="heart" color="#FFB38A" />Your location is read only when you tap and is never saved on our server. Only your rough area goes to the OpenStreetMap map and place services.</li>
        </ul>
        {err && <p role="alert" style={{ color: 'var(--peach)', fontWeight: 800, marginTop: 14 }}>{err}</p>}
        <button className="btn primary" style={{ marginTop: 22 }} disabled={phase === 'locating'} onClick={start}>{phase === 'locating' ? 'Finding you…' : 'Show my area'}</button>
        <p style={{ color: 'var(--lav2)', fontWeight: 700, fontSize: 13, marginTop: 10, textAlign: 'center' }}>Explore is optional. The village works without it.</p>
      </div>
    );
  }

  return (
    <div style={{ color: 'var(--cream)', paddingBottom: 100 }}>
      <div ref={mapEl} style={{ height: '52vh', minHeight: 300, background: '#3E7480' }} aria-label="Pixel map of your area" />
      <div className="page" style={{ paddingTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h1 className="h2">This week's places</h1>
          <span style={{ fontWeight: 800, color: 'var(--peach)' }}>{state.explore.done.length} / 2 done</span>
        </div>
        {err && <p style={{ color: 'var(--peach)', fontWeight: 700, marginTop: 8 }}>{err}</p>}
        {!err && quests.length === 0 && <p style={{ color: 'var(--lav2)', fontWeight: 700, marginTop: 8 }}>{places.length ? 'Nothing nearby fits this week.' : 'Looking for public places near you…'} Your village quests still count.</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
          {quests.map((p) => {
            const done = doneNames.includes(p.name);
            const closed = p.kind === 'park' && night;
            return (
              <div key={p.id} style={{ background: 'var(--plum)', border: '3px solid var(--plum2)', borderRadius: 16, padding: 14 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <Icon name={KIND_ICON[p.kind]} color="#FFB38A" accent="#2B1E3F" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800 }}>{KIND_LABEL[p.kind]} {p.name}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--lav2)' }}>{p.dist < 1000 ? `${Math.round(p.dist / 10) * 10} m` : `${(p.dist / 1000).toFixed(1)} km`} away · +50 XP · lantern glass</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12 }}>
                  <button className="btn primary small" disabled={done || closed || busy === p.id} onClick={() => checkIn(p)}>{done ? 'Done this week' : closed ? 'Daytime only' : busy === p.id ? 'Checking…' : "I'm here"}</button>
                  <button className="linkbtn" style={{ color: 'var(--lav)', fontSize: 13 }} onClick={() => hide(p)}>This place doesn't feel right</button>
                </div>
              </div>
            );
          })}
        </div>
        <p style={{ color: 'var(--lav)', fontWeight: 700, fontSize: 12.5, marginTop: 16 }}>Only public places are suggested. Parks are daytime only. We never store where you are.</p>
      </div>
    </div>
  );
}
