// AUT-07 · Avatar upload with crop modal and drag-and-drop.
// POST /api/profile/me/avatar — multipart/form-data, field "file".
// Response: UserProfileResponse — we extract avatarUrl.
// DELETE /api/profile/me/avatar does NOT exist in the API; remove-photo is omitted.
import { useState, useRef, useCallback, useEffect } from "react";
import { Camera, X, Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Theme } from "../../theme";
import { FONT_SANS, FONT_MONO } from "../../theme";
import { uploadAvatar } from "../../../services/profile";
import { ApiError } from "../../../lib/api/client";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const CROP_SIZE = 240; // canvas output px

function validate(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) return "Only JPG, PNG, or WebP allowed.";
  if (file.size > MAX_BYTES) return "Image must be 2 MB or smaller.";
  return null;
}

// ─── Crop modal ───────────────────────────────────────────────────────────────

interface CropModalProps {
  src: string;
  t: Theme;
  onConfirm: (blob: Blob) => void;
  onCancel: () => void;
}

function CropModal({ src, t, onConfirm, onCancel }: CropModalProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const imgRef = useRef<HTMLImageElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  // Repaint the preview canvas whenever zoom/offset change.
  useEffect(() => {
    const img = imgRef.current;
    const canvas = previewRef.current;
    if (!img || !canvas || !img.complete) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
    // Circular clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(CROP_SIZE / 2, CROP_SIZE / 2, CROP_SIZE / 2, 0, Math.PI * 2);
    ctx.clip();

    const scaledW = img.naturalWidth * zoom;
    const scaledH = img.naturalHeight * zoom;
    const drawX = CROP_SIZE / 2 - scaledW / 2 + offset.x;
    const drawY = CROP_SIZE / 2 - scaledH / 2 + offset.y;
    ctx.drawImage(img, drawX, drawY, scaledW, scaledH);
    ctx.restore();
  }, [zoom, offset, src]);

  function handleMouseDown(e: React.MouseEvent) {
    dragging.current = true;
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    e.preventDefault();
  }
  function handleMouseMove(e: React.MouseEvent) {
    if (!dragging.current) return;
    setOffset({
      x: dragStart.current.ox + e.clientX - dragStart.current.x,
      y: dragStart.current.oy + e.clientY - dragStart.current.y,
    });
  }
  function handleMouseUp() { dragging.current = false; }

  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length !== 1) return;
    const t0 = e.touches[0];
    dragging.current = true;
    dragStart.current = { x: t0.clientX, y: t0.clientY, ox: offset.x, oy: offset.y };
  }
  function handleTouchMove(e: React.TouchEvent) {
    if (!dragging.current || e.touches.length !== 1) return;
    const t0 = e.touches[0];
    setOffset({
      x: dragStart.current.ox + t0.clientX - dragStart.current.x,
      y: dragStart.current.oy + t0.clientY - dragStart.current.y,
    });
  }
  function handleTouchEnd() { dragging.current = false; }

  function handleConfirm() {
    const canvas = document.createElement("canvas");
    canvas.width = CROP_SIZE;
    canvas.height = CROP_SIZE;
    const ctx = canvas.getContext("2d");
    const img = imgRef.current;
    if (!ctx || !img) return;

    ctx.beginPath();
    ctx.arc(CROP_SIZE / 2, CROP_SIZE / 2, CROP_SIZE / 2, 0, Math.PI * 2);
    ctx.clip();

    const scaledW = img.naturalWidth * zoom;
    const scaledH = img.naturalHeight * zoom;
    const drawX = CROP_SIZE / 2 - scaledW / 2 + offset.x;
    const drawY = CROP_SIZE / 2 - scaledH / 2 + offset.y;
    ctx.drawImage(img, drawX, drawY, scaledW, scaledH);

    canvas.toBlob((blob) => { if (blob) onConfirm(blob); }, "image/jpeg", 0.92);
  }

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.6)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div style={{
        background: t.card, borderRadius: 14, border: `1px solid ${t.border}`,
        padding: "28px", width: 360, boxShadow: "0 8px 32px rgba(0,0,0,0.24)",
        fontFamily: FONT_SANS,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: t.text }}>Crop avatar</span>
          <button onClick={onCancel} style={{ background: "none", border: "none", cursor: "pointer", color: t.textSecondary, padding: 4, display: "flex" }}>
            <X size={16} />
          </button>
        </div>

        {/* Hidden source image used for drawing */}
        <img ref={imgRef} src={src} alt="" style={{ display: "none" }} onLoad={() => setOffset({ x: 0, y: 0 })} />

        {/* Preview canvas — drag to reposition */}
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
          <canvas
            ref={previewRef}
            width={CROP_SIZE}
            height={CROP_SIZE}
            style={{
              width: CROP_SIZE, height: CROP_SIZE,
              borderRadius: "50%", border: `2px solid ${t.accent}`,
              cursor: "grab", userSelect: "none",
              background: t.accentBg,
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          />
        </div>

        {/* Zoom slider */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.04em" }}>Zoom</span>
            <span style={{ fontSize: 11, fontFamily: FONT_MONO, color: t.textMuted }}>{zoom.toFixed(1)}×</span>
          </div>
          <input
            type="range" min={0.5} max={3} step={0.05}
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            style={{ width: "100%", accentColor: t.accent }}
          />
          <div style={{ fontSize: 11, color: t.textMuted, marginTop: 4 }}>Drag the preview to reposition</div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={handleConfirm}
            style={{
              flex: 1, padding: "9px 0", background: t.accent, color: "#fff", border: "none",
              borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 500,
              fontFamily: FONT_SANS, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            }}
          >
            <Upload size={14} /> Upload
          </button>
          <button
            onClick={onCancel}
            style={{
              flex: 1, padding: "9px 0", background: "transparent", color: t.textSecondary,
              border: `1px solid ${t.border}`, borderRadius: 8, cursor: "pointer",
              fontSize: 13, fontFamily: FONT_SANS,
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── AvatarUpload ─────────────────────────────────────────────────────────────

interface AvatarUploadProps {
  avatarUrl: string | null;
  initials: string;
  t: Theme;
  onAvatarChange: (url: string) => void;
}

export function AvatarUpload({ avatarUrl, initials, t, onAvatarChange }: AvatarUploadProps) {
  const [hovering, setHovering] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  function openFile() { inputRef.current?.click(); }

  function handleFile(file: File) {
    const err = validate(file);
    if (err) { toast.error(err); return; }
    const url = URL.createObjectURL(file);
    setCropSrc(url);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = ""; // reset so same file can be re-selected
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  const handleCropConfirm = useCallback(async (blob: Blob) => {
    setCropSrc(null);
    setUploading(true);
    setProgress(0);
    try {
      // uploadAvatar extracts avatarUrl from the returned UserProfileResponse.
      const result = await uploadAvatar(blob, setProgress);
      if (result.avatarUrl) onAvatarChange(result.avatarUrl);
      toast.success("Avatar updated.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to upload avatar.");
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }, [onAvatarChange]);

  const isActive = hovering || dragOver;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: "none" }}
        onChange={handleInputChange}
        aria-label="Upload avatar"
      />

      {/* Avatar container */}
      <div
        style={{ position: "relative", marginTop: -32, display: "inline-block" }}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <div style={{
          width: 72, height: 72, borderRadius: 16, background: t.accentBg,
          border: `3px solid ${t.card}`,
          boxShadow: `0 0 0 1px ${isActive ? t.accent : t.accentBorder}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22, fontWeight: 700, color: t.accent, fontFamily: FONT_MONO,
          overflow: "hidden", transition: "box-shadow 120ms",
          cursor: uploading ? "default" : "pointer",
        }}
          onClick={uploading ? undefined : openFile}
        >
          {uploading ? (
            <Loader2 size={22} color={t.accent} style={{ animation: "spin 1s linear infinite" }} />
          ) : avatarUrl ? (
            <img src={avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            initials
          )}
        </div>

        {/* Camera overlay */}
        {!uploading && (
          <div
            onClick={openFile}
            style={{
              position: "absolute", inset: 0, borderRadius: 16,
              background: isActive ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0)",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", transition: "background 120ms",
            }}
          >
            {isActive && <Camera size={22} color="#fff" strokeWidth={1.5} />}
          </div>
        )}

        {/* Edit button (bottom-right) */}
        {!uploading && (
          <button
            onClick={openFile}
            aria-label="Change avatar"
            style={{
              position: "absolute", bottom: -2, right: -2, width: 22, height: 22, borderRadius: "50%",
              background: t.accent, border: `2px solid ${t.card}`, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <Camera size={10} color="#fff" strokeWidth={2} />
          </button>
        )}
      </div>

      {/* Upload progress bar */}
      {uploading && (
        <div style={{ marginTop: 8, width: 72 }}>
          <div style={{ height: 3, borderRadius: 2, background: t.accentBg, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progress}%`, background: t.accent, transition: "width 100ms" }} />
          </div>
          <div style={{ fontSize: 10, fontFamily: FONT_MONO, color: t.textMuted, marginTop: 2, textAlign: "center" }}>{progress}%</div>
        </div>
      )}

      {/* Remove photo: DELETE /api/profile/me/avatar does not exist in the API. */}

      {/* Crop modal */}
      {cropSrc && (
        <CropModal
          src={cropSrc}
          t={t}
          onConfirm={handleCropConfirm}
          onCancel={() => { URL.revokeObjectURL(cropSrc); setCropSrc(null); }}
        />
      )}
    </>
  );
}
