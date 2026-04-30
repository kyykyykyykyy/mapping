import React, { useState, useRef, useEffect, useCallback, memo } from 'react';

/* ─── VECTOR MATH ─── */
const v = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, s) => ({ x: a.x * s, y: a.y * s }),
  div: (a, s) => s === 0 ? a : { x: a.x / s, y: a.y / s },
  mag: (a) => Math.sqrt(a.x * a.x + a.y * a.y),
  norm: (a) => { const m = v.mag(a); return m === 0 ? { x: 0, y: 0 } : v.div(a, m); },
  limit: (a, max) => { const m = v.mag(a); return m > max ? v.mul(v.norm(a), max) : a; },
  dist: (a, b) => v.mag(v.sub(a, b)),
  zero: () => ({ x: 0, y: 0 }),
};

/* ─── GEOMETRY ─── */
function pip(pt, poly) {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if ((yi > pt.y) !== (yj > pt.y) && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}
function centroid(poly) {
  if (!poly.length) return { x: 0, y: 0 };
  const s = poly.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
  return { x: s.x / poly.length, y: s.y / poly.length };
}
function bbox(poly) {
  const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}
const getSnappedPos = (pos, areas, drawingPoly) => {
  let snapped = null, minDist = 25;
  areas.forEach(area => {
    area.points.forEach(p => {
      const d = v.dist(pos, p);
      if (d < minDist) { minDist = d; snapped = p; }
    });
  });
  if (drawingPoly.length > 2 && v.dist(pos, drawingPoly[0]) < 22) snapped = drawingPoly[0];
  return snapped || pos;
};

/* ─── ICONS ─── */
// FIX #1: IconPencil was missing → added
const IconPencil = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>
  </svg>
);
const IconUndo = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>
  </svg>
);
const IconRedo = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>
  </svg>
);
const IconMonitor = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/>
    <line x1="12" x2="12" y1="17" y2="21"/>
  </svg>
);
const IconAirPlay = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 17.5 7.5 22h9l-4.5-4.5Z"/>
    <path d="M19 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-1"/>
  </svg>
);
const IconCamera = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/>
    <circle cx="12" cy="13" r="3"/>
  </svg>
);
const IconScan = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/>
    <path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>
  </svg>
);
const IconSettings = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);
const IconChevronDown = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6"/>
  </svg>
);
const IconCheck = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

const BOID_COLORS = ['#ff4757', '#00ff96', '#4cc9f0', '#ffa502', '#3742fa'];

/* ─── FIX #3: AccordionItem moved OUTSIDE App to prevent remount on every render ─── */
const AccordionItem = memo(({ step, id, title, children, activePanel, setActivePanel }) => {
  const isActive = activePanel === id;
  return (
    <div className={`flex flex-col bg-white border-b border-gray-200 transition-all duration-300 ${isActive ? 'flex-1 overflow-hidden' : 'flex-none'}`}>
      <div
        className={`px-5 py-4 flex items-center justify-between cursor-pointer border-l-4 transition-colors ${isActive ? 'border-blue-600 bg-blue-50/50' : 'border-transparent hover:bg-gray-50'}`}
        onClick={() => setActivePanel(isActive ? null : id)}
      >
        <div className="flex items-center space-x-3">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${isActive ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>{step}</div>
          <span className={`text-sm font-bold transition-colors ${isActive ? 'text-blue-900' : 'text-gray-700'}`}>{title}</span>
        </div>
        <div className={`text-gray-400 transform transition-transform duration-300 ${isActive ? 'rotate-180' : ''}`}>
          <IconChevronDown />
        </div>
      </div>
      {isActive && (
        <div className="px-5 pb-5 pt-1 flex flex-col flex-1 overflow-y-auto">
          {children}
        </div>
      )}
    </div>
  );
});

/* ══════════════════════════════════════════════════════════ */
export default function App() {
  const canvasRef = useRef(null);
  const requestRef = useRef();

  const [activePanel, setActivePanel] = useState('mapping');
  const [activeTool, setActiveTool] = useState('draw');

  const [areas, setAreas] = useState([]);
  const [selectedAreaIds, setSelectedAreaIds] = useState([]);

  // FIX #5: Undo/Redo history state restored
  const [pastAreas, setPastAreas] = useState([]);
  const [futureAreas, setFutureAreas] = useState([]);

  const [stickers, setStickers] = useState([]);
  const [selectedStickerColor, setSelectedStickerColor] = useState('red');

  const [cfg, setCfg] = useState({ count: 30, speed: 1.0, sep: 28, vis: 180 });

  const [isDisplayModalOpen, setIsDisplayModalOpen] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [isPresentationMode, setIsPresentationMode] = useState(false);

  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [visionActive, setVisionActive] = useState(false);
  const [calibrationStep, setCalibrationStep] = useState(0);

  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  /* ─── FIX #1 & #2: All mutable render-loop state lives in refs ─── */
  const cfgRef = useRef(cfg);
  useEffect(() => { cfgRef.current = cfg; }, [cfg]);

  const areasRef = useRef(areas);
  useEffect(() => { areasRef.current = areas; }, [areas]);

  // FIX #2: stickersRef is the single source of truth during drag; React state syncs on pointerup
  const stickersRef = useRef(stickers);
  useEffect(() => { stickersRef.current = [...stickers]; }, [stickers]);

  // FIX #1: selectedAreaIds, activeTool, camera flags — all in refs so RAF never goes stale
  const selectedAreaIdsRef = useRef(selectedAreaIds);
  useEffect(() => { selectedAreaIdsRef.current = selectedAreaIds; }, [selectedAreaIds]);

  const activeToolRef = useRef(activeTool);
  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);

  const isPresentationRef = useRef(isPresentationMode);
  useEffect(() => { isPresentationRef.current = isPresentationMode; }, [isPresentationMode]);

  const cameraActiveRef = useRef(cameraActive);
  useEffect(() => { cameraActiveRef.current = cameraActive; }, [cameraActive]);

  const sim = useRef({
    boids: [],
    drawingPoly: [],
    mousePos: null,
    draggingStickerId: null,
  });

  useEffect(() => {
    if (activePanel === 'mapping') setActiveTool('draw');
    else if (activePanel === 'sticker') setActiveTool('sticker');
    else setActiveTool('none');
  }, [activePanel]);

  /* ─── Canvas resize ─── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resizeCanvas = () => {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    };
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [isPresentationMode]);

  /* ─── Boid spawn ─── */
  const spawnBoids = (areaId, poly, count) => {
    const bb = bbox(poly);
    let added = 0, tries = 0;
    const newBoids = [];
    while (added < count && tries < count * 20) {
      tries++;
      const x = bb.minX + Math.random() * (bb.maxX - bb.minX);
      const y = bb.minY + Math.random() * (bb.maxY - bb.minY);
      if (pip({ x, y }, poly)) {
        const a = Math.random() * Math.PI * 2, spd = 0.8 + Math.random() * 0.7;
        newBoids.push({
          areaId, pos: { x, y }, vel: { x: Math.cos(a) * spd, y: Math.sin(a) * spd },
          acc: v.zero(), size: 5 + Math.random() * 3, tail: [],
          hue: BOID_COLORS[Math.floor(Math.random() * BOID_COLORS.length)],
        });
        added++;
      }
    }
    sim.current.boids.push(...newBoids);
  };

  /* ─── Physics step (reads only refs → no stale closure risk) ─── */
  const step = (b) => {
    const { speed, sep: sepDist, vis } = cfgRef.current;
    const maxSpd = 2.2 * speed;
    const MAX_F = 0.08;
    const neighbors = sim.current.boids.filter(o => o !== b);

    let sep = v.zero(), sepN = 0, ali = v.zero(), aliN = 0, coh = v.zero(), cohN = 0;
    neighbors.forEach(o => {
      const d = v.dist(b.pos, o.pos);
      if (d > 0 && d < sepDist) { sep = v.add(sep, v.div(v.norm(v.sub(b.pos, o.pos)), d)); sepN++; }
      if (d < vis) { ali = v.add(ali, o.vel); aliN++; coh = v.add(coh, o.pos); cohN++; }
    });

    let acc = v.zero();
    if (sepN) { sep = v.div(sep, sepN); acc = v.add(acc, v.mul(v.limit(v.sub(v.mul(v.norm(sep), maxSpd), b.vel), MAX_F), 1.5)); }
    if (aliN) { ali = v.div(ali, aliN); acc = v.add(acc, v.mul(v.limit(v.sub(v.mul(v.norm(ali), maxSpd), b.vel), MAX_F), 0.6)); }
    if (cohN) { coh = v.div(coh, cohN); acc = v.add(acc, v.mul(v.limit(v.sub(v.mul(v.norm(v.sub(coh, b.pos)), maxSpd), b.vel), MAX_F), 0.4)); }

    stickersRef.current.forEach(s => {
      const d = v.dist(b.pos, s.pos);
      if (s.color === 'red' && d < 250) {
        const des = v.mul(v.norm(v.sub(s.pos, b.pos)), maxSpd * 1.3);
        acc = v.add(acc, v.mul(v.limit(v.sub(des, b.vel), MAX_F), 2.5));
      } else if (s.color === 'yellow' && d < 120) {
        acc = v.add(acc, v.mul(v.norm(v.sub(b.pos, s.pos)), MAX_F * 5 * ((120 - d) / 120)));
      } else if (s.color === 'blue' && d < 150) {
        const dir = v.norm(v.sub(b.pos, s.pos));
        acc = v.add(acc, v.mul({ x: -dir.y, y: dir.x }, MAX_F * 3 * ((150 - d) / 150)));
      }
    });

    const isInsideAny = areasRef.current.some(a => pip(b.pos, a.points));
    const aheadPos = v.add(b.pos, v.mul(v.norm(b.vel), 42));
    const isAheadInsideAny = areasRef.current.some(a => pip(aheadPos, a.points));

    const currentArea = areasRef.current.find(a => pip(b.pos, a.points));
    if (currentArea) b.areaId = currentArea.id;

    const targetArea = areasRef.current.find(a => a.id === b.areaId) ?? areasRef.current[0];
    // FIX #2b: early return if no target area to prevent crash
    if (!targetArea) return;

    const cen = centroid(targetArea.points);
    if (!isInsideAny) {
      const toward = v.mul(v.norm(v.sub(cen, b.pos)), maxSpd * 2);
      acc = v.add(acc, v.mul(v.limit(v.sub(toward, b.vel), MAX_F), 6));
    } else if (!isAheadInsideAny) {
      const toward = v.mul(v.norm(v.sub(cen, b.pos)), maxSpd);
      acc = v.add(acc, v.mul(v.limit(v.sub(toward, b.vel), MAX_F), 3));
    }

    acc = v.add(acc, { x: (Math.random() - 0.5) * MAX_F * 0.4, y: (Math.random() - 0.5) * MAX_F * 0.4 });
    b.acc = acc;
    b.vel = v.limit(v.add(b.vel, acc), maxSpd);
    b.tail.unshift({ ...b.pos });
    if (b.tail.length > 7) b.tail.pop();
    b.pos = v.add(b.pos, b.vel);
  };

  /* ─── FIX #1: RAF loop reads ONLY refs, zero React state inside ─── */
  const updateAndDraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { boids, drawingPoly, mousePos } = sim.current;
    const W = canvas.width, H = canvas.height;
    const time = Date.now() / 1000;

    // Read everything from refs
    const _areas = areasRef.current;
    const _selectedIds = selectedAreaIdsRef.current;
    const _tool = activeToolRef.current;
    const _isPresentation = isPresentationRef.current;
    const _cameraActive = cameraActiveRef.current;

    ctx.clearRect(0, 0, W, H);
    if (_isPresentation) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
    } else if (!_cameraActive) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0,0,0,0.03)'; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }

    _areas.forEach(area => {
      const poly = area.points;
      const isSelected = _selectedIds.includes(area.id);

      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      poly.forEach((p, i) => { if (i > 0) ctx.lineTo(p.x, p.y); });
      ctx.closePath();

      ctx.save();
      if (!_isPresentation) {
        ctx.fillStyle = isSelected ? 'rgba(255,71,87,0.2)' : _cameraActive ? 'rgba(255,255,255,0.3)' : 'rgba(200,200,200,0.15)';
        ctx.fill();
      }

      if (area.bgTheme && area.bgTheme !== 'none') {
        ctx.clip();
        const bb = bbox(poly);
        const w = bb.maxX - bb.minX, h = bb.maxY - bb.minY;

        if (area.bgTheme === 'space') {
          ctx.fillStyle = '#0f172a'; ctx.fillRect(bb.minX, bb.minY, w, h);
          ctx.fillStyle = '#ffffff';
          for (let i = 0; i < 35; i++) {
            const px = bb.minX + ((Math.sin(area.id + i) * 10000 + time * 15) % w + w) % w;
            const py = bb.minY + ((Math.cos(area.id + i) * 10000) % h + h) % h;
            ctx.beginPath(); ctx.arc(px, py, (i % 3) + 0.5, 0, Math.PI * 2); ctx.fill();
          }
        } else if (area.bgTheme === 'ocean') {
          const grad = ctx.createLinearGradient(0, bb.minY, 0, bb.maxY);
          grad.addColorStop(0, '#0ea5e9'); grad.addColorStop(1, '#0369a1');
          ctx.fillStyle = grad; ctx.fillRect(bb.minX, bb.minY, w, h);
          ctx.fillStyle = 'rgba(255,255,255,0.15)';
          for (let j = 0; j < 3; j++) {
            ctx.beginPath();
            for (let x = 0; x <= w; x += 10) {
              const y = bb.minY + h * 0.3 * (j + 1) + Math.sin(x * 0.02 + time * (j + 1.5)) * 15;
              if (x === 0) ctx.moveTo(bb.minX + x, y); else ctx.lineTo(bb.minX + x, y);
            }
            ctx.lineTo(bb.maxX, bb.maxY); ctx.lineTo(bb.minX, bb.maxY); ctx.fill();
          }
        } else if (area.bgTheme === 'fire') {
          const grad = ctx.createLinearGradient(0, bb.maxY, 0, bb.minY);
          grad.addColorStop(0, '#ea580c'); grad.addColorStop(1, '#7f1d1d');
          ctx.fillStyle = grad; ctx.fillRect(bb.minX, bb.minY, w, h);
          ctx.fillStyle = 'rgba(252,211,77,0.3)';
          for (let i = 0; i < 25; i++) {
            const px = bb.minX + ((Math.sin(area.id + i) * 10000 + Math.sin(time * 2 + i) * 10) % w + w) % w;
            const speed = 40 + (i % 30);
            const py = bb.minY + h - ((time * speed + i * 100) % h);
            ctx.beginPath(); ctx.arc(px, py, (i % 8) + 2, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();

      // Re-draw border after clip restore
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      poly.forEach((p, i) => { if (i > 0) ctx.lineTo(p.x, p.y); });
      ctx.closePath();

      if (!_isPresentation) {
        ctx.strokeStyle = isSelected ? '#ff4757' : _cameraActive ? '#00ff96' : '#aaaaaa';
        ctx.lineWidth = isSelected ? 3 : 2; ctx.stroke();
        const cen = centroid(poly);
        ctx.font = '14px sans-serif';
        ctx.fillStyle = isSelected ? '#ff4757' : _cameraActive ? '#ffffff' : '#666';
        ctx.textAlign = 'center';
        if (_cameraActive || (area.bgTheme && area.bgTheme !== 'none')) { ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4; }
        ctx.fillText(area.name, cen.x, cen.y);
        ctx.shadowBlur = 0;
      } else if (!area.bgTheme || area.bgTheme === 'none') {
        ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.stroke();
      }
    });

    if (drawingPoly.length > 0 && !isPresentationRef.current) {
      ctx.beginPath(); ctx.moveTo(drawingPoly[0].x, drawingPoly[0].y);
      drawingPoly.forEach((p, i) => { if (i > 0) ctx.lineTo(p.x, p.y); });
      if (mousePos && _tool === 'draw') {
        const snappedPos = getSnappedPos(mousePos, _areas, drawingPoly);
        ctx.lineTo(snappedPos.x, snappedPos.y);
        if (snappedPos !== mousePos) {
          ctx.save(); ctx.beginPath(); ctx.arc(snappedPos.x, snappedPos.y, 8, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,255,150,0.5)'; ctx.fill();
          ctx.strokeStyle = '#00ff96'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        }
      }
      ctx.strokeStyle = _cameraActive ? '#00ff96' : '#888';
      ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      drawingPoly.forEach((p, i) => {
        ctx.beginPath(); ctx.arc(p.x, p.y, i === 0 ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? '#ff4757' : (_cameraActive ? '#fff' : '#999'); ctx.fill();
      });
    }

    // Draw stickers from ref (reflects drag position without React re-render)
    stickersRef.current.forEach(st => {
      const col = st.color === 'red' ? '#ff4757' : st.color === 'yellow' ? '#ffd93d' : '#4cc9f0';
      const isDragging = sim.current.draggingStickerId === st.id;
      const pulse = isDragging ? 1.5 : 0.8 + 0.2 * Math.sin(time * 3 + st.id);
      ctx.beginPath(); ctx.arc(st.pos.x, st.pos.y, 16 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = col + (isDragging ? '60' : '40'); ctx.fill();
      ctx.beginPath(); ctx.arc(st.pos.x, st.pos.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = col; ctx.fill();
      if (!_isPresentation) { ctx.strokeStyle = isDragging ? '#000' : '#fff'; ctx.lineWidth = isDragging ? 3 : 2; ctx.stroke(); }
    });

    boids.forEach(b => {
      step(b);
      const angle = Math.atan2(b.vel.y, b.vel.x);
      if (b.tail.length > 1) {
        ctx.beginPath(); ctx.moveTo(b.pos.x, b.pos.y);
        b.tail.forEach(tp => ctx.lineTo(tp.x, tp.y));
        ctx.strokeStyle = b.hue + '50'; ctx.lineWidth = b.size * 0.6; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
      }
      ctx.save(); ctx.translate(b.pos.x, b.pos.y); ctx.rotate(angle);
      ctx.beginPath(); ctx.moveTo(b.size * 1.8, 0); ctx.lineTo(-b.size * 0.9, b.size * 0.75);
      ctx.lineTo(-b.size * 0.4, 0); ctx.lineTo(-b.size * 0.9, -b.size * 0.75);
      ctx.closePath(); ctx.fillStyle = b.hue; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, b.size * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
      ctx.restore();
    });

    requestRef.current = requestAnimationFrame(updateAndDraw);
  // FIX #1: Empty deps array — everything reads from refs, so the callback never goes stale
  }, []);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateAndDraw);
    return () => cancelAnimationFrame(requestRef.current);
  }, [updateAndDraw]);

  /* ─── FIX #4 (Pointer events): unified PointerEvent path, no e.touches check ─── */
  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    // PointerEvent always has clientX/clientY — no need for e.touches
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  /* ─── FIX #3b: handlePointerDown uses areasRef.current to avoid stale closure ─── */
  const handlePointerDown = (e) => {
    if (isPresentationRef.current) return;
    const pos = getPos(e);
    const currentAreas = areasRef.current;

    const clickedSticker = stickersRef.current.find(st => v.dist(pos, st.pos) < 25);
    if (clickedSticker && activeToolRef.current !== 'erase') {
      sim.current.draggingStickerId = clickedSticker.id;
      return;
    }

    if (activeToolRef.current === 'draw') {
      const poly = sim.current.drawingPoly;
      const snappedPos = getSnappedPos(pos, currentAreas, poly);
      if (poly.length > 0 && v.dist(snappedPos, poly[poly.length - 1]) < 5) return;

      if (poly.length === 0) {
        sim.current.drawingPoly.push(snappedPos);
      } else {
        if (v.dist(snappedPos, poly[0]) < 22 && poly.length > 2) {
          const newArea = {
            id: Date.now(),
            name: `영역 ${String.fromCharCode(65 + currentAreas.length)}`,
            points: [...poly],
            bgTheme: 'none',
          };
          // FIX #5: save history before mutating
          setPastAreas(prev => [...prev, currentAreas]);
          setFutureAreas([]);
          setAreas(prev => [...prev, newArea]);
          sim.current.drawingPoly = [];
          setShowConfirmModal(true);
        } else {
          sim.current.drawingPoly.push(snappedPos);
        }
      }
    } else if (activeToolRef.current === 'sticker') {
      if (currentAreas.some(a => pip(pos, a.points))) {
        const newSticker = { id: Date.now(), pos, color: selectedStickerColor };
        // Update ref immediately so RAF sees it this frame
        stickersRef.current = [...stickersRef.current, newSticker];
        setStickers([...stickersRef.current]);
      }
    }
  };

  /* ─── FIX #4: Drag updates ref only — React state syncs on pointerup ─── */
  const handlePointerMove = (e) => {
    if (isPresentationRef.current) return;
    const pos = getPos(e);
    sim.current.mousePos = pos;

    if (sim.current.draggingStickerId) {
      // Update ref for immediate RAF rendering, no React setState here
      stickersRef.current = stickersRef.current.map(st =>
        st.id === sim.current.draggingStickerId ? { ...st, pos } : st
      );
    }
  };

  /* ─── FIX #4: Sync ref → React state only on drag end (not every frame) ─── */
  const handlePointerUp = () => {
    if (sim.current.draggingStickerId) {
      // Sync the ref's final positions back into React state once
      setStickers([...stickersRef.current]);
      sim.current.draggingStickerId = null;
    }
  };

  /* ─── FIX #5: Undo / Redo fully restored ─── */
  const handleUndo = () => {
    if (pastAreas.length === 0) return;
    const previous = pastAreas[pastAreas.length - 1];
    setFutureAreas(prev => [areas, ...prev]);
    setAreas(previous);
    setPastAreas(prev => prev.slice(0, prev.length - 1));
    sim.current.boids = sim.current.boids.filter(b =>
      previous.some(a => pip(b.pos, a.points))
    );
  };
  const handleRedo = () => {
    if (futureAreas.length === 0) return;
    const next = futureAreas[0];
    setPastAreas(prev => [...prev, areas]);
    setAreas(next);
    setFutureAreas(prev => prev.slice(1));
  };

  /* ─── UI Actions ─── */
  const toggleAreaSelect = (id) =>
    setSelectedAreaIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const deleteSelectedAreas = () => {
    setPastAreas(prev => [...prev, areas]);
    setFutureAreas([]);
    const newAreas = areas.filter(a => !selectedAreaIds.includes(a.id));
    setAreas(newAreas);
    setSelectedAreaIds([]);
    sim.current.boids = sim.current.boids.filter(b => newAreas.some(a => pip(b.pos, a.points)));
  };

  const updateAreaBgTheme = (id, theme) =>
    setAreas(areas.map(a => a.id === id ? { ...a, bgTheme: theme } : a));

  const deleteSticker = (id) => {
    stickersRef.current = stickersRef.current.filter(s => s.id !== id);
    setStickers([...stickersRef.current]);
  };

  const applyCharacterSettings = () => {
    sim.current.boids = [];
    areasRef.current.forEach(area => spawnBoids(area.id, area.points, cfgRef.current.count));
  };

  const handleStartCalibration = () => {
    setCalibrationStep(1);
    setTimeout(() => { setCalibrationStep(2); setVisionActive(true); }, 2000);
  };

  /* ─── FIX #6: clearAll also resets mousePos ─── */
  const clearAll = () => {
    setPastAreas([]);
    setFutureAreas([]);
    setAreas([]);
    setSelectedAreaIds([]);
    sim.current.boids = [];
    sim.current.drawingPoly = [];
    sim.current.mousePos = null;       // FIX: ghost cursor cleared
    sim.current.draggingStickerId = null;
    stickersRef.current = [];
    setStickers([]);
  };

  return (
    <div className="flex flex-col h-screen w-full bg-[#f4f4f5] text-gray-800 font-sans overflow-hidden">

      {/* Top Bar */}
      {!isPresentationMode && (
        <div className="h-14 bg-white flex items-center px-4 md:px-6 text-sm font-medium text-gray-700 border-b border-gray-200 shadow-sm z-30 justify-between flex-shrink-0">
          <div className="flex space-x-2 md:space-x-3">
            <div className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border ${connectionStatus === 'connected' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
              <IconAirPlay />
              <span className="text-xs font-bold">{connectionStatus === 'connected' ? `디스플레이: ${selectedDevice}` : '디스플레이: 미연결'}</span>
            </div>
            <div className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border ${cameraActive && calibrationStep === 2 ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
              <IconCamera />
              <span className="text-xs font-bold">{!cameraActive ? '카메라: 꺼짐' : calibrationStep === 2 ? '카메라: 동기화됨' : '카메라: 미동기화'}</span>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            {connectionStatus === 'connected' && (
              <button onClick={() => setIsPresentationMode(true)} className="px-4 py-2 bg-black text-white rounded-lg font-bold shadow-md hover:bg-gray-800 transition text-xs">
                ▶ 프로젝터 송출 시작
              </button>
            )}
            <div className="relative z-50">
              <button onClick={() => setIsSettingsMenuOpen(!isSettingsMenuOpen)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition border border-gray-200">
                <IconSettings /><span className="font-bold text-xs">설정</span>
              </button>
              {isSettingsMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-56 bg-white border border-gray-200 shadow-xl rounded-lg py-2">
                  <button onClick={() => { setIsDisplayModalOpen(true); setIsSettingsMenuOpen(false); }}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 flex items-center space-x-3 text-sm text-gray-700 border-b border-gray-100">
                    <IconAirPlay /><span className="font-bold">디스플레이 연결 설정</span>
                  </button>
                  <button onClick={() => { setIsCameraModalOpen(true); setIsSettingsMenuOpen(false); }}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 flex items-center space-x-3 text-sm text-gray-700">
                    <IconCamera /><span className="font-bold">카메라/인식 캘리브레이션</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Camera Modal */}
      {isCameraModalOpen && (
        <div className="absolute inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-white w-[500px] rounded-xl shadow-2xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-base font-bold text-gray-800 flex items-center gap-2"><IconScan /> 카메라 및 공간 인식 캘리브레이션</h2>
              <button onClick={() => setIsCameraModalOpen(false)} className="text-gray-400 hover:text-gray-800 text-xl font-bold">&times;</button>
            </div>
            <div className="p-5 flex-1 space-y-6">
              <div className="relative w-full h-48 bg-gray-900 rounded-lg overflow-hidden border border-gray-200 flex items-center justify-center">
                {cameraActive ? (
                  <>
                    <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1513694203232-719a280e022f?q=80&w=1000&auto=format&fit=crop')] bg-cover bg-center opacity-60" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                      <span className="text-[10px] text-white font-mono">REC</span>
                    </div>
                    {calibrationStep === 1 && <div className="absolute inset-0 border-2 border-blue-400 animate-ping opacity-50 m-4 rounded" />}
                    {calibrationStep === 2 && <div className="absolute inset-0 border-2 border-green-400 m-4 rounded opacity-70" />}
                  </>
                ) : (
                  <div className="text-gray-500 text-sm flex flex-col items-center"><IconCamera /><span className="mt-2">카메라가 꺼져 있습니다</span></div>
                )}
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-800">아이패드 카메라 켜기</h3>
                    <p className="text-[10px] text-gray-500">실제 방의 모습을 보며 맵핑할 수 있습니다.</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={cameraActive}
                      onChange={() => { setCameraActive(!cameraActive); setVisionActive(false); setCalibrationStep(0); }} />
                    <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-500 transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5" />
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-800">Vision 색상 인식 활성화</h3>
                    <p className="text-[10px] text-gray-500">카메라가 포스트잇을 감지합니다.</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" disabled={!cameraActive || calibrationStep !== 2} className="sr-only peer"
                      checked={visionActive} onChange={() => setVisionActive(!visionActive)} />
                    <div className={`w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 transition-all ${!cameraActive || calibrationStep !== 2 ? 'opacity-50' : 'peer-checked:bg-green-500'}`} />
                  </label>
                </div>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                <h4 className="text-xs font-bold text-blue-800 mb-1">프로젝터-카메라 동기화</h4>
                <p className="text-[10px] text-blue-600 mb-3">카메라 시야와 프로젝터 화면을 일치시켜야 실물 인식이 가능합니다.</p>
                <button disabled={!cameraActive || calibrationStep === 1} onClick={handleStartCalibration}
                  className={`w-full py-2 text-xs font-bold rounded shadow-sm transition ${!cameraActive ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : calibrationStep === 1 ? 'bg-blue-300 text-white' : calibrationStep === 2 ? 'bg-green-500 text-white' : 'bg-blue-500 text-white hover:bg-blue-600'}`}>
                  {calibrationStep === 0 ? '자동 캘리브레이션 시작' : calibrationStep === 1 ? '초점 및 모서리 인식 중...' : '동기화 완료 ✓'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Display Modal */}
      {isDisplayModalOpen && (
        <div className="absolute inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-white w-[400px] rounded-xl shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><IconMonitor /> 외부 디스플레이 설정</h2>
              <button onClick={() => setIsDisplayModalOpen(false)} className="text-gray-400 hover:text-gray-800 text-xl font-bold">&times;</button>
            </div>
            <div className="p-5 bg-gray-50 flex-1">
              <div className="space-y-3">
                {['Living Room Projector (Epson)', 'HDMI Adapter (1080p)'].map((device) => (
                  <button key={device} onClick={() => { setConnectionStatus('connecting'); setSelectedDevice(device); setTimeout(() => setConnectionStatus('connected'), 1000); }}
                    disabled={connectionStatus === 'connecting'}
                    className={`w-full text-left p-3 rounded-lg border flex items-center justify-between transition ${selectedDevice === device ? (connectionStatus === 'connected' ? 'bg-green-50 border-green-500' : 'bg-blue-50 border-blue-400') : 'bg-white border-gray-200 hover:border-gray-400'}`}>
                    <span className={`font-medium ${selectedDevice === device ? 'text-black' : 'text-gray-700'}`}>{device}</span>
                    {selectedDevice === device && connectionStatus === 'connecting' && <span className="text-xs text-blue-500 animate-pulse font-bold">연결중...</span>}
                    {selectedDevice === device && connectionStatus === 'connected' && <span className="text-xs text-green-600 font-bold">연결됨 ✓</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 relative overflow-hidden">

        {/* Left Panel */}
        {!isPresentationMode && (
          <div className="w-[360px] bg-white flex flex-col border-r border-gray-300 z-30 shadow-[4px_0_24px_rgba(0,0,0,0.05)] h-full">
            <div className="flex flex-col flex-1 overflow-hidden bg-gray-100">

              {/* Step 1: Mapping */}
              <AccordionItem step={1} id="mapping" title="영역 맵핑 및 배경 설정" activePanel={activePanel} setActivePanel={setActivePanel}>
                <div className="flex items-center justify-between bg-blue-50 border border-blue-200 p-3 rounded-lg mb-4 shadow-sm">
                  <div>
                    <div className="text-xs font-extrabold text-blue-900">맵핑 그리기 모드</div>
                    <div className="text-[10px] text-blue-700 mt-0.5">켜져있을 때 화면을 터치해 영역을 그립니다.</div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={activeTool === 'draw'}
                      onChange={() => setActiveTool(activeTool === 'draw' ? 'none' : 'draw')} />
                    <div className="w-11 h-6 bg-gray-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all" />
                  </label>
                </div>

                {/* FIX #5: Undo/Redo buttons now have working handlers */}
                <div className="flex space-x-2 mb-4">
                  <button onClick={handleUndo} disabled={pastAreas.length === 0}
                    className="flex-1 py-1.5 bg-white border border-gray-200 rounded shadow-sm text-gray-600 hover:bg-gray-50 transition flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed">
                    <IconUndo />
                  </button>
                  <button onClick={handleRedo} disabled={futureAreas.length === 0}
                    className="flex-1 py-1.5 bg-white border border-gray-200 rounded shadow-sm text-gray-600 hover:bg-gray-50 transition flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed">
                    <IconRedo />
                  </button>
                </div>

                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] text-gray-500 font-bold">저장된 맵핑 영역 ({areas.length})</span>
                  <button disabled={selectedAreaIds.length === 0} onClick={deleteSelectedAreas}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-red-100 text-red-600 hover:bg-red-200 disabled:opacity-50 disabled:cursor-not-allowed transition">
                    선택 삭제
                  </button>
                </div>

                <div className="space-y-2 overflow-y-auto pr-1 flex-1 mb-4 min-h-[100px]">
                  {areas.map(area => (
                    <div key={area.id} className="flex items-center text-sm bg-white p-2 rounded-lg border border-gray-200 hover:border-blue-300 transition-colors shadow-sm">
                      <div className="flex items-center flex-1 cursor-pointer" onClick={() => toggleAreaSelect(area.id)}>
                        <input type="checkbox" className="w-3.5 h-3.5 mr-2 accent-blue-600 cursor-pointer"
                          checked={selectedAreaIds.includes(area.id)} readOnly />
                        <span className="font-bold text-gray-700 truncate w-14">{area.name}</span>
                      </div>
                      <select value={area.bgTheme || 'none'} onChange={(e) => updateAreaBgTheme(area.id, e.target.value)}
                        className="ml-2 bg-gray-50 border border-gray-300 text-xs text-gray-700 rounded py-1 pl-1 pr-4 outline-none cursor-pointer focus:border-blue-500">
                        <option value="none">배경: 투명</option>
                        <option value="space">배경: 우주 🌌</option>
                        <option value="ocean">배경: 바다 🌊</option>
                        <option value="fire">배경: 불꽃 🔥</option>
                      </select>
                    </div>
                  ))}
                  {areas.length === 0 && (
                    <div className="text-[11px] text-gray-400 p-4 text-center border border-dashed border-gray-300 rounded-lg bg-gray-50">
                      위의 그리기 모드를 켜고 다각형을 그리세요.
                    </div>
                  )}
                </div>

                <div className="mt-auto">
                  <button onClick={() => setActivePanel('character')}
                    className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition shadow-sm">
                    다음 단계: 캐릭터 환경 설정
                  </button>
                </div>
              </AccordionItem>

              {/* Step 2: Character — FIX #9: restored missing sliders */}
              <AccordionItem step={2} id="character" title="캐릭터(Boids) 설정" activePanel={activePanel} setActivePanel={setActivePanel}>
                <div className="space-y-5 mb-4 mt-2">
                  {[
                    { key: 'count', label: '생성 개수', min: 5, max: 100, step: 5, fmt: v => `${v} 마리` },
                    { key: 'speed', label: '이동 속도', min: 0.2, max: 3.0, step: 0.1, fmt: v => `${(+v).toFixed(1)}×` },
                    { key: 'sep',   label: '분리 거리', min: 10,  max: 80,  step: 2,   fmt: v => `${v}px` },
                    { key: 'vis',   label: '시야 범위', min: 40,  max: 300, step: 10,  fmt: v => `${v}px` },
                  ].map(({ key, label, min, max, step, fmt }) => (
                    <div key={key} className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-gray-700">{label}</span>
                        <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{fmt(cfg[key])}</span>
                      </div>
                      <input type="range" min={min} max={max} step={step} value={cfg[key]}
                        onChange={(e) => setCfg(prev => ({ ...prev, [key]: +e.target.value }))}
                        className="w-full accent-blue-600" />
                    </div>
                  ))}
                </div>
                <button onClick={applyCharacterSettings}
                  className="w-full py-2.5 bg-gray-800 text-white rounded-lg text-xs font-bold hover:bg-black transition shadow-sm mb-4">
                  캐릭터 생성 / 적용하기
                </button>
                <div className="mt-auto">
                  <button onClick={() => setActivePanel('sticker')}
                    className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition shadow-sm">
                    다음 단계: 스티커 트리거
                  </button>
                </div>
              </AccordionItem>

              {/* Step 3: Sticker */}
              <AccordionItem step={3} id="sticker" title="스티커 트리거(Vision) 설정" activePanel={activePanel} setActivePanel={setActivePanel}>
                {visionActive && (
                  <div className="bg-green-50 border border-green-200 text-green-800 p-2 rounded-lg mb-3 text-[10px] leading-relaxed shadow-sm">
                    <strong>💡 실물 추적 모드 작동중:</strong> 포스트잇을 벽에 붙이면 자동 감지됩니다. 웹에서는 스티커를 드래그해 보세요.
                  </div>
                )}
                <div className="mb-3 mt-1">
                  <label className="block text-[11px] text-gray-600 mb-1.5 font-bold">1. 트리거 효과 선택</label>
                  <select value={selectedStickerColor}
                    onChange={(e) => { setSelectedStickerColor(e.target.value); setActiveTool('sticker'); }}
                    className="w-full text-sm font-bold p-2.5 border border-gray-300 rounded-lg shadow-sm outline-none cursor-pointer text-gray-800 bg-white focus:border-blue-500">
                    <option value="red">🔴 먹이 (캐릭터 모여들기)</option>
                    <option value="yellow">🟡 장애물 (캐릭터 튕겨내기)</option>
                    <option value="blue">🔵 블랙홀 (캐릭터 회전하기)</option>
                  </select>
                </div>
                <div className="flex items-center justify-between bg-blue-50 border border-blue-200 p-3 rounded-lg mb-4 shadow-sm">
                  <div>
                    <div className="text-xs font-extrabold text-blue-900">가상 스티커 부착 모드</div>
                    <div className="text-[10px] text-blue-700 mt-0.5">켜고 캔버스를 터치하면 부착됩니다.</div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={activeTool === 'sticker'}
                      onChange={() => setActiveTool(activeTool === 'sticker' ? 'none' : 'sticker')} />
                    <div className="w-11 h-6 bg-gray-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all" />
                  </label>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-2 min-h-[80px]">
                  {stickers.map((st, idx) => (
                    <div key={st.id} className="flex justify-between items-center text-xs bg-white p-2.5 rounded-lg border border-gray-200">
                      <div className="flex items-center gap-2 font-bold text-gray-700">
                        <span className={`w-3 h-3 rounded-full shadow-inner border border-gray-200 ${st.color === 'red' ? 'bg-[#ff4757]' : st.color === 'yellow' ? 'bg-[#ffd93d]' : 'bg-[#4cc9f0]'}`} />
                        {st.color === 'red' ? '먹이' : st.color === 'yellow' ? '장애물' : '블랙홀'} #{idx + 1}
                      </div>
                      <button onClick={() => deleteSticker(st.id)} className="text-gray-400 hover:text-red-500 transition px-2 py-1 text-base leading-none">&times;</button>
                    </div>
                  ))}
                  {stickers.length === 0 && (
                    <div className="text-[11px] text-gray-400 p-3 text-center border border-dashed border-gray-300 rounded-lg bg-gray-50">
                      배치된 스티커가 없습니다.
                    </div>
                  )}
                </div>
              </AccordionItem>
            </div>

            {/* Bottom Actions */}
            <div className="p-4 bg-white border-t border-gray-200 space-y-2 flex-shrink-0 z-40">
              <button onClick={clearAll}
                className="w-full py-2.5 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition shadow-sm">
                전체 초기화 (맵핑/캐릭터 모두 삭제)
              </button>
            </div>
          </div>
        )}

        {/* Canvas Area */}
        <div className="flex-1 bg-gray-100 relative touch-none" onClick={() => setIsSettingsMenuOpen(false)}>
          {cameraActive && !isPresentationMode && (
            <img src="https://images.unsplash.com/photo-1513694203232-719a280e022f?q=80&w=1920&auto=format&fit=crop"
              alt="Camera Feed" className="absolute inset-0 w-full h-full object-cover opacity-90 z-0 pointer-events-none" />
          )}
          {cameraActive && !isPresentationMode && (
            <div className="absolute top-4 right-4 z-20 flex items-center gap-2 bg-black bg-opacity-50 px-3 py-1.5 rounded-full backdrop-blur-sm">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span className="text-xs text-white font-mono tracking-wider">LIVE FEED</span>
            </div>
          )}

          {activeTool === 'draw' && !isPresentationMode && (
            <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20 px-5 py-2.5 bg-blue-600 text-white rounded-full text-xs font-bold shadow-xl flex items-center gap-2">
              <IconPencil />
              맵핑 모드: 화면을 터치해 영역을 그리고, 시작점을 눌러 닫아주세요.
            </div>
          )}

          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full cursor-crosshair z-10"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />

          {visionActive && !isPresentationMode && (
            <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 z-20 px-5 py-2.5 bg-green-100 border border-green-400 text-green-800 rounded-full text-sm font-bold shadow-2xl animate-pulse flex items-center opacity-95 backdrop-blur">
              <IconScan className="inline mr-2 w-5 h-5" /> Vision 실시간 추적중 (스티커를 마우스로 드래그 해보세요)
            </div>
          )}

          {isPresentationMode && (
            <div className="absolute top-6 left-6 z-50 flex flex-col gap-2">
              <span className="text-white text-[10px] opacity-40 ml-2 font-mono tracking-widest">PROJECTOR_OUTPUT_MODE</span>
              <button onClick={() => setIsPresentationMode(false)}
                className="px-5 py-2.5 w-max bg-white bg-opacity-10 text-white text-xs font-bold rounded-lg hover:bg-opacity-30 backdrop-blur transition border border-white border-opacity-20 shadow-lg">
                ← 송출 종료 (설정으로 돌아가기)
              </button>
            </div>
          )}

          {/* Area confirm modal */}
          {showConfirmModal && (
            <div className="absolute inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center">
              <div className="bg-white rounded-xl shadow-2xl p-6 w-80 text-center border border-gray-100">
                <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <IconCheck />
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">영역 추가 완료!</h3>
                <p className="text-xs text-gray-500 mb-6 leading-relaxed">
                  성공적으로 맵핑 구역이 생성되었습니다.<br />계속해서 다른 구역을 그리시겠습니까?
                </p>
                <div className="flex space-x-2">
                  <button onClick={() => { setActiveTool('none'); setShowConfirmModal(false); setActivePanel('character'); }}
                    className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-lg hover:bg-gray-200 transition text-sm">
                    그리기 종료 (캐릭터 설정)
                  </button>
                  <button onClick={() => setShowConfirmModal(false)}
                    className="flex-1 py-2.5 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition shadow-md text-sm">
                    계속 그리기
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}