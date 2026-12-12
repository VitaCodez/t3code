import { useState } from "react";
import { useClientSettings } from "../../hooks/useSettings";
import { resolveWallpaperUrl, WALLPAPER_PRESET_DEFINITIONS } from "../../wallpaper";

export function WallpaperBackdrop() {
  const wallpaperMode = useClientSettings((settings) => settings.wallpaperMode);
  const wallpaperPreset = useClientSettings((settings) => settings.wallpaperPreset);
  const wallpaperCustomUrl = useClientSettings((settings) => settings.wallpaperCustomUrl);
  const wallpaperOpacity = useClientSettings((settings) => settings.wallpaperOpacity);
  const wallpaperBlur = useClientSettings((settings) => settings.wallpaperBlur);
  const wallpaperPixelated = useClientSettings((settings) => settings.wallpaperPixelated);
  const [loadError, setLoadError] = useState(false);

  if (wallpaperMode === "none") {
    return null;
  }

  const wallpaperUrl = resolveWallpaperUrl(wallpaperMode, wallpaperPreset, wallpaperCustomUrl);
  if (!wallpaperUrl || loadError) {
    return null;
  }

  const presetDef = WALLPAPER_PRESET_DEFINITIONS[wallpaperPreset];
  const isPixelated = wallpaperPixelated || (wallpaperMode === "preset" && presetDef?.pixelated);
  const dimmingFactor = Math.max(0, Math.min(100, 100 - wallpaperOpacity)) / 100;

  const baseScrimAlpha = (0.4 * (0.45 + dimmingFactor * 0.45)).toFixed(3);
  const gradientScale = 0.55 + dimmingFactor * 0.4;
  const vignetteScale = 0.5 + dimmingFactor * 0.5;
  // Combine all three readability scrims into one layer to avoid 3x full-screen alpha overdraw.
  const combinedScrimImage = [
    `radial-gradient(circle at center, rgb(0 0 0 / ${(0.35 * vignetteScale).toFixed(3)}), rgb(0 0 0 / ${(0.5 * vignetteScale).toFixed(3)}) 50%, rgb(0 0 0 / ${(0.8 * vignetteScale).toFixed(3)}))`,
    `linear-gradient(to top, rgb(0 0 0 / ${(0.85 * gradientScale).toFixed(3)}), rgb(0 0 0 / ${(0.55 * gradientScale).toFixed(3)}), rgb(0 0 0 / ${(0.35 * gradientScale).toFixed(3)}))`,
    `linear-gradient(rgb(0 0 0 / ${baseScrimAlpha}), rgb(0 0 0 / ${baseScrimAlpha}))`,
  ].join(", ");

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      data-wallpaper-backdrop=""
    >
      {/* Background artwork */}
      <img
        alt=""
        className="h-full w-full object-cover"
        onError={() => setLoadError(true)}
        onLoad={() => setLoadError(false)}
        src={wallpaperUrl}
        style={{
          filter: wallpaperBlur > 0 ? `blur(${wallpaperBlur}px)` : undefined,
          imageRendering: isPixelated ? "pixelated" : undefined,
          transform: wallpaperBlur > 0 ? "scale(1.05)" : undefined,
        }}
      />

      <div
        className="absolute inset-0"
        style={{
          backgroundImage: combinedScrimImage,
        }}
      />
    </div>
  );
}
