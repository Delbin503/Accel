import * as React from "react";
import { ItemButton } from "@accel/ui/components/ui/item";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import {
  Edit3,
  Trash2,
  Plus,
  UploadCloud,
  Image as ImageIcon,
  Shapes,
  Map as MapIcon,
  Video,
  Check,
  X,
  Wifi,
  WifiOff,
  CircleDot,
  HardDrive,
  ChevronDown,
  ChevronUp,
  Info,
  Undo2,
  Pipette,
} from "lucide-react";
import {
  DetailDrawer,
  DetailDrawerBody,
  DetailDrawerDescription,
  DetailDrawerFooter,
  DetailDrawerFooterStart,
  DetailDrawerHeader,
  DetailDrawerSection,
  DetailDrawerTitle,
} from "@accel/ui/components/shared/DetailDrawer";
import { DescriptionItem, DescriptionList } from "@accel/ui/components/shared/DescriptionList";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { Textarea } from "@accel/ui/components/ui/textarea";
import { KpiCard as SharedKpiCard } from "@accel/ui/components/shared/KpiCard";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { ConfirmDialog } from "@accel/ui/components/shared/ConfirmDialog";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { TimeSelect } from "@accel/ui/components/shared/TimeSelect";
import { CoachMark } from "@accel/ui/components/custom/coach-mark";
import { GuideGifModal } from "@accel/ui/components/custom/guide-gif-modal";
import {
  renderDrawAreaFrame, DRAW_AREA_FRAME_COUNT,
  renderPlaceCameraFrame, PLACE_CAMERA_FRAME_COUNT,
} from "./FloorPlanGuide";
import { cn } from "@accel/ui/lib/utils";
import { TIMEZONES, DEFAULT_TIMEZONE, timezoneLabel } from "@/lib/timezones";
import { useSitesStore } from "@/stores/useSitesStore";
import { useCamerasStore } from "@/stores/useCamerasStore";
import { useOnboardingStore } from "@/stores/useOnboardingStore";
import { AREA_PALETTE, generatedFloorPlan } from "@/mocks/sites";
import { MOCK_NVRS } from "@/mocks/nvr";
import type { AreaShape, SiteData } from "@/types/sites";
import type { CameraData, CameraStatus } from "@/types/cameras";

export type Tool = "select" | "draw-area";


const CAMERA_STATUS_STYLES: Record<CameraStatus, { bg: string; text: string; dot: string; label: string; icon: React.ElementType; markerFill: string }> = {
  online:              { bg: "bg-success/15 border-success/30",            text: "text-success",          dot: "bg-success",          label: "Online",  icon: Wifi,    markerFill: "var(--success)" },
  offline:             { bg: "bg-muted border-border",                     text: "text-muted-foreground", dot: "bg-muted-foreground", label: "Offline", icon: WifiOff, markerFill: "#9CA3AF" },
  "connection-failed": { bg: "bg-severity-critical/15 border-severity-critical/30",  text: "text-severity-critical",     dot: "bg-severity-critical",     label: "Failed",  icon: WifiOff, markerFill: "var(--severity-critical)" },
};

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ── Camera marker ───────────────────────────────────────────────────── */

/**
 * Lucide Video icon — pre-extracted from lucide-react's source so we can inline
 * it inside an SVG without nesting React component trees. The viewBox is 0 0 24 24.
 */
function CameraMarker({
  cx, cy, rotation, color, isSelected, scale = 1, fovAngle = 90, range = 14,
}: {
  cx: number; cy: number; rotation: number; color: string; isSelected: boolean; scale?: number;
  fovAngle?: number; range?: number;
}) {
  // Candela-style symbol: small camera body at the pivot, wide arc/cone showing FOV coverage.
  const bodyR = 1.6 * scale;
  const coverR = range * scale;
  // Compute cone arc endpoints. "Up" is -Y (rotation 0).
  const half = (fovAngle / 2) * Math.PI / 180;
  const ax = -Math.sin(half) * coverR;
  const ay = -Math.cos(half) * coverR;
  const bx =  Math.sin(half) * coverR;
  const by = -Math.cos(half) * coverR;
  const largeArc = fovAngle > 180 ? 1 : 0;

  return (
    <g transform={`translate(${cx} ${cy})`}>
      {/* Pulsing ring for selected */}
      {isSelected && (
        <circle cx={0} cy={0} r={bodyR + 1.4} fill="none" stroke="var(--primary)" strokeWidth={0.45} strokeDasharray="0.9 0.7">
          <animate attributeName="r" values={`${bodyR + 1.1};${bodyR + 1.9};${bodyR + 1.1}`} dur="2s" repeatCount="indefinite" />
        </circle>
      )}
      {/* Rotating group: cone + body lens — body stays centred on pivot */}
      <g transform={`rotate(${rotation})`}>
        {/* Candela FOV cone (gradient from solid near body → transparent at edge) */}
        <defs>
          <radialGradient id={`fov-${cx.toFixed(2)}-${cy.toFixed(2)}`} cx="50%" cy="100%" r="100%" fx="50%" fy="100%">
            <stop offset="0%"  stopColor={color} stopOpacity={0.55} />
            <stop offset="60%" stopColor={color} stopOpacity={0.18} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </radialGradient>
        </defs>
        <path
          d={`M 0 0 L ${ax} ${ay} A ${coverR} ${coverR} 0 ${largeArc} 1 ${bx} ${by} Z`}
          fill={`url(#fov-${cx.toFixed(2)}-${cy.toFixed(2)})`}
          stroke={color}
          strokeOpacity={0.55}
          strokeWidth={0.25}
        />
        {/* Tick lines at cone edges */}
        <line x1={0} y1={0} x2={ax} y2={ay} stroke={color} strokeOpacity={0.35} strokeWidth={0.18} strokeDasharray="0.6 0.5" />
        <line x1={0} y1={0} x2={bx} y2={by} stroke={color} strokeOpacity={0.35} strokeWidth={0.18} strokeDasharray="0.6 0.5" />
      </g>
      {/* Camera body (does NOT rotate visually — the lens dot in front shows direction) */}
      <circle r={bodyR} fill="#0f1115" stroke={color} strokeWidth={0.55} />
      {/* Lens dot pointing in the facing direction */}
      <g transform={`rotate(${rotation})`}>
        <circle cx={0} cy={-bodyR * 0.55} r={bodyR * 0.42} fill={color} />
      </g>
    </g>
  );
}

/* ── Rotation handle overlay ─────────────────────────────────────────── */

function RotationHandle({ cx, cy, rotation, onChange }: { cx: number; cy: number; rotation: number; onChange: (deg: number) => void }) {
  const handleRef = React.useRef<SVGCircleElement | null>(null);
  const radius = 8;
  const rad = (rotation - 90) * Math.PI / 180;
  const hx = cx + Math.cos(rad) * radius;
  const hy = cy + Math.sin(rad) * radius;

  function onMouseDown(e: React.MouseEvent) {
    e.stopPropagation();
    const svg = (handleRef.current?.ownerSVGElement) as SVGSVGElement | null;
    if (!svg) return;
    function onMove(ev: MouseEvent) {
      const rect = svg!.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / rect.width) * 100;
      const y = ((ev.clientY - rect.top) / rect.height) * 100;
      const dx = x - cx;
      const dy = y - cy;
      const deg = Math.round((Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360)) % 360;
      // Snap to 5° increments for a precise feel.
      onChange(Math.round(deg / 5) * 5);
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  return (
    <g>
      {/*
        Guides are decoration only. They MUST stay pointer-events:none — a
        `fill="none"` circle still hit-tests across its whole disc once pointer
        events are enabled on it, which would blanket the camera body (and the
        handle's own hit area) in an invisible shield and make the marker
        impossible to grab.
      */}
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke="var(--primary)" strokeOpacity={0.35} strokeWidth={0.3} strokeDasharray="0.6 0.6" pointerEvents="none" />
      <line x1={cx} y1={cy} x2={hx} y2={hy} stroke="var(--primary)" strokeWidth={0.3} strokeOpacity={0.8} pointerEvents="none" />
      {/* Invisible grab target — generous next to the 1.6-unit dot it fronts. */}
      <circle
        ref={handleRef}
        cx={hx} cy={hy} r={3.2}
        fill="transparent"
        pointerEvents="all"
        onMouseDown={onMouseDown}
        style={{ cursor: "grab" }}
      />
      <circle cx={hx} cy={hy} r={1.6} fill="var(--primary)" stroke="#fff" strokeWidth={0.35} pointerEvents="none" />
    </g>
  );
}

/* ── Floor Plan Canvas ───────────────────────────────────────────────── */

function FloorPlanCanvas({
  site, siteCameras, tool, drafting, onSetDrafting, selected, onSelect, onCommitArea,
  onMovePlacement, onRotatePlacement, reshape = null, onReshape, editCameraId = null,
}: {
  site: SiteData;
  siteCameras: CameraData[];
  tool: Tool;
  drafting: { points: [number, number][]; color: string } | null;
  onSetDrafting: (d: { points: [number, number][]; color: string } | null) => void;
  selected: { type: "area" | "camera"; id: string } | null;
  onSelect: (sel: { type: "area" | "camera"; id: string } | null) => void;
  onCommitArea: (points: [number, number][], color: string) => void;
  onMovePlacement: (cameraId: string, x: number, y: number) => void;
  onRotatePlacement: (cameraId: string, deg: number) => void;
  /** An area being reshaped: its working outline, drawn with draggable corners. */
  reshape?: { id: string; points: [number, number][] } | null;
  onReshape?: (points: [number, number][]) => void;
  /** A camera being adjusted: it drags straight away; everything else is locked. */
  editCameraId?: string | null;
}) {
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const [hover, setHover] = React.useState<{ x: number; y: number } | null>(null);
  const [draggingCam, setDraggingCam] = React.useState<string | null>(null);
  // Reshape gestures: drag one corner, or drag the whole shape.
  const [shapeDrag, setShapeDrag] = React.useState<
    | { kind: "vertex"; i: number }
    | { kind: "body"; start: [number, number]; orig: [number, number][] }
    | null
  >(null);

  /*
   * Cameras only move or turn in edit mode (Edit on the camera's row). Outside
   * it a click just selects the marker, so nothing can be nudged by accident.
   */
  function endCameraGesture() {
    setDraggingCam(null);
    setShapeDrag(null);
  }

  function getNormalizedPoint(e: React.MouseEvent<SVGElement>): [number, number] {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const rect = svg.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    return [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))];
  }

  function handleSvgClick(e: React.MouseEvent<SVGElement>) {
    // While reshaping, clicks belong to the handles; the background does nothing.
    if (reshape || editCameraId) return;
    const [x, y] = getNormalizedPoint(e);
    if (tool === "draw-area") {
      const points = drafting?.points ?? [];
      const color = drafting?.color ?? AREA_PALETTE[site.areas.length % AREA_PALETTE.length];
      // Auto-close: clicking near the first point (with ≥3 points) completes the polygon.
      if (points.length >= 3) {
        const [fx, fy] = points[0];
        if (Math.hypot(x - fx, y - fy) < 0.03) {
          onCommitArea(points, color);
          onSetDrafting(null);
          return;
        }
      }
      onSetDrafting({ points: [...points, [x, y]], color });
    } else {
      onSelect(null);
    }
  }

  function handleSvgDoubleClick() {
    if (tool === "draw-area" && drafting && drafting.points.length >= 3) {
      onCommitArea(drafting.points, drafting.color);
      onSetDrafting(null);
    }
  }

  function handleMouseMove(e: React.MouseEvent<SVGElement>) {
    if (tool === "draw-area") {
      const [x, y] = getNormalizedPoint(e);
      setHover({ x, y });
    } else {
      setHover(null);
    }
    if (draggingCam) {
      const [x, y] = getNormalizedPoint(e);
      onMovePlacement(draggingCam, x, y);
    }
    if (shapeDrag && reshape && onReshape) {
      const [x, y] = getNormalizedPoint(e);
      if (shapeDrag.kind === "vertex") {
        onReshape(reshape.points.map((pt, i) => (i === shapeDrag.i ? [x, y] : pt)));
      } else {
        // Move the whole outline, stopping at the plan's edges.
        const xs = shapeDrag.orig.map((pt) => pt[0]), ys = shapeDrag.orig.map((pt) => pt[1]);
        const dx = Math.max(-Math.min(...xs), Math.min(1 - Math.max(...xs), x - shapeDrag.start[0]));
        const dy = Math.max(-Math.min(...ys), Math.min(1 - Math.max(...ys), y - shapeDrag.start[1]));
        onReshape(shapeDrag.orig.map(([px, py]) => [px + dx, py + dy]));
      }
    }
  }

  const aspect = site.floorPlan ? site.floorPlan.width / site.floorPlan.height : 1.5;
  const selCam = selected?.type === "camera" ? siteCameras.find((c) => c.id === selected.id) : undefined;
  const selPlacement = selCam ? site.cameraPlacements[selCam.id] : undefined;

  return (
    /* Sized by its parent's size container: as large as fits, never stretched,
       so the image and the 0–100 overlay stay registered. */
    <div data-slot="floor-plan-canvas"
      className={cn(
        "relative overflow-hidden rounded-lg border-2 bg-media select-none",
        tool === "draw-area" ? "border-primary cursor-crosshair" : reshape ? "border-primary/60 cursor-default" : "border-transparent cursor-default"
      )}
      style={{ aspectRatio: aspect, width: `min(100cqw, calc(100cqh * ${aspect}))` }}
    >
      {site.floorPlan && (
        <img src={site.floorPlan.imageUrl ?? undefined} alt="" className="absolute inset-0 size-full object-contain opacity-80" draggable={false} />
      )}

      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        onClick={handleSvgClick}
        onDoubleClick={handleSvgDoubleClick}
        onMouseMove={handleMouseMove}
        onMouseUp={endCameraGesture}
        onMouseLeave={() => { setHover(null); endCameraGesture(); }}
      >
        {/* Areas */}
        {site.areas.filter((a) => a.points.length >= 3).map((a) => {
          const editing = reshape?.id === a.id;
          const pts = editing ? reshape!.points : a.points;
          const isSel = editing || (!reshape && selected?.type === "area" && selected.id === a.id);
          const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length * 100;
          const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length * 100;
          return (
            <g key={a.id}
              style={{
                cursor: editing ? (shapeDrag?.kind === "body" ? "grabbing" : "move") : tool === "select" && !reshape ? "pointer" : "inherit",
                pointerEvents: (reshape && !editing) || editCameraId ? "none" : undefined,
                opacity: (reshape && !editing) || editCameraId ? 0.45 : 1,
              }}
              onClick={(e) => {
                if (tool === "select" && !reshape) {
                  e.stopPropagation();
                  onSelect({ type: "area", id: a.id });
                }
              }}
              onMouseDown={(e) => {
                if (!editing) return;
                e.stopPropagation();
                setShapeDrag({ kind: "body", start: getNormalizedPoint(e), orig: reshape!.points });
              }}>
              <polygon
                points={pts.map(([x, y]) => `${x * 100},${y * 100}`).join(" ")}
                fill={a.color} fillOpacity={editing ? 0.28 : isSel ? 0.32 : 0.18}
                stroke={a.color} strokeOpacity={isSel ? 1 : 0.7} strokeWidth={isSel ? 0.6 : 0.35}
                strokeDasharray={editing ? "1.6 1" : undefined}
              />
              <text x={cx} y={cy}
                textAnchor="middle" dominantBaseline="middle"
                fill="rgba(255,255,255,0.95)" fontSize="2" fontWeight="700"
                pointerEvents="none"
              >
                {a.name}
              </text>
            </g>
          );
        })}

        {/* Drafting polygon */}
        {drafting && drafting.points.length > 0 && (
          <g>
            {drafting.points.length >= 2 && (
              <polyline
                points={drafting.points.map(([x, y]) => `${x * 100},${y * 100}`).join(" ")}
                fill="none" stroke={drafting.color} strokeOpacity={0.9} strokeWidth={0.45}
              />
            )}
            {drafting.points.length >= 3 && (
              <polygon
                points={drafting.points.map(([x, y]) => `${x * 100},${y * 100}`).join(" ")}
                fill={drafting.color} fillOpacity={0.16}
                stroke={drafting.color} strokeOpacity={0.9} strokeWidth={0.45}
                strokeDasharray="1.5 1.5"
              />
            )}
            {hover && (
              <line
                x1={drafting.points[drafting.points.length - 1][0] * 100}
                y1={drafting.points[drafting.points.length - 1][1] * 100}
                x2={hover.x * 100} y2={hover.y * 100}
                stroke={drafting.color} strokeOpacity={0.6} strokeWidth={0.35} strokeDasharray="1 1"
              />
            )}
            {drafting.points.map(([x, y], i) => (
              <circle key={i} cx={x * 100} cy={y * 100} r={0.7} fill={drafting.color} stroke="#fff" strokeWidth={0.2} />
            ))}
          </g>
        )}

        {/* Cameras */}
        {siteCameras.map((c) => {
          const p = site.cameraPlacements[c.id];
          if (!p) return null;
          const isSel = selected?.type === "camera" && selected.id === c.id;
          const cs = CAMERA_STATUS_STYLES[c.status];
          return (
            <g key={c.id}
              style={{
                cursor: tool !== "select" ? "inherit" : draggingCam === c.id ? "grabbing" : "pointer",
                pointerEvents: reshape || (editCameraId && editCameraId !== c.id) ? "none" : undefined,
                opacity: reshape || (editCameraId && editCameraId !== c.id) ? 0.45 : 1,
              }}
              onClick={(e) => { if (tool === "select") { e.stopPropagation(); onSelect({ type: "camera", id: c.id }); } }}
              onMouseDown={(e) => {
                if (tool !== "select") return;
                e.stopPropagation();
                onSelect({ type: "camera", id: c.id });
                // Only the camera being edited can be dragged.
                if (editCameraId === c.id) setDraggingCam(c.id);
              }}
            >
              <CameraMarker
                cx={p.x * 100} cy={p.y * 100}
                rotation={p.rotation}
                color={cs.markerFill}
                isSelected={isSel}
                scale={isSel ? 1.25 : 1}
                fovAngle={p.fovAngle ?? 90}
                range={p.range ?? 14}
              />
            </g>
          );
        })}

        {/* Rotation handle for selected camera */}
        {selCam && selPlacement && editCameraId === selCam.id && (
          <RotationHandle
            cx={selPlacement.x * 100}
            cy={selPlacement.y * 100}
            rotation={selPlacement.rotation}
            onChange={(deg) => onRotatePlacement(selCam.id, deg)}
          />
        )}

        {/* Reshape handles — corners drag, the small + on each edge adds a
            corner, double-clicking a corner removes it (min. 3). Drawn as
            ellipses so they stay round on a stretched 0–100 viewBox. */}
        {reshape && onReshape && (() => {
          const color = site.areas.find((a) => a.id === reshape.id)?.color ?? "currentColor";
          const pts = reshape.points;
          const r = 1.5;
          return (
            <g data-slot="floor-plan-reshape-handles">
              {pts.map(([x, y], i) => {
                const [nx, ny] = pts[(i + 1) % pts.length];
                const mx = ((x + nx) / 2) * 100, my = ((y + ny) / 2) * 100;
                return (
                  <g key={`m${i}`} style={{ cursor: "copy" }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const next = [...pts.slice(0, i + 1), [(x + nx) / 2, (y + ny) / 2] as [number, number], ...pts.slice(i + 1)];
                      onReshape(next);
                      setShapeDrag({ kind: "vertex", i: i + 1 });
                    }}>
                    <ellipse cx={mx} cy={my} rx={(r * 0.75) / aspect} ry={r * 0.75}
                      fill="var(--card)" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                    <path d={`M ${mx - 0.55 / aspect} ${my} H ${mx + 0.55 / aspect} M ${mx} ${my - 0.55} V ${my + 0.55}`}
                      stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
                  </g>
                );
              })}
              {pts.map(([x, y], i) => (
                <ellipse key={`v${i}`} cx={x * 100} cy={y * 100} rx={r / aspect} ry={r}
                  fill={color} stroke="var(--card)" strokeWidth={2} vectorEffect="non-scaling-stroke"
                  style={{ cursor: shapeDrag?.kind === "vertex" && shapeDrag.i === i ? "grabbing" : "grab" }}
                  onMouseDown={(e) => { e.stopPropagation(); setShapeDrag({ kind: "vertex", i }); }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (pts.length > 3) onReshape(pts.filter((_, j) => j !== i));
                  }}
                />
              ))}
            </g>
          );
        })()}
      </svg>

    </div>
  );
}

/* ── Empty floor plan ────────────────────────────────────────────────── */

function FloorPlanEmpty({
  onUpload, onUseSample, highlightUpload = false,
}: { onUpload: (url: string, name: string) => void; onUseSample: () => void; highlightUpload?: boolean }) {
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") onUpload(reader.result, file.name); };
    reader.readAsDataURL(file);
    e.target.value = "";
  }
  return (
    <div data-slot="floor-plan-empty" className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-card py-16">
      <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
        <UploadCloud className="size-6 text-primary-ink" />
      </div>
      <h3 className="text-md font-bold text-foreground">Upload a Floor Plan</h3>
      <p className="max-w-md text-center text-sm text-muted-foreground">
        Upload a plan to draw area polygons and place cameras directly on it.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <CoachMark active={highlightUpload} message="Start here — upload your floor plan to begin mapping this site.">
          <Button onClick={() => fileRef.current?.click()} className="gap-1.5">
            <UploadCloud className="size-3.5" />
            Upload
          </Button>
        </CoachMark>
        <Button variant="outline" onClick={onUseSample} className="gap-1.5">
          <ImageIcon className="size-3.5" />
          Use Sample
        </Button>
        {/* eslint-disable-next-line no-restricted-syntax -- hidden file input, no visible UI */}
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={handleFile} />
      </div>
    </div>
  );
}

/* ── Edit / Delete modals ────────────────────────────────────────────── */

const HEX_RE = /^#[0-9a-f]{6}$/i;

/** Normalise "dd7224", "#DD7224" or "#d72" to "#DD7224"; null when it isn't a colour. */
function normaliseHex(raw: string): string | null {
  let v = raw.trim().replace(/^#?/, "#");
  if (/^#[0-9a-f]{3}$/i.test(v)) v = "#" + v.slice(1).split("").map((ch) => ch + ch).join("");
  return HEX_RE.test(v) ? v.toUpperCase() : null;
}

/* ── Colour picker (themed) ────────────────────────────────────────────
   Replaces the browser's own picker, which ignores the app theme. A
   saturation/brightness pad, a hue bar and the screen eyedropper where the
   browser offers one. Colour maths only — the chrome uses theme tokens. */

type Hsv = { h: number; s: number; v: number };

function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const f = (k: number) => {
    const kk = (k + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(kk, 4 - kk, 1))) * 255);
  };
  return "#" + [f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
}

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

function ColourPickerPanel({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  // Keep HSV locally so the hue survives greys and black (where hex loses it).
  const [hsv, setHsv] = React.useState<Hsv>(() => hexToHsv(value));
  const [lastHex, setLastHex] = React.useState(value);
  if (value.toUpperCase() !== lastHex.toUpperCase()) {
    setLastHex(value);
    setHsv(hexToHsv(value));
  }
  function emit(next: Hsv) {
    setHsv(next);
    const hex = hsvToHex(next);
    setLastHex(hex);
    onChange(hex);
  }

  function track(e: React.PointerEvent<HTMLDivElement>, apply: (fx: number, fy: number) => void) {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const at = (ev: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      apply(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)));
    };
    at(e);
    const move = (ev: PointerEvent) => at(ev);
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  const EyeDropper = (globalThis as { EyeDropper?: EyeDropperCtor }).EyeDropper;
  async function sample() {
    if (!EyeDropper) return;
    try {
      const { sRGBHex } = await new EyeDropper().open();
      const v = normaliseHex(sRGBHex);
      if (v) onChange(v);
    } catch { /* dismissed */ }
  }

  const hueColour = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const current = hsvToHex(hsv);
  const rgb = [1, 3, 5].map((i) => parseInt(current.slice(i, i + 2), 16));

  return (
    <div data-slot="colour-picker" className="space-y-3">
      {/* Saturation (x) × brightness (y) */}
      <div
        data-slot="colour-picker-pad"
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
        className="relative h-36 cursor-crosshair touch-none rounded-md border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        // Pure colour maths: white→hue across, transparent→black down.
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColour})` }}
        onPointerDown={(e) => track(e, (fx, fy) => emit({ ...hsv, s: fx, v: 1 - fy }))}
        onKeyDown={(e) => {
          const st = e.shiftKey ? 0.1 : 0.02;
          const k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[e.key];
          if (!k) return;
          e.preventDefault();
          emit({ ...hsv, s: Math.max(0, Math.min(1, hsv.s + k[0])), v: Math.max(0, Math.min(1, hsv.v + k[1])) });
        }}
      >
        <span
          className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-media-foreground/85 shadow-raised"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current }}
        />
      </div>

      {/* Hue */}
      <div
        data-slot="colour-picker-hue"
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        className="relative h-3 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
        onPointerDown={(e) => track(e, (fx) => emit({ ...hsv, h: Math.min(359.9, fx * 360) }))}
        onKeyDown={(e) => {
          const st = e.shiftKey ? 15 : 3;
          const d = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -st : e.key === "ArrowRight" || e.key === "ArrowUp" ? st : 0;
          if (!d) return;
          e.preventDefault();
          emit({ ...hsv, h: (hsv.h + d + 360) % 360 });
        }}
      >
        <span
          className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-media-foreground/85 shadow-raised"
          style={{ left: `${(hsv.h / 360) * 100}%`, background: hueColour }}
        />
      </div>

      <div className="flex items-center gap-2">
        {EyeDropper && (
          <Button variant="outline" size="icon-sm" aria-label="Pick a colour from the screen" title="Pick from screen" onClick={sample}>
            <Pipette className="size-3.5" />
          </Button>
        )}
        <span className="size-8 flex-shrink-0 rounded-md border border-border" style={{ background: current }} aria-hidden />
        <div className="ml-auto grid grid-cols-3 gap-1 text-center">
          {(["R", "G", "B"] as const).map((ch, i) => (
            <div key={ch} className="w-11 rounded-md bg-muted px-1 py-1">
              <p className="font-mono text-xs text-foreground">{rgb[i]}</p>
              <p className="text-3xs font-semibold text-muted-foreground">{ch}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The area's outline, fitted to a small preview — how it reads on the plan. */
function AreaPreview({ points, color, name }: { points: [number, number][]; color: string; name: string }) {
  const drawn = points.length >= 3;
  const xs = points.map((pt) => pt[0]);
  const ys = points.map((pt) => pt[1]);
  const minX = drawn ? Math.min(...xs) : 0, maxX = drawn ? Math.max(...xs) : 1;
  const minY = drawn ? Math.min(...ys) : 0, maxY = drawn ? Math.max(...ys) : 1;
  const w = Math.max(maxX - minX, 0.001), h = Math.max(maxY - minY, 0.001);
  // Fit the shape into a 200×88 box with a margin, keeping its proportions.
  const scale = Math.min(168 / w, 64 / h);
  const ox = (200 - w * scale) / 2, oy = (88 - h * scale) / 2;
  const poly = drawn
    ? points.map(([x, y]) => `${ox + (x - minX) * scale},${oy + (y - minY) * scale}`).join(" ")
    : "40,14 160,14 160,74 40,74";
  return (
    <div data-slot="edit-area-preview" className="relative overflow-hidden rounded-lg border border-border bg-media">
      <svg viewBox="0 0 200 88" className="block h-[88px] w-full" aria-hidden>
        <polygon points={poly} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={1.5}
          strokeDasharray={drawn ? undefined : "4 3"} strokeLinejoin="round" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center px-6">
        <span className="truncate text-sm font-semibold text-media-foreground/85">{name || "Untitled area"}</span>
      </div>
      {!drawn && (
        <span className="absolute bottom-1.5 right-2 text-2xs text-media-foreground/85">Not drawn yet</span>
      )}
    </div>
  );
}

export function EditAreaModal({ area, open, onClose, onSave, reshaped = false }: {
  area: AreaShape | null; open: boolean; onClose: () => void; onSave: (patch: Partial<AreaShape>) => void;
  /** The outline was just edited on the plan — this pop-up is the final check before saving it. */
  reshaped?: boolean;
}) {
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(AREA_PALETTE[0]);
  const [hexDraft, setHexDraft] = React.useState(AREA_PALETTE[0]);
  const [nameErr, setNameErr] = React.useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  // Load the area's values when the modal opens (or the area changes while open).
  const [prevLoad, setPrevLoad] = React.useState<{ open: boolean; area: AreaShape | null }>({ open: false, area: null });
  if (prevLoad.open !== open || prevLoad.area !== area) {
    setPrevLoad({ open, area });
    if (open && area) { setName(area.name); setColor(area.color.toUpperCase()); setHexDraft(area.color.toUpperCase()); setNameErr(null); }
  }
  if (!area) return null;
  const isPreset = AREA_PALETTE.some((c) => c.toUpperCase() === color.toUpperCase());
  const hexValid = normaliseHex(hexDraft) !== null;
  const dirty = reshaped || name !== area.name || color.toUpperCase() !== area.color.toUpperCase();

  function choose(c: string) {
    const v = c.toUpperCase();
    setColor(v);
    setHexDraft(v);
  }
  function handleSave() {
    if (!name.trim()) { setNameErr("Area name is required."); return; }
    onSave({ name: name.trim(), color });
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader
          title={reshaped ? "Confirm Area Changes" : "Edit Area"}
          description={reshaped ? "Check the new outline, name and colour, then save." : "Rename the area or change its colour on the floor plan."}
        />
        <ModalBody className="space-y-4">
          <div className="space-y-1.5">
            <AreaPreview points={area.points} color={color} name={name.trim()} />
            {reshaped && (
              <p data-slot="edit-area-reshaped-note" className="flex items-center gap-1.5 text-2xs text-muted-foreground">
                <Edit3 className="size-3 text-primary-ink" /> New shape · {area.points.length} corners. Close this to keep adjusting it.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="edit-area-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Area Name</label>
            <Input id="edit-area-name" value={name} maxLength={40}
              onChange={(e) => { setName(e.target.value); if (nameErr) setNameErr(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" && dirty) handleSave(); }}
              aria-invalid={!!nameErr} className="h-9 text-base" />
            {nameErr && <p className="mt-1 text-xs text-severity-critical">{nameErr}</p>}
          </div>

          <div data-slot="edit-area-colour">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Colour</p>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Area colour">
              {AREA_PALETTE.map((c) => {
                const on = color.toUpperCase() === c.toUpperCase();
                return (
                  <ItemButton
                    variant="plain"
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`Colour ${c}`}
                    title={c}
                    onClick={() => choose(c)}
                    className={cn(
                      "size-7 justify-center gap-0 rounded-full p-0 ring-offset-2 ring-offset-background transition-shadow duration-[var(--duration-fast)]",
                      on ? "ring-2 ring-foreground" : "hover:ring-2 hover:ring-foreground/30",
                    )}
                    // Swatch fill is the area's own colour value from the palette data.
                    style={{ background: c }}
                  >
                    {on && <Check className="size-3.5 text-status-foreground" />}
                  </ItemButton>
                );
              })}
              <span className="mx-0.5 h-5 border-l border-border" aria-hidden />
              {/* Custom — opens the colour picker; shows the custom colour once chosen. */}
              <ItemButton
                variant="plain"
                type="button"
                role="radio"
                aria-checked={!isPreset}
                aria-label="Custom colour"
                title="Custom colour"
                onClick={() => setPickerOpen(true)}
                className={cn(
                  "size-7 justify-center gap-0 rounded-full p-0 ring-offset-2 ring-offset-background transition-shadow duration-[var(--duration-fast)]",
                  isPreset
                    ? "border border-dashed border-muted-foreground/60 text-muted-foreground hover:border-foreground hover:text-foreground"
                    : "ring-2 ring-foreground",
                )}
                style={isPreset ? undefined : { background: color }}
              >
                {isPreset ? <Plus className="size-3.5" /> : <Pipette className="size-3.5 text-status-foreground" />}
              </ItemButton>
            </div>

            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverAnchor asChild>
            <div className="mt-3 flex items-center gap-2">
              <span className="size-9 flex-shrink-0 rounded-md border border-border" style={{ background: hexValid ? normaliseHex(hexDraft)! : color }} aria-hidden />
              <div className="relative flex-1">
                <Input
                  aria-label="Hex colour"
                  value={hexDraft}
                  maxLength={7}
                  spellCheck={false}
                  onChange={(e) => {
                    setHexDraft(e.target.value);
                    const v = normaliseHex(e.target.value);
                    if (v && v.length === 7 && e.target.value.replace("#", "").length === 6) setColor(v);
                  }}
                  onBlur={() => { const v = normaliseHex(hexDraft); if (v) choose(v); else setHexDraft(color); }}
                  aria-invalid={!hexValid}
                  className="h-9 font-mono text-base uppercase"
                />
              </div>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 gap-1.5 text-sm">
                  <Pipette className="size-3.5" /> Pick
                </Button>
              </PopoverTrigger>
            </div>
            </PopoverAnchor>
            <PopoverContent align="end" side="bottom" sideOffset={6} className="z-[var(--z-popover)] w-64 p-3"
              onOpenAutoFocus={(e) => e.preventDefault()}>
              <ColourPickerPanel value={color} onChange={choose} />
            </PopoverContent>
            </Popover>
            {!hexValid && <p className="mt-1 text-xs text-severity-critical">Use a hex colour like #DD7224.</p>}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button size="sm" disabled={!dirty || !hexValid} onClick={handleSave}>{reshaped ? "Save Area" : "Save Changes"}</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/** Fallback window for sites seeded before operating hours existed. */
const DEFAULT_OPERATING_HOURS = { from: "08:00", to: "18:00" };

export function EditSiteModal({ site, open, onClose, onSave }: { site: SiteData | null; open: boolean; onClose: () => void; onSave: (patch: Partial<SiteData>) => void }) {
  const [name, setName] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [timezone, setTimezone] = React.useState(DEFAULT_TIMEZONE);
  const [opFrom, setOpFrom] = React.useState(DEFAULT_OPERATING_HOURS.from);
  const [opTo, setOpTo] = React.useState(DEFAULT_OPERATING_HOURS.to);
  const [errors, setErrors] = React.useState<{ name?: string; address?: string }>({});
  // Load the site's values when the modal opens (or the site changes while open).
  const [prevLoad, setPrevLoad] = React.useState<{ open: boolean; site: SiteData | null }>({ open: false, site: null });
  if (prevLoad.open !== open || prevLoad.site !== site) {
    setPrevLoad({ open, site });
    if (open && site) {
      setName(site.name); setAddress(site.address); setDescription(site.description ?? ""); setTimezone(site.timezone);
      setOpFrom(site.operatingHours?.from ?? DEFAULT_OPERATING_HOURS.from);
      setOpTo(site.operatingHours?.to ?? DEFAULT_OPERATING_HOURS.to);
      setErrors({});
    }
  }
  if (!site) return null;
  const dirty = name !== site.name || address !== site.address || description !== (site.description ?? "") || timezone !== site.timezone
    || opFrom !== (site.operatingHours?.from ?? DEFAULT_OPERATING_HOURS.from)
    || opTo !== (site.operatingHours?.to ?? DEFAULT_OPERATING_HOURS.to);
  function handleSave() {
    const next: { name?: string; address?: string } = {};
    if (!name.trim()) next.name = "Site name is required.";
    if (!address.trim()) next.address = "Site address is required.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSave({ name: name.trim(), address: address.trim(), description: description.trim() || undefined, timezone, operatingHours: { from: opFrom, to: opTo } });
  }
  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Edit Site"
          description="Update the site's name, address, timezone and operating hours."
        />
        <ModalBody className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Site Name</label>
            <Input value={name} onChange={(e) => { setName(e.target.value); if (errors.name) setErrors((p) => ({ ...p, name: undefined })); }}
              aria-invalid={!!errors.name} placeholder="e.g. Astra HQ" className="h-9 text-base" />
            {errors.name && <p className="mt-1 text-xs text-severity-critical">{errors.name}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Address</label>
            <Input value={address} onChange={(e) => { setAddress(e.target.value); if (errors.address) setErrors((p) => ({ ...p, address: undefined })); }}
              aria-invalid={!!errors.address} placeholder="8 Marina Boulevard, Singapore 018984" className="h-9 text-base" />
            {errors.address && <p className="mt-1 text-xs text-severity-critical">{errors.address}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Timezone</label>
            <Select value={timezone} onValueChange={(v) => setTimezone(v)}>
              <SelectTrigger className="h-9 w-full text-base">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                {TIMEZONES.map((tz) => <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Operating Hours</label>
            <div className="flex items-center gap-2">
              <TimeSelect value={opFrom} onChange={setOpFrom} aria-label="Opening time" className="min-w-0 flex-1" />
              <span className="text-sm text-muted-foreground">to</span>
              <TimeSelect value={opTo} onChange={setOpTo} aria-label="Closing time" className="min-w-0 flex-1" />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description (Optional)</label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
              placeholder="A short description of this site…"
              className="w-full text-base" />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button size="sm" disabled={!dirty} onClick={handleSave}>Save Changes</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export function DeleteSiteModal({ site, open, onClose, onConfirm }: { site: SiteData | null; open: boolean; onClose: () => void; onConfirm: () => void }) {
  const [confirm, setConfirm] = React.useState("");
  // Clear the confirmation each time the modal opens.
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setConfirm("");
  }
  if (!site) return null;
  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader title={`Delete ${site.name}?`} />
        <ModalBody className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Are you sure you want to delete <strong className="text-foreground">{site.name}</strong>? Its{" "}
            <strong className="text-foreground">{site.areas.length}</strong> area{site.areas.length === 1 ? "" : "s"} and floor plan go too;
            its cameras stay, unassigned.
          </p>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Type <span className="font-mono normal-case text-foreground">{site.name}</span> to confirm
            </label>
            <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-9 text-base" />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="destructive" size="sm" disabled={confirm.trim() !== site.name} onClick={onConfirm}>
            Delete Site
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Update Site menu ──────────────────────────────────────────────────
   Same build as the case drawer's "Update Case" menu: a popover opening
   upward, an uppercase group label, and plain item rows. */

function UpdateSiteMenu({ onEditSite, onEditFloorPlan }: { onEditSite: () => void; onEditFloorPlan: () => void }) {
  const [open, setOpen] = React.useState(false);
  const item = (icon: React.ReactNode, label: string, handler: () => void) => (
    <ItemButton variant="plain" onClick={() => { setOpen(false); handler(); }}
      className="gap-2.5 rounded-md px-3 py-2 text-base text-foreground transition-colors hover:bg-muted">
      {icon}
      {label}
    </ItemButton>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" className="gap-1.5 text-sm">
          Update Site
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent data-slot="site-drawer-update-menu" align="start" side="top" className="w-52 p-1.5">
        <div className="mb-1 px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Site</div>
        {item(<Edit3 className="size-3.5" />, "Edit Site", onEditSite)}
        {item(<MapIcon className="size-3.5" />, "Edit Floor Plan", onEditFloorPlan)}
      </PopoverContent>
    </Popover>
  );
}

/* ── Drawer ──────────────────────────────────────────────────────────── */

export function SiteDetailDrawer({ siteId, open, onClose, initialEdit = false }: { siteId: string | null; open: boolean; onClose: () => void; initialEdit?: boolean }) {
  const {
    sites, setFloorPlan, addArea, updateArea, deleteArea,
    placeCamera, updatePlacement, removePlacement, updateSite, deleteSite,
  } = useSitesStore();
  const cameras = useCamerasStore((s) => s.cameras);
  const site = siteId ? sites.find((s) => s.id === siteId) ?? null : null;

  const [floorPlanOpen, setFloorPlanOpen] = React.useState(false);
  const [tool, setTool] = React.useState<Tool>("select");
  const [drafting, setDrafting] = React.useState<{ points: [number, number][]; color: string } | null>(null);
  const [selected, setSelected] = React.useState<{ type: "area" | "camera"; id: string } | null>(null);
  const [editAreaTarget, setEditAreaTarget] = React.useState<AreaShape | null>(null);
  // Open the Edit Site modal straight away when launched from the table "Edit Site" action.
  const [editSiteOpen, setEditSiteOpen] = React.useState(open && initialEdit);
  const [deleteSiteOpen, setDeleteSiteOpen] = React.useState(false);
  const [pendingCameraId, setPendingCameraId] = React.useState<string | null>(null);

  // Reset the drawer whenever it opens or switches to another site.
  const [prevOpenState, setPrevOpenState] = React.useState({ open, siteId, initialEdit });
  if (prevOpenState.open !== open || prevOpenState.siteId !== siteId || prevOpenState.initialEdit !== initialEdit) {
    const openOrSiteChanged = prevOpenState.open !== open || prevOpenState.siteId !== siteId;
    setPrevOpenState({ open, siteId, initialEdit });
    if (open && initialEdit) setEditSiteOpen(true);
    if (openOrSiteChanged && open) {
      setFloorPlanOpen(false);
      setTool("select");
      setDrafting(null);
      setSelected(null);
      setPendingCameraId(null);
    }
  }

  // Leaving the draw-area tool discards any half-drawn area.
  const [prevTool, setPrevTool] = React.useState(tool);
  if (tool !== prevTool) {
    setPrevTool(tool);
    if (tool !== "draw-area") setDrafting(null);
  }

  React.useEffect(() => {
    // When a pending camera is set, auto-drop near the centre of the canvas.
    if (!pendingCameraId || !site || !site.floorPlan) return;
    const camId = pendingCameraId;
    const sid = site.id;
    const t = setTimeout(() => {
      placeCamera(sid, camId, { x: 0.5, y: 0.5, rotation: 0 });
      setSelected({ type: "camera", id: camId });
      setPendingCameraId(null);
      toast.success("Camera placed", { description: "Drag the icon to position · rotate via the orange handle." });
    }, 50);
    return () => clearTimeout(t);
  }, [pendingCameraId, site, placeCamera]);

  if (!site) return null;
  const siteCameras = cameras.filter((c) => c.siteId === site.id);
  const onlineCount = siteCameras.filter((c) => c.status === "online").length;
  const placedCount = Object.keys(site.cameraPlacements).filter((cid) => siteCameras.some((c) => c.id === cid)).length;

  function commitArea(points: [number, number][], color: string) {
    if (selected?.type === "area" && site!.areas.find((a) => a.id === selected.id && a.points.length === 0)) {
      updateArea(site!.id, selected.id, { points, color });
      toast.success("Area shape saved");
      setSelected(null);
    } else {
      const id = uid("area");
      const name = `Area ${site!.areas.length + 1}`;
      addArea(site!.id, { id, name, color, points });
      setSelected({ type: "area", id });
      // Inline renaming is gone — send the user straight to Edit Area to name it.
      setEditAreaTarget({ id, name, color, points });
    }
    setTool("select");
  }

  function handleFloorPlanUpload(url: string, name: string) {
    setFloorPlan(site!.id, { imageUrl: url, label: name.replace(/\.[^.]+$/, ""), width: 1200, height: 800 });
    if (site!.status === "setup") updateSite(site!.id, { status: "active" });
    toast.success("Floor plan uploaded");
  }
  function handleSampleFloorPlan() {
    setFloorPlan(site!.id, { imageUrl: generatedFloorPlan(), label: "Sample Blueprint", width: 1200, height: 800 });
    if (site!.status === "setup") updateSite(site!.id, { status: "active" });
    toast.success("Sample floor plan applied");
  }
  function handleDeleteFloorPlan() {
    setFloorPlan(site!.id, null);
    toast.success("Floor plan removed");
  }

  function startNewArea() {
    setFloorPlanOpen(true);
    setTool("draw-area");
    setDrafting({ points: [], color: AREA_PALETTE[site!.areas.length % AREA_PALETTE.length] });
    toast.message("Drawing mode", { description: "Click points on the floor plan · double-click to close." });
  }

  function startPlaceCamera(cameraId: string) {
    if (!site!.floorPlan) { toast.error("Upload a floor plan first"); return; }
    setPendingCameraId(cameraId);
    setFloorPlanOpen(true);
  }

  function selectArea(id: string) {
    setSelected({ type: "area", id });
    const a = site!.areas.find((x) => x.id === id);
    if (a && a.points.length === 0 && site!.floorPlan) {
      setFloorPlanOpen(true);
      setTool("draw-area");
      setDrafting({ points: [], color: a.color });
      toast.message(`Draw the shape for "${a.name}"`, { description: "Click to add points · double-click to close." });
    }
  }

  function confirmDeleteSite() {
    setDeleteSiteOpen(false);
    deleteSite(site!.id);
    onClose();
    toast.success(`${site!.name} deleted`);
  }

  return (
    <DetailDrawer open={open} onOpenChange={(v) => !v && onClose()} size="lg">
        {/* Header — site title with identifying metadata. */}
        <DetailDrawerHeader data-slot="site-detail-drawer-header">
          <DetailDrawerTitle className="leading-snug">{site.name}</DetailDrawerTitle>
          <DetailDrawerDescription>
            {site.id} · {site.address || "No address yet"} · {site.timezone}
          </DetailDrawerDescription>
        </DetailDrawerHeader>

        <DetailDrawerBody data-slot="site-detail-drawer-body">
          <OverviewTab site={site} siteCameras={siteCameras} onlineCount={onlineCount} placedCount={placedCount} />
        </DetailDrawerBody>

        {/* Floor plan lives in its own modal so the editor gets the full width
            it needs instead of being squeezed into the drawer. */}
        <FloorPlanModal
          open={floorPlanOpen}
          onClose={() => {
            setFloorPlanOpen(false);
            setTool("select");
            setDrafting(null);
            setPendingCameraId(null);
          }}
          site={site}
          siteCameras={siteCameras}
          unplacedCameras={siteCameras.filter((c) => !site.cameraPlacements[c.id])}
          tool={tool}
          setTool={setTool}
          drafting={drafting}
          setDrafting={setDrafting}
          pendingCameraId={pendingCameraId}
          setPendingCameraId={setPendingCameraId}
          selected={selected}
          setSelected={setSelected}
          onStartNewArea={startNewArea}
          onPlaceCamera={startPlaceCamera}
          onCommitArea={commitArea}
          onMovePlacement={(id, x, y) => updatePlacement(site.id, id, { x, y })}
          onRotatePlacement={(id, deg) => updatePlacement(site.id, id, { rotation: deg })}
          onSelectArea={selectArea}
          onEditArea={(a) => setEditAreaTarget(a)}
          onDeleteArea={(id) => {
            deleteArea(site.id, id);
            toast.success("Area deleted");
            if (selected?.type === "area" && selected.id === id) setSelected(null);
          }}
          onRemovePlacement={(id) => {
            removePlacement(site.id, id);
            toast.success("Camera removed from plan");
            if (selected?.type === "camera" && selected.id === id) setSelected(null);
          }}
          onFloorPlanUpload={handleFloorPlanUpload}
          onSampleFloorPlan={handleSampleFloorPlan}
          onDeleteFloorPlan={handleDeleteFloorPlan}
        />

        <EditAreaModal area={editAreaTarget} open={!!editAreaTarget} onClose={() => setEditAreaTarget(null)}
          reshaped={!!editAreaTarget && JSON.stringify(site.areas.find((a) => a.id === editAreaTarget.id)?.points ?? []) !== JSON.stringify(editAreaTarget.points)}
          onSave={(patch) => {
            // The target carries the outline from the floor-plan reshape (unchanged otherwise).
            if (editAreaTarget) updateArea(site.id, editAreaTarget.id, { ...patch, points: editAreaTarget.points });
            setEditAreaTarget(null);
            toast.success("Area updated");
          }} />
        <EditSiteModal site={editSiteOpen ? site : null} open={editSiteOpen} onClose={() => setEditSiteOpen(false)}
          onSave={(patch) => { updateSite(site.id, patch); setEditSiteOpen(false); toast.success("Site updated"); }} />
        <DeleteSiteModal site={deleteSiteOpen ? site : null} open={deleteSiteOpen} onClose={() => setDeleteSiteOpen(false)}
          onConfirm={confirmDeleteSite} />

        {/* Footer */}
        <DetailDrawerFooter data-slot="site-detail-drawer-footer" className="gap-2">
          <DetailDrawerFooterStart className="gap-2">
            {/* One entry point for both edits: the site's details, or its floor
                plan (which opens in its own full-width modal). */}
            <UpdateSiteMenu onEditSite={() => setEditSiteOpen(true)} onEditFloorPlan={() => setFloorPlanOpen(true)} />
          </DetailDrawerFooterStart>
          <Button variant="outline" size="sm" className="gap-1.5 border-severity-critical/40 text-sm text-severity-critical hover:bg-severity-critical/10"
            onClick={() => setDeleteSiteOpen(true)}>
            <Trash2 className="size-3.5" />
            Delete Site
          </Button>
        </DetailDrawerFooter>
    </DetailDrawer>
  );
}

/* ── Overview Tab (only counts — no lists) ───────────────────────────── */

function OverviewTab({
  site, siteCameras, onlineCount, placedCount,
}: {
  site: SiteData; siteCameras: CameraData[]; onlineCount: number; placedCount: number;
}) {
  const offline = siteCameras.length - onlineCount;
  const drawn = site.areas.filter((a) => a.points.length >= 3).length;
  const pending = site.areas.filter((a) => a.points.length === 0).length;
  const failed = siteCameras.filter((c) => c.status === "connection-failed").length;
  const offlineOnly = siteCameras.filter((c) => c.status === "offline").length;
  const siteNvrs = MOCK_NVRS.filter((n) => n.siteId === site.id);

  // Expandable health section state — drives both camera + nvr status drawers.
  const [expandedStatus, setExpandedStatus] = React.useState<string | null>(null);
  function toggleStatus(key: string) {
    setExpandedStatus((curr) => (curr === key ? null : key));
  }
  const camerasByStatus = {
    online: siteCameras.filter((c) => c.status === "online"),
    offline: siteCameras.filter((c) => c.status === "offline"),
    failed: siteCameras.filter((c) => c.status === "connection-failed"),
  };

  return (
    <div data-slot="site-detail-overview" className="space-y-5">
      {/* ── Hero floor plan banner (mirrors EventDrawer.DrawerThumb) ── */}
      <div data-slot="site-detail-overview-floor-plan" className="relative h-[360px] overflow-hidden rounded-xl border border-border bg-[linear-gradient(135deg,#2a1a0e_0%,#1a1a1a_100%)]">
        {site.floorPlan?.imageUrl ? (
          <img src={site.floorPlan.imageUrl} alt="" className="absolute inset-0 size-full object-contain opacity-80" />
        ) : null}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {site.areas.filter((a) => a.points.length >= 3).map((a) => (
            <polygon key={a.id}
              points={a.points.map(([x, y]) => `${x * 100},${y * 100}`).join(" ")}
              fill={a.color} fillOpacity={0.22} stroke={a.color} strokeOpacity={0.85} strokeWidth={0.5} />
          ))}
          {siteCameras.map((c) => {
            const p = site.cameraPlacements[c.id];
            if (!p) return null;
            const col = c.status === "online" ? "var(--success)" : "#9CA3AF";
            return <CameraMarker key={c.id} cx={p.x * 100} cy={p.y * 100} rotation={p.rotation} color={col} isSelected={false} scale={0.55}
              fovAngle={p.fovAngle ?? 90} range={p.range ?? 14} />;
          })}
        </svg>

        {/* Top-left meta chip */}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-scrim/65 px-2 py-0.5 text-2xs font-bold uppercase tracking-widest text-media-foreground backdrop-blur-sm">
          <ImageIcon className="size-3" />
          {site.floorPlan ? (site.floorPlan.label ?? "Floor Plan") : "No floor plan"}
        </span>
        {/* Top-right meta chip */}
        <span className="absolute right-3 top-3 rounded bg-scrim/65 px-2 py-0.5 font-mono text-2xs text-media-foreground/85 backdrop-blur-sm">
          {placedCount} / {siteCameras.length} placed
        </span>

        {!site.floorPlan && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageIcon className="size-8 opacity-30" />
            <p className="text-sm">No floor plan uploaded yet</p>
          </div>
        )}

      </div>

      {/* ── Quick counts (Areas + Cameras + Placed) ── */}
      <div data-slot="site-detail-overview-kpis">
        <div className="grid grid-cols-3 gap-2.5">
          <SharedKpiCard compact
            label="Areas"
            value={site.areas.length}
            sub={`${drawn} drawn · ${pending} pending`}
            tone="info"
          />
          <SharedKpiCard compact
            label="Cameras"
            value={siteCameras.length}
            sub={onlineCount > 0 && offline > 0 ? `${onlineCount} online · ${offline} offline`
              : onlineCount > 0 ? `${onlineCount} online`
              : offline > 0 ? `${offline} offline`
              : "—"}
            tone={offline === 0 && siteCameras.length > 0 ? "success" : offline > 0 ? "warning" : "muted"}
          />
          <SharedKpiCard compact
            label="Placed"
            value={<>{placedCount}<span className="text-md text-muted-foreground"> / {siteCameras.length}</span></>}
            sub="On the floor plan"
            tone={placedCount === siteCameras.length && siteCameras.length > 0 ? "success" : "warning"}
          />
        </div>
      </div>

      {/* ── Site Details — directly under quick counts ── */}
      <DetailDrawerSection data-slot="site-detail-overview-details" title="Site Details">
        <DescriptionList columns={2} variant="card">
          <DescriptionItem label="Site ID" mono><span className="text-primary-ink">{site.id}</span></DescriptionItem>
          <DescriptionItem label="Name">{site.name}</DescriptionItem>
          <DescriptionItem label="Address">{site.address || "—"}</DescriptionItem>
          <DescriptionItem label="Timezone">{timezoneLabel(site.timezone)}</DescriptionItem>
          <DescriptionItem label="Operating Hours" mono={!!site.operatingHours}>
            {site.operatingHours ? <>{site.operatingHours.from} – {site.operatingHours.to}</> : undefined}
          </DescriptionItem>
          <DescriptionItem label="Created">{site.createdAtDisplay}</DescriptionItem>
          <DescriptionItem label="Floor Plan">{site.floorPlan ? (site.floorPlan.label ?? "Uploaded") : "Not uploaded"}</DescriptionItem>
          <DescriptionItem label="Description" wide>{site.description || undefined}</DescriptionItem>
        </DescriptionList>
      </DetailDrawerSection>

      {/* ── Camera Health — expandable rows; click a row to see the cameras in that bucket ── */}
      <DetailDrawerSection
        data-slot="site-detail-overview-camera-health"
        title={
          <span className="flex items-center gap-2">
            <Video className="size-3.5 text-info" />
            Camera Health
          </span>
        }
        action={
          <span className="inline-flex items-center gap-1.5 rounded bg-success/15 px-2 py-0.5 text-2xs font-semibold uppercase tracking-wider text-success">
            <span className={cn("size-1.5 rounded-full",
              failed > 0 ? "bg-severity-critical" :
              offlineOnly > 0 ? "bg-muted-foreground" :
              "bg-success"
            )} />
            Live status
          </span>
        }
      >
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {([
            { key: "online",  label: "Online",  dot: "bg-success",          accent: "text-success",       items: camerasByStatus.online },
            { key: "offline", label: "Offline", dot: "bg-muted-foreground", accent: "text-muted-foreground", items: camerasByStatus.offline },
            { key: "failed",  label: "Failed",  dot: "bg-severity-critical",     accent: "text-severity-critical",  items: camerasByStatus.failed },
          ] as const).map((row, i) => {
            const expanded = expandedStatus === row.key;
            const disabled = row.items.length === 0;
            return (
              <div key={row.key} className={cn(i > 0 && "border-t border-border")}>
                <ItemButton variant="plain"
                  onClick={() => !disabled && toggleStatus(row.key)}
                  disabled={disabled}
                  className={cn(
                    "justify-between gap-0 px-4 py-2.5 transition-colors",
                    !disabled && "hover:bg-muted/30",
                    disabled && "cursor-default"
                  )}
                >
                  <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    <span className={cn("size-1.5 rounded-full", row.dot)} />
                    {row.label}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className={cn("font-mono font-bold", row.accent)}>{row.items.length}</span>
                    {!disabled && (
                      <ChevronDown className={cn("size-3 text-muted-foreground transition-transform", expanded && "rotate-180")} />
                    )}
                  </span>
                </ItemButton>
                {expanded && row.items.length > 0 && (
                  <ul className="bg-background/40 px-4 py-2">
                    {row.items.map((c) => (
                      <li key={c.id} className="flex items-center gap-2 py-1 text-xs">
                        <Video className="size-3 flex-shrink-0 text-muted-foreground/60" />
                        <span className="font-mono text-foreground">{c.id}</span>
                        <TruncatedText text={c.name} className="text-muted-foreground" />
                        <span className="ml-auto text-2xs text-muted-foreground">{c.areaName}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </DetailDrawerSection>

      {/* ── NVR Health (one site can have multiple NVRs) ── */}
      <DetailDrawerSection
        data-slot="site-detail-overview-nvr-health"
        title={
          <span className="flex items-center gap-2">
            <HardDrive className="size-3.5 text-info" />
            NVR Health
          </span>
        }
        action={
          <span className="inline-flex items-center gap-1.5 rounded bg-info/15 px-2 py-0.5 text-2xs font-semibold uppercase tracking-wider text-info">
            <HardDrive className="size-3" />
            {siteNvrs.length} unit{siteNvrs.length === 1 ? "" : "s"}
          </span>
        }
      >
        {siteNvrs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card px-4 py-6 text-center text-sm italic text-muted-foreground">
            No NVRs linked to this site.
          </div>
        ) : (
          <div className="space-y-2">
            {siteNvrs.map((n) => {
              const linkedChannels = n.channels.filter((ch) => ch.cameraId).length;
              const usagePct = n.totalStorageGb > 0 ? Math.round((n.usedStorageGb / n.totalStorageGb) * 100) : 0;
              const usageTone = usagePct >= 90 ? "text-severity-critical" : usagePct >= 70 ? "text-warning" : "text-success";
              const statusTone =
                n.status === "online" ? { dot: "bg-success",      txt: "text-success",      label: "Online" } :
                n.status === "offline" ? { dot: "bg-muted-foreground", txt: "text-muted-foreground", label: "Offline" } :
                                         { dot: "bg-severity-critical", txt: "text-severity-critical", label: "Degraded" };
              const expanded = expandedStatus === `nvr-${n.id}`;
              return (
                <div key={n.id} className="overflow-hidden rounded-lg border border-border bg-card">
                  <ItemButton variant="plain"
                    onClick={() => toggleStatus(`nvr-${n.id}`)}
                    className="items-start gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/30"
                  >
                    <div className="flex size-8 flex-shrink-0 items-center justify-center rounded-md bg-info/10 text-info">
                      <HardDrive className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <TruncatedText text={n.name} />
                        <span className={cn("inline-flex items-center gap-1 rounded-full border border-current/30 bg-current/10 px-1.5 py-px text-3xs font-bold uppercase tracking-wider", statusTone.txt)}>
                          <span className={cn("size-1 rounded-full", statusTone.dot)} />
                          {statusTone.label}
                        </span>
                      </p>
                      <TruncatedText
                        title={`${n.id} · ${n.model} · ${n.ipAddress}`}
                        className="mt-0.5 text-2xs text-muted-foreground"
                      >
                        <span className="font-mono">{n.id}</span> · {n.model} · {n.ipAddress}
                      </TruncatedText>
                      <div className="mt-1.5 flex items-center gap-3 text-2xs text-muted-foreground">
                        <span>Channels: <strong className="text-foreground">{linkedChannels}</strong> / {n.channelCount}</span>
                        <span>Storage: <strong className={usageTone}>{usagePct}%</strong></span>
                      </div>
                    </div>
                    <ChevronDown className={cn("mt-1 size-3 flex-shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />
                  </ItemButton>
                  {expanded && (
                    <div className="border-t border-border bg-background/40 px-3.5 py-2">
                      <p className="mb-1 text-3xs font-semibold uppercase tracking-widest text-muted-foreground">Linked channels</p>
                      <ul className="space-y-0.5">
                        {n.channels.filter((ch) => ch.cameraId).map((ch) => (
                          <li key={ch.channel} className="flex items-center gap-2 text-xs">
                            <span className="font-mono text-muted-foreground">Ch&nbsp;{String(ch.channel).padStart(2, "0")}</span>
                            <Video className="size-3 text-muted-foreground/60" />
                            <span className="font-mono text-foreground">{ch.cameraId}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DetailDrawerSection>

    </div>
  );
}

/* ── Floor Plan Modal ────────────────────────────────────────────────── */

export function FloorPlanModal({
  open, onClose,
  site, siteCameras, unplacedCameras, tool, setTool, drafting, setDrafting,
  pendingCameraId, setPendingCameraId, selected, setSelected,
  onStartNewArea, onPlaceCamera, onCommitArea,
  onMovePlacement, onRotatePlacement, onSelectArea, onEditArea, onDeleteArea, onRemovePlacement,
  onFloorPlanUpload, onSampleFloorPlan, onDeleteFloorPlan,
}: {
  open: boolean;
  onClose: () => void;
  site: SiteData;
  siteCameras: CameraData[];
  unplacedCameras: CameraData[];
  tool: Tool;
  setTool: (t: Tool) => void;
  drafting: { points: [number, number][]; color: string } | null;
  setDrafting: (d: { points: [number, number][]; color: string } | null) => void;
  pendingCameraId: string | null;
  setPendingCameraId: (id: string | null) => void;
  selected: { type: "area" | "camera"; id: string } | null;
  setSelected: (sel: { type: "area" | "camera"; id: string } | null) => void;
  onStartNewArea: () => void;
  onPlaceCamera: (cameraId: string) => void;
  onCommitArea: (points: [number, number][], color: string) => void;
  onMovePlacement: (id: string, x: number, y: number) => void;
  onRotatePlacement: (id: string, deg: number) => void;
  onSelectArea: (id: string) => void;
  onEditArea: (a: AreaShape) => void;
  onDeleteArea: (id: string) => void;
  onRemovePlacement: (id: string) => void;
  onFloorPlanUpload: (url: string, name: string) => void;
  onSampleFloorPlan: () => void;
  onDeleteFloorPlan: () => void;
}) {
  const placedCameras = siteCameras.filter((c) => !!site.cameraPlacements[c.id]);
  const [panelTab, setPanelTab] = React.useState<"areas" | "cameras">("areas");
  const [deleteFloorPlanOpen, setDeleteFloorPlanOpen] = React.useState(false);
  const navigate = useNavigate();

  // Cameras are managed on their own page; the editor only positions ones that
  // already exist. Close the editor on the way out so returning here doesn't
  // land the user behind a stale modal.
  function handleAddCameras() {
    onClose();
    navigate("/site/cameras");
  }

  // First-run guided tour: only for a freshly-created site (no area drawn yet,
  // no cameras placed) that hasn't seen the guide. Each step rings the target
  // control in orange with a coach-mark tooltip; "add-area" and "place-camera"
  // additionally pop a short looping demo of the gesture before the user tries it.
  const { floorPlanGuideSeen, dismissFloorPlanGuide } = useOnboardingStore();
  const hasDrawnArea = site.areas.some((a) => a.points.length >= 3);
  // Frozen at mount so drawing the first area (the step the guide itself asks
  // for) doesn't retroactively disqualify the site and kill the rest of the tour.
  const [looksNew] = React.useState(() => placedCameras.length === 0 && !hasDrawnArea);
  const guideActive = !floorPlanGuideSeen && looksNew;

  type GuideStep = "upload" | "add-area" | "cameras-tab" | "place-camera" | null;
  const guideStep: GuideStep = !guideActive
    ? null
    : !site.floorPlan
    ? "upload"
    : !hasDrawnArea
    ? "add-area"
    : panelTab !== "cameras"
    ? "cameras-tab"
    : "place-camera";

  const [showDrawAreaDemo, setShowDrawAreaDemo] = React.useState(false);
  const [showPlaceCameraDemo, setShowPlaceCameraDemo] = React.useState(false);
  const firstUnplacedId = unplacedCameras[0]?.id;

  function handleStartNewArea() {
    onStartNewArea();
    if (guideStep === "add-area") setShowDrawAreaDemo(true);
  }
  function handlePlaceCamera(cameraId: string) {
    if (!site.floorPlan) { onPlaceCamera(cameraId); return; }
    if (camEdit) cancelCameraEdit();
    setReshape(null);
    onPlaceCamera(cameraId);
    // A newly placed camera opens straight into edit mode so it can be positioned.
    setCamEdit({ id: cameraId, orig: null });
    if (guideStep === "place-camera") setShowPlaceCameraDemo(true);
  }

  // Tour is done once a camera lands on the plan — persist so it doesn't return.
  React.useEffect(() => {
    if (guideActive && placedCameras.length > 0) dismissFloorPlanGuide();
  }, [guideActive, placedCameras.length, dismissFloorPlanGuide]);

  const [layersOpen, setLayersOpen] = React.useState(true);
  const drafting3 = tool === "draw-area" && !!drafting && drafting.points.length > 0;

  // Reshape mode: Edit on a drawn area makes its outline editable on the plan.
  // Confirm hands the new outline to the Edit Area pop-up for a final check;
  // the mode ends once that save lands (or the area goes away).
  const [reshape, setReshape] = React.useState<{ id: string; points: [number, number][]; submitted: boolean } | null>(null);
  const reshapeArea = reshape ? site.areas.find((a) => a.id === reshape.id) ?? null : null;
  const samePoints = (a: [number, number][], b: [number, number][]) =>
    a.length === b.length && a.every((pt, i) => pt[0] === b[i][0] && pt[1] === b[i][1]);
  if (reshape && (!reshapeArea || tool === "draw-area" || (reshape.submitted && samePoints(reshapeArea.points, reshape.points)))) {
    setReshape(null);
  }
  const reshapeChanged = !!(reshape && reshapeArea && !samePoints(reshapeArea.points, reshape.points));
  // Camera edit mode: Edit on a placed camera lets it be dragged and aimed;
  // Cancel puts it back where it was, Confirm keeps the new position.
  // `orig` is null for a camera just placed — Cancel then takes it off the plan.
  const [camEdit, setCamEdit] = React.useState<{ id: string; orig: { x: number; y: number; rotation: number } | null } | null>(null);
  const camAwaitingPlacement = !!camEdit && !camEdit.orig && pendingCameraId === camEdit.id;
  if (camEdit && (tool === "draw-area" || reshape || (!site.cameraPlacements[camEdit.id] && !camAwaitingPlacement))) setCamEdit(null);
  const camEditPlacement = camEdit ? site.cameraPlacements[camEdit.id] : undefined;
  const camEditChanged = !!(camEdit && camEditPlacement && (!camEdit.orig ||
    camEditPlacement.x !== camEdit.orig.x || camEditPlacement.y !== camEdit.orig.y || camEditPlacement.rotation !== camEdit.orig.rotation));
  function startCameraEdit(id: string) {
    const pl = site.cameraPlacements[id];
    if (!pl) return;
    setTool("select");
    setReshape(null);
    setSelected({ type: "camera", id });
    setCamEdit({ id, orig: { x: pl.x, y: pl.y, rotation: pl.rotation } });
  }
  function cancelCameraEdit() {
    if (!camEdit) return;
    if (!camEdit.orig) {
      if (pendingCameraId === camEdit.id) setPendingCameraId(null);
      if (site.cameraPlacements[camEdit.id]) onRemovePlacement(camEdit.id);
    } else {
      onMovePlacement(camEdit.id, camEdit.orig.x, camEdit.orig.y);
      onRotatePlacement(camEdit.id, camEdit.orig.rotation);
    }
    setCamEdit(null);
  }
  function confirmCameraEdit() {
    toast.success(camEdit && !camEdit.orig ? "Camera placed" : "Camera position saved");
    setCamEdit(null);
  }

  function startReshape(a: AreaShape) {
    if (a.points.length < 3) { onEditArea(a); return; }
    if (camEdit) cancelCameraEdit();
    setTool("select");
    setPanelTab("areas");
    setLayersOpen(true);
    setReshape({ id: a.id, points: a.points.map((pt) => [pt[0], pt[1]] as [number, number]), submitted: false });
  }
  function confirmReshape() {
    if (!reshape || !reshapeArea) return;
    setReshape({ ...reshape, submitted: true });
    onEditArea({ ...reshapeArea, points: reshape.points });
  }

  return (
    <>
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="full" className="gap-0">
        {/* Canvas first: the plan fills the pop-up; the layers panel floats on
            the right and a status bar appears only while drawing or placing. */}
        <ModalHeader
          title={<>Floor Plan · {site.name}</>}
          description="Draw areas and place cameras on the floor plan. Drag a camera to move it and its orange handle to aim it."
        />
        {site.floorPlan && (
          <div data-slot="floor-plan-modal-header-actions" className="absolute right-14 top-3.5 flex items-center">
            <Button variant="outline" size="sm"
              className="gap-1.5 border-severity-critical/40 text-sm text-severity-critical hover:bg-severity-critical/10 hover:text-severity-critical"
              onClick={() => setDeleteFloorPlanOpen(true)}>
              <Trash2 className="size-3.5" /> Delete Floor Plan
            </Button>
          </div>
        )}

        <ModalBody className="flex min-h-0 flex-col overflow-hidden pt-3">
          <div data-slot="floor-plan-stage" className="relative h-[min(76vh,820px)] overflow-hidden rounded-xl border border-border bg-media">
            {/* Canvas — centred and as large as the stage allows. */}
            <div data-slot="floor-plan-stage-canvas"
              className={cn("absolute inset-0 flex items-center justify-center py-3 pl-3 transition-[padding] duration-[var(--duration-normal)]", layersOpen ? "pr-[378px]" : "pr-3")}
              style={{ containerType: "size" }}>
              {site.floorPlan ? (
                <FloorPlanCanvas
                  site={site}
                  siteCameras={siteCameras}
                  tool={tool}
                  drafting={drafting}
                  onSetDrafting={setDrafting}
                  selected={selected}
                  onSelect={setSelected}
                  onCommitArea={onCommitArea}
                  onMovePlacement={onMovePlacement}
                  onRotatePlacement={onRotatePlacement}
                  reshape={reshape}
                  editCameraId={camEdit?.id ?? null}
                  onReshape={(points) => setReshape((r) => (r ? { ...r, points, submitted: false } : r))}
                />
              ) : (
                <div className="w-full max-w-lg">
                  <FloorPlanEmpty onUpload={onFloorPlanUpload} onUseSample={onSampleFloorPlan} highlightUpload={guideStep === "upload"} />
                </div>
              )}
            </div>

            {/* Layers panel — Areas / Cameras, folds away to give the plan room */}
            <div data-slot="floor-plan-modal-sidebar" className={cn(
              "absolute right-3 top-3 z-[var(--z-dropdown)] flex max-h-[calc(100%-1.5rem)] w-[360px] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-floating",
            )}>
              <div data-slot="floor-plan-layers-header" className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                <span className="text-md font-semibold text-foreground">Layers</span>
                <Button variant="ghost" size="icon-xs" className="ml-auto text-muted-foreground"
                  aria-label={layersOpen ? "Fold the layers panel" : "Open the layers panel"} aria-expanded={layersOpen}
                  onClick={() => setLayersOpen((o) => !o)}>
                  {layersOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </Button>
              </div>
              {layersOpen && (
              <>
        {/* Tabs — same pattern as the NVR / Cameras detail drawers. */}
        <div data-slot="floor-plan-modal-tabs" className="flex items-center gap-1 border-b border-border px-2.5">
          {[
            { key: "areas"   as const, label: "Areas",   icon: Shapes, badge: site.areas.length },
            { key: "cameras" as const, label: "Cameras", icon: Video,  badge: siteCameras.length },
          ].map(({ key, label, icon: Icon, badge }) => (
            <CoachMark
              key={key}
              active={guideStep === "cameras-tab" && key === "cameras"}
              message="Now switch to the Cameras tab to start placing your cameras."
            >
              <ItemButton variant="plain" selected={panelTab === key}
                onClick={() => setPanelTab(key)}
                className={cn(
                  "relative w-auto gap-1.5 px-3 py-2 text-base font-semibold transition-colors",
                  panelTab === key ? "text-primary-ink" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" />
                {label}
                <span className="ml-0.5 rounded-full bg-muted px-1.5 py-px text-2xs font-semibold text-muted-foreground">
                  {badge}
                </span>
                {panelTab === key && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary" />}
              </ItemButton>
            </CoachMark>
          ))}
        </div>

        {panelTab === "areas" ? (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
              <span className="font-semibold text-foreground">{site.areas.filter((a) => a.points.length >= 3).length}</span> drawn
              {" · "}
              <span className="font-semibold text-warning">{site.areas.filter((a) => a.points.length === 0).length}</span> pending
              <Button variant="ghost" size="icon-xs" onClick={() => setShowDrawAreaDemo(true)}
                className="size-4 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground dark:hover:bg-muted"
                title="How to draw an area">
                <Info className="size-3" />
              </Button>
            </span>
            <CoachMark active={guideStep === "add-area"} message="Click Add Area, then click around the map to outline a space.">
              <Button size="sm" onClick={handleStartNewArea} className="gap-1.5 text-xs">
                <Plus className="size-3.5" />
                Add Area
              </Button>
            </CoachMark>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {site.areas.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm italic text-muted-foreground">No areas yet.</p>
            ) : (
              site.areas.map((a) => {
                const editing = reshape?.id === a.id;
                const isSel = editing || (selected?.type === "area" && selected.id === a.id);
                return (
                  <div key={a.id} data-slot="floor-plan-area-row"
                    className={cn("flex items-center gap-3 border-b border-border/60 px-4 py-2.5 last:border-b-0 transition-colors",
                      editing ? "bg-primary/10" : isSel ? "bg-primary/5" : "hover:bg-muted/40")}>
                    <ItemButton variant="plain" onClick={() => onSelectArea(a.id)} className="w-auto min-w-0 flex-1 gap-2.5">
                      <span className="size-3 flex-shrink-0 rounded" style={{ background: a.color }} />
                      <div className="min-w-0 flex-1">
                        <TruncatedText text={a.name} className="text-sm font-semibold text-foreground" />
                        {editing ? (
                          <p className="truncate text-2xs text-primary-ink">{reshapeChanged ? "Editing · changed" : "Editing shape"}</p>
                        ) : a.points.length === 0 ? (
                          <p className="text-2xs text-warning">Not drawn yet</p>
                        ) : null}
                      </div>
                    </ItemButton>
                    <div className="flex flex-shrink-0 items-center gap-1.5">
                      {editing ? (
                        <>
                          <Button size="sm" className="gap-1 text-xs" onClick={confirmReshape}>
                            <Check className="size-3" /> Confirm
                          </Button>
                          <Button variant="outline" size="sm" className="text-xs" onClick={() => setReshape(null)}>
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button variant="outline" size="icon-sm" aria-label={`Edit ${a.name}`} title="Edit"
                            className="text-muted-foreground hover:text-foreground" onClick={() => startReshape(a)}>
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button variant="outline" size="icon-sm" aria-label={`Delete ${a.name}`} title="Delete"
                            className="border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10 hover:text-severity-critical"
                            onClick={() => onDeleteArea(a.id)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
        ) : (
        <>
          <div className="flex items-center justify-start gap-2 border-b border-border px-4 py-2.5">
            <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
              <span className="font-semibold text-success">{placedCameras.length}</span> on plan · <span className="font-semibold text-warning">{unplacedCameras.length}</span> unplaced
              <Button variant="ghost" size="icon-xs" onClick={() => setShowPlaceCameraDemo(true)}
                className="size-4 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground dark:hover:bg-muted"
                title="How to place a camera">
                <Info className="size-3" />
              </Button>
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {siteCameras.length === 0 ? (
              <EmptyState
                icon={Video}
                title="No cameras for this site"
                description="Add a camera to this site first — it'll then show up here, ready to place on the plan."
                action={
                  <Button onClick={handleAddCameras} className="gap-1.5">
                    <Plus className="size-3.5" />
                    Add cameras
                  </Button>
                }
                className="py-10"
              />
            ) : (
              [...siteCameras]
                .sort((a, b) => Number(!!site.cameraPlacements[a.id]) - Number(!!site.cameraPlacements[b.id]))
                .map((c) => {
                  const placement = site.cameraPlacements[c.id];
                  const placed = !!placement;
                  const isSel = selected?.type === "camera" && selected.id === c.id;
                  const area = site.areas.find((a) => a.id === c.areaId);
                  const cs = CAMERA_STATUS_STYLES[c.status];
                  return (
                    <div key={c.id} className={cn("border-b border-border/60 last:border-b-0 transition-colors", camEdit?.id === c.id ? "bg-primary/10" : isSel && "bg-primary/5")}>
                      <div className={cn("flex items-center gap-3 px-4 py-3", !isSel && "hover:bg-muted/40")}>
                        <ItemButton variant="plain" onClick={() => setSelected({ type: "camera", id: c.id })} className="w-auto min-w-0 flex-1 gap-3">
                          <span className={cn("flex size-8 flex-shrink-0 items-center justify-center rounded-full", cs.bg)}>
                            <Video className={cn("size-3.5", cs.text)} />
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <TruncatedText text={c.name} className="text-sm font-semibold text-foreground" />
                            <TruncatedText title={`${area ? area.name : "Unassigned"} · ${c.id}`} className="text-2xs text-muted-foreground">
                              {area ? area.name : "Unassigned"} · <span className="font-mono">{c.id}</span>
                            </TruncatedText>
                          </div>
                        </ItemButton>
                        {placed ? (
                          <div className="flex flex-shrink-0 items-center gap-1.5">
                            {camEdit?.id === c.id ? (
                              <>
                                <Button size="sm" className="gap-1 text-xs" onClick={confirmCameraEdit}>
                                  <Check className="size-3" /> Confirm
                                </Button>
                                <Button variant="outline" size="sm" className="text-xs" onClick={cancelCameraEdit}>
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <>
                                <span role="img" aria-label="On plan" title="On plan"
                                  className="inline-flex size-6 items-center justify-center rounded-full bg-success/15 text-success">
                                  <CircleDot className="size-3" />
                                </span>
                                <Button variant="outline" size="icon-sm" aria-label={`Edit ${c.name}`} title="Edit"
                                  className="text-muted-foreground hover:text-foreground" onClick={() => startCameraEdit(c.id)}>
                                  <Edit3 className="size-3.5" />
                                </Button>
                                <Button variant="outline" size="icon-sm" aria-label={`Delete ${c.name} from the plan`} title="Delete"
                                  className="border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10 hover:text-severity-critical"
                                  onClick={() => { if (camEdit) cancelCameraEdit(); onRemovePlacement(c.id); }}>
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        ) : (
                          <CoachMark
                            active={guideStep === "place-camera" && c.id === firstUnplacedId}
                            message="Place it, then drag it into position and use the orange handle to rotate it."
                            side="left"
                          >
                            <Button variant="outline" size="sm" onClick={() => handlePlaceCamera(c.id)} disabled={!site.floorPlan}
                              className="flex-shrink-0 gap-1 border-primary/40 text-xs text-primary-ink hover:bg-primary/10 hover:text-primary-ink">
                              <Plus className="size-3" />
                              Place
                            </Button>
                          </CoachMark>
                        )}
                      </div>

                    </div>
                  );
                })
            )}
          </div>
        </>
        )}
              </>
              )}
            </div>

            {/* Status bar — only while reshaping, drawing or placing a camera */}
            {site.floorPlan && (reshape || camEdit || tool === "draw-area" || pendingCameraId) && (
              <div data-slot="floor-plan-status-bar" className={cn("absolute bottom-3 z-[var(--z-dropdown)] flex -translate-x-1/2", layersOpen ? "left-[calc((100%-372px)/2)] max-w-[calc(100%-400px-4rem)]" : "left-1/2 max-w-[calc(100%-8rem)]", "items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-floating")}>
                {camEdit ? (
                  <><Video className="size-3.5 flex-shrink-0 text-primary-ink" /><span className="truncate">Drag the camera to move it · drag its orange handle to aim{camEditChanged ? " · changed" : ""}</span></>
                ) : reshape ? (
                  <><Edit3 className="size-3.5 flex-shrink-0 text-primary-ink" /><span className="truncate">Drag a corner to reshape · drag inside to move · click + to add a corner · double-click a corner to remove it</span></>
                ) : drafting3 ? (
                  <>
                    <Shapes className="size-3.5 flex-shrink-0 text-primary-ink" />
                    <span className="whitespace-nowrap">{drafting!.points.length} point{drafting!.points.length === 1 ? "" : "s"} · double-click to close</span>
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => setDrafting({ points: drafting!.points.slice(0, -1), color: drafting!.color })}>
                      <Undo2 className="size-3" /> Undo
                    </Button>
                    <Button size="sm" className="h-7 gap-1 text-xs" disabled={drafting!.points.length < 3}
                      onClick={() => { if (drafting!.points.length >= 3) onCommitArea(drafting!.points, drafting!.color); }}>
                      <Check className="size-3" /> Finish
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => { setDrafting(null); setTool("select"); }}>
                      <X className="size-3" /> Cancel
                    </Button>
                  </>
                ) : pendingCameraId ? (
                  <>
                    <Video className="size-3.5 flex-shrink-0 text-info" />
                    <span className="truncate">Placing the camera at the centre — drag it into place, then aim it with the orange handle.</span>
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setPendingCameraId(null)}>Cancel</Button>
                  </>
                ) : (
                  <>
                    <Shapes className="size-3.5 flex-shrink-0 text-primary-ink" />
                    <span className="truncate">Click to add points · double-click to close the shape</span>
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => { setDrafting(null); setTool("select"); }}>
                      <X className="size-3" /> Cancel
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>

    <GuideGifModal
      open={showDrawAreaDemo}
      onClose={() => setShowDrawAreaDemo(false)}
      title="Drawing an area"
      description="Click around the map to drop a point per corner, then hit Finish to close the shape. Double-click also closes it."
      frameCount={DRAW_AREA_FRAME_COUNT}
      renderFrame={renderDrawAreaFrame}
      ctaLabel="Got it, let's draw"
    />
    <GuideGifModal
      open={showPlaceCameraDemo}
      onClose={() => setShowPlaceCameraDemo(false)}
      title="Placing a camera"
      description="Drag the camera icon to where it sits on-site, then drag its orange handle to set which way it's facing."
      frameCount={PLACE_CAMERA_FRAME_COUNT}
      renderFrame={renderPlaceCameraFrame}
      ctaLabel="Got it, let's place it"
    />
    <ConfirmDialog
      open={deleteFloorPlanOpen}
      onOpenChange={setDeleteFloorPlanOpen}
      title="Remove floor plan?"
      description={
        <>
          Are you sure you want to remove the floor plan for <strong className="text-foreground">{site.name}</strong>? Areas and camera positions stay
          saved.
        </>
      }
      confirmLabel="Remove"
      destructive
      onConfirm={() => { onDeleteFloorPlan(); setDeleteFloorPlanOpen(false); }}
    />
    </>
  );
}
