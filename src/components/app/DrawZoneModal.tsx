import * as React from "react";
import { Plus, Check, Edit3, Trash2, ChevronRight, CopyCheck, Video, X, MousePointerSquareDashed } from "lucide-react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { Tabs, TabsList, TabsTrigger } from "@accel/ui/components/ui/tabs";
import { cn } from "@accel/ui/lib/utils";
import type { BoundaryZone } from "@/types/cameras";

/**
 * Canvas for drawing / editing detection (boundary) zones over a camera frame.
 * Used by the deployment wizard, where zones are drawn as a step before the
 * deployment is confirmed.
 */
export function DrawZoneModal({
  open,
  cameraName,
  existingZones,
  initialEditingZoneId,
  onClose,
  onSave,
  onUpdateZone,
  onRemoveZone,
  onUpdateZoneBox,
  title,
  subtitle,
  primaryAction,
  skipAction,
  cameraPicker,
  applyToAll,
  live = true,
  settings,
  showBack = true,
}: {
  open: boolean;
  cameraName: string;
  existingZones: BoundaryZone[];
  initialEditingZoneId?: string | null;
  onClose: () => void;
  onSave: (label: string, box: [number, number, number, number]) => void;
  onUpdateZone: (zoneId: string, label: string) => void;
  onRemoveZone: (zoneId: string) => void;
  onUpdateZoneBox: (zoneId: string, box: [number, number, number, number]) => void;
  /** Overrides the default "Add / Edit Detection Zone" heading. */
  title?: string;
  /** Overrides the default instructional blurb. */
  subtitle?: React.ReactNode;
  /** Renders a footer with a confirming action (e.g. "Next" in the deploy wizard). */
  primaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    /** Trailing chevron, for a "next step" action. Defaults to true. */
    chevron?: boolean;
  };
  /** Shows the footer's Back button (closes the modal). Defaults to true. */
  showBack?: boolean;
  /** Optional bypass shown in the footer while no zones have been drawn. */
  skipAction?: { label: string; onClick: () => void };
  /** Switches which camera's zones are being edited. Hidden for a single camera. */
  cameraPicker?: {
    cameras: { id: string; name: string; zoneCount: number }[];
    activeId: string;
    onChange: (cameraId: string) => void;
  };
  /** Copies the active camera's zones onto every other selected camera. */
  applyToAll?: { onClick: () => void; disabled?: boolean };
  /** Shows the LIVE tag on the frame. Off for recorded footage (Run Analysis). */
  live?: boolean;
  /** Adds a Settings tab beside Zones in the side panel, showing this content
      (e.g. Run Analysis's rule-to-zone bindings). */
  settings?: React.ReactNode;
}) {
  const [panelTab, setPanelTab] = React.useState<"zones" | "settings">("zones");
  const findInitialZone = () =>
    open && initialEditingZoneId ? existingZones.find((z) => z.id === initialEditingZoneId) : null;
  const [label, setLabel] = React.useState("");
  // null = no draft, else a draft new zone the user is drawing/positioning
  const [draft, setDraft] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [editingZoneId, setEditingZoneId] = React.useState<string | null>(() => findInitialZone()?.id ?? null);
  const [editingLabel, setEditingLabel] = React.useState(() => findInitialZone()?.label ?? "");
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const drawRef = React.useRef<{ startX: number; startY: number; mode: "draw" | "move" | null }>({ startX: 0, startY: 0, mode: null });
  const isEditingInitialZone = Boolean(initialEditingZoneId);

  // The box an edited zone had before editing started — Cancel puts it back.
  const [editOrigBox, setEditOrigBox] = React.useState<BoundaryZone["box"] | null>(() => findInitialZone()?.box ?? null);

  // Reset the draft and editing state when the modal opens, the initial zone
  // changes or another camera is picked — adjusted during render (React's
  // "storing information from previous renders") instead of an effect. Zone
  // edits themselves don't reset it, so a zone stays in edit while it's dragged.
  const [prevReset, setPrevReset] = React.useState({ open, initialEditingZoneId, cameraName });
  if (
    prevReset.open !== open ||
    prevReset.initialEditingZoneId !== initialEditingZoneId ||
    prevReset.cameraName !== cameraName
  ) {
    setPrevReset({ open, initialEditingZoneId, cameraName });
    if (open) {
      const initialZone = findInitialZone();
      setLabel("");
      setDraft(null);
      setEditingZoneId(initialZone?.id ?? null);
      setEditingLabel(initialZone?.label ?? "");
      setEditOrigBox(initialZone?.box ?? null);
      if (prevReset.open !== open) setPanelTab("zones");
    }
  }

  // Live-edited box for the currently-edited existing zone
  const editingZone = editingZoneId ? existingZones.find((z) => z.id === editingZoneId) : null;

  if (!open) return null;

  function normalizedPoint(e: MouseEvent | React.MouseEvent): [number, number] {
    const el = containerRef.current;
    if (!el) return [0, 0];
    const r = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    return [x, y];
  }

  function onMouseDownContainer(e: React.MouseEvent) {
    // If user clicks on an existing zone, that zone's handler runs instead.
    if ((e.target as HTMLElement).closest("[data-zone-box]")) return;
    if ((e.target as HTMLElement).closest("[data-existing-zone]")) return;
    // Empty canvas click → start a new draft box (and leave any zone edit as it is)
    if (editingZoneId) confirmEdit();
    const [x, y] = normalizedPoint(e);
    drawRef.current = { startX: x, startY: y, mode: "draw" };
    setDraft({ x, y, w: 0, h: 0 });
    const onMove = (ev: MouseEvent) => {
      const ctx = drawRef.current;
      if (!ctx || ctx.mode !== "draw") return;
      const [cx, cy] = normalizedPoint(ev);
      setDraft({
        x: Math.min(ctx.startX, cx),
        y: Math.min(ctx.startY, cy),
        w: Math.abs(cx - ctx.startX),
        h: Math.abs(cy - ctx.startY),
      });
    };
    const onUp = () => {
      drawRef.current.mode = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  // Generic drag-to-move for any rectangle. updateFn receives the new (x, y).
  function dragBox(e: React.MouseEvent, current: { x: number; y: number; w: number; h: number }, updateFn: (x: number, y: number) => void) {
    e.stopPropagation();
    const [px, py] = normalizedPoint(e);
    const offsetX = px - current.x;
    const offsetY = py - current.y;
    drawRef.current.mode = "move";
    const onMove = (ev: MouseEvent) => {
      if (drawRef.current.mode !== "move") return;
      const [cx, cy] = normalizedPoint(ev);
      const nx = Math.max(0, Math.min(1 - current.w, cx - offsetX));
      const ny = Math.max(0, Math.min(1 - current.h, cy - offsetY));
      updateFn(nx, ny);
    };
    const onUp = () => {
      drawRef.current.mode = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  // Generic corner-resize for any rectangle.
  function resizeBox(e: React.MouseEvent, current: { x: number; y: number }, updateFn: (w: number, h: number) => void) {
    e.stopPropagation();
    const onMove = (ev: MouseEvent) => {
      const [cx, cy] = normalizedPoint(ev);
      const w = Math.max(0.05, Math.min(1 - current.x, cx - current.x));
      const h = Math.max(0.05, Math.min(1 - current.y, cy - current.y));
      updateFn(w, h);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function commit() {
    if (!draft || !label.trim() || draft.w < 0.05 || draft.h < 0.05) return;
    onSave(label.trim(), [draft.x, draft.y, draft.x + draft.w, draft.y + draft.h]);
    setLabel("");
    setDraft(null);
  }

  function moveExistingZone(zoneId: string, nx: number, ny: number) {
    const z = existingZones.find((x) => x.id === zoneId);
    if (!z) return;
    const w = z.box[2] - z.box[0];
    const h = z.box[3] - z.box[1];
    onUpdateZoneBox(zoneId, [nx, ny, nx + w, ny + h]);
  }

  function resizeExistingZone(zoneId: string, nw: number, nh: number) {
    const z = existingZones.find((x) => x.id === zoneId);
    if (!z) return;
    onUpdateZoneBox(zoneId, [z.box[0], z.box[1], z.box[0] + nw, z.box[1] + nh]);
  }

  const multiCamera = !!cameraPicker && cameraPicker.cameras.length > 1;
  const draftReady = !!draft && !!label.trim() && draft.w >= 0.05 && draft.h >= 0.05;

  function startEdit(z: BoundaryZone) {
    if (editingZoneId === z.id) return;
    setDraft(null);
    setLabel("");
    setEditingZoneId(z.id);
    setEditingLabel(z.label);
    setEditOrigBox(z.box);
  }
  function confirmEdit() {
    if (editingZone && editingLabel.trim() && editingLabel.trim() !== editingZone.label) {
      onUpdateZone(editingZone.id, editingLabel.trim());
    }
    setEditingZoneId(null);
  }
  function cancelEdit() {
    if (editingZone && editOrigBox && editOrigBox.some((n, i) => n !== editingZone.box[i])) {
      onUpdateZoneBox(editingZone.id, editOrigBox);
    }
    setEditingZoneId(null);
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent data-slot="draw-zone-modal" size="full" className="gap-0">
        {/* Same frame as the floor plan editor: the camera view fills the
            pop-up, the zones list floats on the right, and a status bar shows
            only while a zone is being drawn or edited. */}
        <ModalHeader
          title={title ?? (isEditingInitialZone ? "Edit Detection Zones" : "Add Detection Zone")}
          description={<>{subtitle ?? ( <> {isEditingInitialZone ? "View, draw and edit" : "Draw and configure"} boundary zones on{" "} <strong data-slot="draw-zone-modal-description-camera" className="text-foreground">{cameraName}</strong>. </> )}{" "} Drag on empty canvas to create a new zone · click any zone to edit it · drag corner handles to resize.</>}
        />

        {/* Camera switcher — zones are stored per camera */}
        {multiCamera && cameraPicker && (
          <div data-slot="draw-zone-modal-header-actions" className="absolute right-14 top-3.5 flex items-center">
            <Select value={cameraPicker.activeId} onValueChange={cameraPicker.onChange}>
              <SelectTrigger size="sm" className="w-64 gap-1.5 text-sm" aria-label="Camera">
                <Video className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {cameraPicker.cameras.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} · {c.zoneCount} zone{c.zoneCount === 1 ? "" : "s"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <ModalBody data-slot="draw-zone-modal-body" className="pt-3">
          {/* Camera view and zones panel side by side, sharing one fixed height:
              the view's 16:9 frame sets it, the panel matches it. */}
          <div data-slot="draw-zone-modal-stage" className="grid grid-cols-[minmax(0,1fr)_300px] gap-3">
            <div data-slot="draw-zone-modal-view" className="relative">
              <div
                data-slot="draw-zone-modal-canvas"
                ref={containerRef}
                onMouseDown={onMouseDownContainer}
                className="relative aspect-video w-full cursor-crosshair select-none overflow-hidden rounded-lg border border-media-foreground/15 bg-media"
                style={{ background: "radial-gradient(120% 80% at 40% 60%, rgba(180,140,80,0.22) 0%, rgba(40,30,15,0.1) 45%, rgba(0,0,0,0.95) 100%)" }}
              >
                <div data-slot="draw-zone-modal-canvas-scanlines" className="pointer-events-none absolute inset-0 opacity-[0.04]"
                  style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.5) 0 1px, transparent 1px 3px)" }} />
                {live && (
                  <span data-slot="draw-zone-modal-canvas-live" className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-severity-critical/95 px-2 py-0.5 text-2xs font-bold uppercase tracking-widest text-status-foreground">
                    LIVE
                  </span>
                )}
                <span data-slot="draw-zone-modal-canvas-camera" className="pointer-events-none absolute right-3 top-3 rounded bg-scrim/60 px-2 py-0.5 font-mono text-2xs text-media-foreground/85 backdrop-blur-sm">{cameraName}</span>

                {/* Empty-state hint */}
                {existingZones.length === 0 && !draft && (
                  <div data-slot="draw-zone-modal-canvas-empty" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div data-slot="draw-zone-modal-canvas-empty-hint" className="flex items-center gap-2 rounded-lg border border-dashed border-media-foreground/30 bg-scrim/40 px-4 py-2 text-center text-xs text-media-foreground/85 backdrop-blur-sm">
                      <MousePointerSquareDashed className="size-4" />
                      Click and drag anywhere on the camera view to draw a zone
                    </div>
                  </div>
                )}

                {/* Existing zones */}
                {existingZones.map((z, i) => {
                  const [x0, y0, x1, y1] = z.box;
                  const w = x1 - x0;
                  const h = y1 - y0;
                  const isEditing = editingZoneId === z.id;
                  return (
                    <div
                      data-slot="draw-zone-modal-zone"
                      key={z.id}
                      data-existing-zone
                      onMouseDown={(e) => {
                        if (!isEditing) {
                          // First click: enter edit mode
                          e.stopPropagation();
                          startEdit(z);
                          return;
                        }
                        // Already editing → drag to move
                        dragBox(e, { x: x0, y: y0, w, h }, (nx, ny) => moveExistingZone(z.id, nx, ny));
                      }}
                      className={cn(
                        "absolute border-2 transition-colors",
                        isEditing
                          ? "cursor-move border-primary bg-primary/20 ring-2 ring-primary/40"
                          : "cursor-pointer border-info bg-info/15 hover:bg-info/25"
                      )}
                      style={{
                        left: `${x0 * 100}%`, top: `${y0 * 100}%`,
                        width: `${w * 100}%`, height: `${h * 100}%`,
                      }}
                    >
                      <span data-slot="draw-zone-modal-zone-label" className={cn(
                        "absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-px text-2xs font-bold",
                        isEditing ? "bg-primary-fill text-primary-foreground" : "bg-info text-status-foreground"
                      )}>
                        {i + 1}. {isEditing ? editingLabel || z.label : z.label}
                      </span>
                      {/* Corner resize handle (only when editing) */}
                      {isEditing && (
                        <div onMouseDown={(e) => resizeBox(e, { x: x0, y: y0 }, (nw, nh) => resizeExistingZone(z.id, nw, nh))}
                          data-slot="draw-zone-modal-zone-handle"
                          className="absolute -bottom-1.5 -right-1.5 z-[var(--z-dropdown)] size-3.5 cursor-nwse-resize rounded-full border-2 border-media-foreground bg-primary"
                          title="Resize" />
                      )}
                    </div>
                  );
                })}

                {/* Draft (new) zone */}
                {draft && draft.w > 0 && draft.h > 0 && (
                  <div
                    data-slot="draw-zone-modal-draft"
                    data-zone-box
                    onMouseDown={(e) => dragBox(e, draft, (nx, ny) => setDraft((d) => d && ({ ...d, x: nx, y: ny })))}
                    className="absolute cursor-move border-2 border-dashed border-primary bg-primary/20"
                    style={{
                      left: `${draft.x * 100}%`, top: `${draft.y * 100}%`,
                      width: `${draft.w * 100}%`, height: `${draft.h * 100}%`,
                    }}
                  >
                    <span data-slot="draw-zone-modal-draft-label" className="absolute -top-5 left-0 whitespace-nowrap rounded bg-primary-fill px-1.5 py-px text-2xs font-bold text-primary-foreground">
                      {label || "New zone"}
                    </span>
                    <div onMouseDown={(e) => resizeBox(e, draft, (nw, nh) => setDraft((d) => d && ({ ...d, w: nw, h: nh })))}
                      data-slot="draw-zone-modal-draft-handle"
                      className="absolute -bottom-1.5 -right-1.5 z-[var(--z-dropdown)] size-3.5 cursor-nwse-resize rounded-full border-2 border-media-foreground bg-primary"
                      title="Resize" />
                  </div>
                )}
              </div>

            {/* Status bar — only while a zone is being drawn or edited */}
            {(draft || editingZone) && (
              <div data-slot="draw-zone-modal-status-bar"
                className="absolute bottom-3 left-1/2 z-[var(--z-dropdown)] flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-floating">
                {draft ? (
                  <>
                    <Plus className="size-3.5 flex-shrink-0 text-primary-ink" />
                    <Input data-slot="draw-zone-modal-new-zone-input" value={label} onChange={(e) => setLabel(e.target.value)}
                      autoFocus aria-label="Zone name" placeholder="Name this zone, e.g. Entrance"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && draftReady) commit();
                        if (e.key === "Escape") { e.stopPropagation(); setDraft(null); setLabel(""); }
                      }}
                      className="h-7 w-56 text-sm" />
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => { setDraft(null); setLabel(""); }}>
                      <X className="size-3" /> Discard
                    </Button>
                    <Button size="sm" className="h-7 gap-1 text-xs" disabled={!draftReady} onClick={commit}>
                      <Check className="size-3" /> Add Zone
                    </Button>
                  </>
                ) : editingZone ? (
                  <>
                    <Edit3 className="size-3.5 flex-shrink-0 text-primary-ink" />
                    <Input data-slot="draw-zone-modal-rename-input" value={editingLabel} onChange={(e) => setEditingLabel(e.target.value)}
                      aria-label="Zone name" placeholder="Zone name"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && editingLabel.trim()) confirmEdit();
                        if (e.key === "Escape") { e.stopPropagation(); cancelEdit(); }
                      }}
                      className="h-7 w-44 text-sm" />
                    <span data-slot="draw-zone-modal-status-bar-hint" className="truncate">Drag to move · drag the corner to resize</span>
                  </>
                ) : null}
              </div>
            )}
            </div>

            {/* Zones panel — exactly as tall as the camera view; its list scrolls */}
            <div data-slot="draw-zone-modal-panel" className="relative min-h-0">
            <div data-slot="draw-zone-modal-panel-card" className="absolute inset-0 flex flex-col overflow-hidden rounded-lg border border-border bg-card">
              {settings ? (
                <Tabs data-slot="draw-zone-modal-panel-tabs" value={panelTab} onValueChange={(v) => setPanelTab(v as "zones" | "settings")} className="flex-shrink-0 gap-0">
                  <TabsList variant="line" aria-label="Zones or settings" className="w-full items-stretch gap-0 rounded-none border-b border-border p-0 group-data-[orientation=horizontal]/tabs:h-auto">
                    <TabsTrigger value="zones" className={PANEL_TAB}>
                      Zones
                      <span data-slot="draw-zone-modal-panel-count" className="rounded-full bg-muted px-1.5 py-px text-2xs font-semibold text-muted-foreground">
                        {existingZones.length}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger value="settings" className={PANEL_TAB}>Settings</TabsTrigger>
                  </TabsList>
                </Tabs>
              ) : (
                <div data-slot="draw-zone-modal-panel-header" className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                  <span data-slot="draw-zone-modal-panel-title" className="text-md font-semibold text-foreground">Zones</span>
                  <span data-slot="draw-zone-modal-panel-count" className="rounded-full bg-muted px-1.5 py-px text-2xs font-semibold text-muted-foreground">
                    {existingZones.length}
                  </span>
                </div>
              )}

              {settings && panelTab === "settings" ? (
                <div data-slot="draw-zone-modal-settings" className="min-h-0 flex-1 overflow-y-auto">
                  {settings}
                </div>
              ) : (
              <>
                  {/* Copy this camera's zones to the rest of the selection */}
                  {applyToAll && multiCamera && cameraPicker && (
                    <div data-slot="draw-zone-modal-apply-all" className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                      <p data-slot="draw-zone-modal-apply-all-text" className="min-w-0 text-2xs text-muted-foreground">
                        Reuse on the other{" "}
                        <span data-slot="draw-zone-modal-apply-all-count" className="font-semibold text-foreground">{cameraPicker.cameras.length - 1}</span> camera
                        {cameraPicker.cameras.length - 1 === 1 ? "" : "s"}
                      </p>
                      <Button data-slot="draw-zone-modal-apply-all-action" variant="outline" size="sm"
                        onClick={applyToAll.onClick} disabled={applyToAll.disabled}
                        className="flex-shrink-0 gap-1.5 text-xs">
                        <CopyCheck className="size-3.5" />
                        Apply to all
                      </Button>
                    </div>
                  )}

                  <div data-slot="draw-zone-modal-zones" className="min-h-0 flex-1 overflow-y-auto">
                    {existingZones.length === 0 ? (
                      <p data-slot="draw-zone-modal-zones-empty" className="px-4 py-6 text-center text-sm italic text-muted-foreground">
                        No zones yet. Drag on the camera view to draw one.
                      </p>
                    ) : (
                      existingZones.map((z, i) => {
                        const isEditing = editingZoneId === z.id;
                        return (
                          <div data-slot="draw-zone-modal-zones-row" key={z.id}
                            className={cn("flex items-center gap-3 border-b border-border/60 px-4 py-2.5 transition-colors last:border-b-0",
                              isEditing ? "bg-primary/10" : "hover:bg-muted/40")}>
                            <ItemButton variant="plain" onClick={() => startEdit(z)} className="w-auto min-w-0 flex-1 gap-2.5">
                              <span data-slot="draw-zone-modal-zones-row-index"
                                className={cn("flex size-5 flex-shrink-0 items-center justify-center rounded text-2xs font-bold text-status-foreground",
                                  isEditing ? "bg-primary-fill text-primary-foreground" : "bg-info")}>
                                {i + 1}
                              </span>
                              <span data-slot="draw-zone-modal-zones-row-text" className="min-w-0 flex-1">
                                <TruncatedText text={isEditing ? editingLabel || z.label : z.label} className="text-sm font-semibold text-foreground" />
                                {isEditing && <span data-slot="draw-zone-modal-zones-row-state" className="block truncate text-2xs text-primary-ink">Editing</span>}
                              </span>
                            </ItemButton>
                            <div data-slot="draw-zone-modal-zones-row-actions" className="flex flex-shrink-0 items-center gap-1.5">
                              {isEditing ? (
                                <>
                                  <Button size="sm" className="gap-1 text-xs" disabled={!editingLabel.trim()} onClick={confirmEdit}>
                                    <Check className="size-3" /> Confirm
                                  </Button>
                                  <Button variant="outline" size="sm" className="text-xs" onClick={cancelEdit}>
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button variant="outline" size="icon-sm" aria-label={`Edit ${z.label}`} title="Edit"
                                    className="text-muted-foreground hover:text-foreground" onClick={() => startEdit(z)}>
                                    <Edit3 className="size-3.5" />
                                  </Button>
                                  <Button variant="outline" size="icon-sm" aria-label={`Delete ${z.label}`} title="Delete"
                                    className="border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10 hover:text-severity-critical"
                                    onClick={() => onRemoveZone(z.id)}>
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
              )}
            </div>
            </div>
          </div>
        </ModalBody>

        {primaryAction && (
          <ModalFooter data-slot="draw-zone-modal-footer" align="between" className="gap-3">
            <p data-slot="draw-zone-modal-footer-summary" className="text-sm text-muted-foreground">
              <strong data-slot="draw-zone-modal-footer-count" className="text-foreground">{existingZones.length}</strong> zone
              {existingZones.length === 1 ? "" : "s"} on <span data-slot="draw-zone-modal-footer-camera" className="text-foreground">{cameraName}</span>
            </p>
            <div data-slot="draw-zone-modal-footer-actions" className="flex items-center gap-2">
              {showBack && (
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Back
                </Button>
              )}
              {/* Only offered while nothing is drawn — once zones exist, skipping
                  would silently throw them away. */}
              {skipAction && existingZones.length === 0 && (
                <Button variant="outline" size="sm" onClick={skipAction.onClick}>
                  {skipAction.label}
                </Button>
              )}
              <Button
                size="sm"
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled}
                className="gap-1.5"
              >
                {primaryAction.label}
                {primaryAction.chevron !== false && <ChevronRight className="size-3.5" />}
              </Button>
            </div>
          </ModalFooter>
        )}
      </ModalContent>
    </Modal>
  );
}

/* Side-panel tab: underline style, matching the Re-ID map's side tabs. */
const PANEL_TAB =
  "h-auto -mb-px gap-1.5 rounded-none border-0 border-b-2 border-transparent py-2.5 text-sm font-semibold text-muted-foreground after:hidden hover:text-foreground data-[state=active]:border-primary data-[state=active]:text-foreground dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-primary";
