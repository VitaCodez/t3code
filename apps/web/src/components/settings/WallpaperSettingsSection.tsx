import type { CSSProperties } from "react";
import { useRef } from "react";
import {
  DEFAULT_UNIFIED_SETTINGS,
  MAX_WALLPAPER_BLUR,
  MAX_WALLPAPER_MESSAGE_OPACITY,
  MAX_WALLPAPER_OPACITY,
  MIN_WALLPAPER_BLUR,
  MIN_WALLPAPER_MESSAGE_OPACITY,
  MIN_WALLPAPER_OPACITY,
  type RetroFontPreset,
} from "@t3tools/contracts";
import { msg, T, useGT, useMessages } from "gt-react";
import { Upload, X } from "lucide-react";

import { m as resolveMessage } from "../../i18n/messages";
import {
  RETRO_FONT_DEFINITIONS,
  resolveWallpaperAccent,
  WALLPAPER_PRESET_DEFINITIONS,
} from "../../wallpaper";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Switch } from "../ui/switch";
import { useSearchableSetting } from "./settingsSearch";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

export function WallpaperSettingsSection() {
  const searchableSetting = useSearchableSetting();
  const gt = useGT();
  const m = useMessages();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    wallpaperMode,
    wallpaperPreset,
    wallpaperCustomUrl,
    wallpaperOpacity,
    wallpaperBlur,
    wallpaperMessageOpacity,
    wallpaperPixelated,
    wallpaperAutoAccent,
    retroFontPreset,
  } = settings;

  const currentAccent = resolveWallpaperAccent(wallpaperMode, wallpaperPreset);

  const opacityRatio =
    (wallpaperOpacity - MIN_WALLPAPER_OPACITY) / (MAX_WALLPAPER_OPACITY - MIN_WALLPAPER_OPACITY);
  const opacitySliderStyle = {
    "--settings-slider-progress": `${opacityRatio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - opacityRatio}rem`,
  } as CSSProperties;

  const blurRatio =
    (wallpaperBlur - MIN_WALLPAPER_BLUR) / (MAX_WALLPAPER_BLUR - MIN_WALLPAPER_BLUR);
  const messageOpacityRatio =
    (wallpaperMessageOpacity - MIN_WALLPAPER_MESSAGE_OPACITY) /
    (MAX_WALLPAPER_MESSAGE_OPACITY - MIN_WALLPAPER_MESSAGE_OPACITY);
  const messageOpacitySliderStyle = {
    "--settings-slider-progress": `${messageOpacityRatio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - messageOpacityRatio}rem`,
  } as CSSProperties;

  const blurSliderStyle = {
    "--settings-slider-progress": `${blurRatio * 100}%`,
    "--settings-slider-fill-offset": `${0.5 - blurRatio}rem`,
  } as CSSProperties;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // High-resolution 4K and 8K wallpapers can easily exceed 10MB.
    // Allow large wallpapers up to 100MB.
    const maxBytes = 100 * 1024 * 1024;
    if (file.size > maxBytes) {
      alert(resolveMessage(msg("Image is too large. Please select an image under 100MB.")));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") {
        updateSettings({
          wallpaperMode: "custom",
          wallpaperCustomUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <SettingsSection id="appearance-wallpaper" title={gt("Wallpaper & Atmosphere")}>
      {/* Wallpaper Mode Selector */}
      <SettingsRow
        {...searchableSetting("wallpaper-mode")}
        description={gt(
          "Choose whether to display background wallpaper art behind your workspace.",
        )}
        resetAction={
          wallpaperMode !== DEFAULT_UNIFIED_SETTINGS.wallpaperMode ? (
            <SettingResetButton
              ariaLabel={gt("Reset wallpaper mode to default")}
              onClick={() =>
                updateSettings({
                  wallpaperMode: DEFAULT_UNIFIED_SETTINGS.wallpaperMode,
                })
              }
            />
          ) : null
        }
        control={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={wallpaperMode === "none" ? "secondary" : "outline"}
              onClick={() => updateSettings({ wallpaperMode: "none" })}
            >
              <T>Solid Theme</T>
            </Button>
            <Button
              size="sm"
              variant={wallpaperMode === "preset" ? "secondary" : "outline"}
              onClick={() => updateSettings({ wallpaperMode: "preset" })}
            >
              <T>Preset Wallpapers</T>
            </Button>
            <Button
              size="sm"
              variant={wallpaperMode === "custom" ? "secondary" : "outline"}
              onClick={() => updateSettings({ wallpaperMode: "custom" })}
            >
              <T>Custom Image</T>
            </Button>
          </div>
        }
      />

      {/* Preset selection cards */}
      {wallpaperMode === "preset" ? (
        <div className="my-2 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {Object.values(WALLPAPER_PRESET_DEFINITIONS).map((def) => {
            const isSelected = wallpaperPreset === def.id;
            const presetLabel = m(def.label);
            return (
              <button
                key={def.id}
                type="button"
                className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                  isSelected
                    ? "border-primary ring-2 ring-primary/40 shadow-lg"
                    : "border-border/60 hover:border-border hover:shadow-md"
                }`}
                onClick={() => updateSettings({ wallpaperPreset: def.id })}
              >
                <div className="relative h-28 w-full overflow-hidden bg-muted">
                  <img
                    alt={presetLabel}
                    src={def.url}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    style={{
                      imageRendering: def.pixelated ? "pixelated" : undefined,
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div
                    className="absolute bottom-2 right-2 size-3.5 rounded-full border border-white/20 shadow-sm"
                    style={{ backgroundColor: def.accentColor }}
                  />
                </div>
                <div className="p-3 bg-card/60 backdrop-blur-xs flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm text-foreground">{presetLabel}</span>
                    {isSelected && (
                      <span className="text-3xs font-semibold uppercase tracking-wider text-primary px-1.5 py-0.5 rounded-sm bg-primary/10">
                        <T>Active</T>
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                    {m(def.description)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Custom image options */}
      {wallpaperMode === "custom" ? (
        <div className="my-2 space-y-3 rounded-lg border border-border/60 p-3.5 bg-card/40">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-1.5">
              <Input
                size="compact"
                font="mono"
                placeholder={gt("Paste direct image URL (https://...)")}
                value={
                  wallpaperCustomUrl.startsWith("data:")
                    ? gt("(Uploaded local image)")
                    : wallpaperCustomUrl
                }
                disabled={wallpaperCustomUrl.startsWith("data:")}
                onChange={(e) => updateSettings({ wallpaperCustomUrl: e.target.value })}
              />
              {wallpaperCustomUrl && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  onClick={() => updateSettings({ wallpaperCustomUrl: "" })}
                  aria-label={gt("Clear custom wallpaper")}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="size-3.5" />
                <T>Upload Image</T>
              </Button>
            </div>
          </div>
          {wallpaperCustomUrl ? (
            <div className="relative h-28 w-full overflow-hidden rounded-md border border-border/80">
              <img
                src={wallpaperCustomUrl}
                alt={gt("Custom wallpaper preview")}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              <T>
                Paste an online image URL or upload any PNG, JPG, WebP, or GIF from your device
                (high-res up to 100MB supported).
              </T>
            </p>
          )}
        </div>
      ) : null}

      {/* Sliders: Opacity & Blur (shown when wallpaper is active) */}
      {wallpaperMode !== "none" ? (
        <>
          <SettingsRow
            {...searchableSetting("wallpaper-opacity")}
            description={gt(
              "Adjust wallpaper brightness and atmospheric contrast behind the code.",
            )}
            resetAction={
              wallpaperOpacity !== DEFAULT_UNIFIED_SETTINGS.wallpaperOpacity ? (
                <SettingResetButton
                  ariaLabel={gt("Reset wallpaper brightness to default")}
                  onClick={() =>
                    updateSettings({
                      wallpaperOpacity: DEFAULT_UNIFIED_SETTINGS.wallpaperOpacity,
                    })
                  }
                />
              ) : null
            }
            control={
              <div className="flex w-full items-center gap-3 sm:w-52">
                <output
                  className="min-w-12 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium tabular-nums text-foreground"
                  htmlFor="wallpaper-opacity"
                >
                  {wallpaperOpacity}%
                </output>
                <input
                  aria-label={gt("Wallpaper brightness")}
                  className="settings-slider min-w-0 flex-1"
                  id="wallpaper-opacity"
                  max={MAX_WALLPAPER_OPACITY}
                  min={MIN_WALLPAPER_OPACITY}
                  onChange={(event) => {
                    const value = Number(event.currentTarget.value);
                    if (value >= MIN_WALLPAPER_OPACITY && value <= MAX_WALLPAPER_OPACITY) {
                      updateSettings({ wallpaperOpacity: value });
                    }
                  }}
                  step={5}
                  style={opacitySliderStyle}
                  type="range"
                  value={wallpaperOpacity}
                />
              </div>
            }
          />

          <SettingsRow
            {...searchableSetting("wallpaper-blur")}
            description={gt("Blur the background to keep code and conversation text razor-sharp.")}
            resetAction={
              wallpaperBlur !== DEFAULT_UNIFIED_SETTINGS.wallpaperBlur ? (
                <SettingResetButton
                  ariaLabel={gt("Reset wallpaper blur to default")}
                  onClick={() =>
                    updateSettings({
                      wallpaperBlur: DEFAULT_UNIFIED_SETTINGS.wallpaperBlur,
                    })
                  }
                />
              ) : null
            }
            control={
              <div className="flex w-full items-center gap-3 sm:w-52">
                <output
                  className="min-w-12 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium tabular-nums text-foreground"
                  htmlFor="wallpaper-blur"
                >
                  {wallpaperBlur}px
                </output>
                <input
                  aria-label={gt("Wallpaper blur")}
                  className="settings-slider min-w-0 flex-1"
                  id="wallpaper-blur"
                  max={MAX_WALLPAPER_BLUR}
                  min={MIN_WALLPAPER_BLUR}
                  onChange={(event) => {
                    const value = Number(event.currentTarget.value);
                    if (value >= MIN_WALLPAPER_BLUR && value <= MAX_WALLPAPER_BLUR) {
                      updateSettings({ wallpaperBlur: value });
                    }
                  }}
                  step={1}
                  style={blurSliderStyle}
                  type="range"
                  value={wallpaperBlur}
                />
              </div>
            }
          />

          <SettingsRow
            {...searchableSetting("wallpaper-message-opacity")}
            description={gt(
              "Control how transparent or opaque chat text boxes and message bubbles appear over the wallpaper.",
            )}
            resetAction={
              wallpaperMessageOpacity !== DEFAULT_UNIFIED_SETTINGS.wallpaperMessageOpacity ? (
                <SettingResetButton
                  ariaLabel={gt("Reset text box opacity to default")}
                  onClick={() =>
                    updateSettings({
                      wallpaperMessageOpacity: DEFAULT_UNIFIED_SETTINGS.wallpaperMessageOpacity,
                    })
                  }
                />
              ) : null
            }
            control={
              <div className="flex w-full items-center gap-3 sm:w-52">
                <output
                  className="min-w-12 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium tabular-nums text-foreground"
                  htmlFor="wallpaper-message-opacity"
                >
                  {wallpaperMessageOpacity}%
                </output>
                <input
                  aria-label={gt("Text box opacity")}
                  className="settings-slider min-w-0 flex-1"
                  id="wallpaper-message-opacity"
                  max={MAX_WALLPAPER_MESSAGE_OPACITY}
                  min={MIN_WALLPAPER_MESSAGE_OPACITY}
                  onChange={(event) => {
                    const value = Number(event.currentTarget.value);
                    if (
                      value >= MIN_WALLPAPER_MESSAGE_OPACITY &&
                      value <= MAX_WALLPAPER_MESSAGE_OPACITY
                    ) {
                      updateSettings({ wallpaperMessageOpacity: value });
                    }
                  }}
                  step={5}
                  style={messageOpacitySliderStyle}
                  type="range"
                  value={wallpaperMessageOpacity}
                />
              </div>
            }
          />
          <SettingsRow
            {...searchableSetting("wallpaper-pixelated")}
            description={gt(
              "Maintain crisp pixel rendering without blur smoothing for 8-bit / pixel artwork.",
            )}
            control={
              <Switch
                checked={wallpaperPixelated}
                onCheckedChange={(checked) => updateSettings({ wallpaperPixelated: checked })}
                aria-label={gt("Pixel-art rendering")}
              />
            }
          />
        </>
      ) : null}

      {/* Tip 1: Auto-Accent Color Matching (Ambient Tint) */}
      <SettingsRow
        {...searchableSetting("wallpaper-auto-accent")}
        description={gt(
          "Extract and synchronize UI accents, glowing borders, and focus rings to match the wallpaper.",
        )}
        control={
          <div className="flex items-center gap-3">
            <div
              className="size-4 rounded-full border border-white/20 shadow-xs transition-colors"
              style={{ backgroundColor: currentAccent }}
              aria-label={gt("Current accent: {currentAccent}", { currentAccent })}
            />
            <Switch
              checked={wallpaperAutoAccent}
              onCheckedChange={(checked) => updateSettings({ wallpaperAutoAccent: checked })}
              aria-label={gt("Auto-accent tint matching")}
            />
          </div>
        }
      />

      {/* Tip 2: Pixel-Art / Retro Monospace Font Support */}
      <SettingsRow
        {...searchableSetting("retro-font-preset")}
        description={gt(
          "Pair your environment with nostalgic arcade pixel art or vintage CRT terminal typography.",
        )}
        resetAction={
          retroFontPreset !== DEFAULT_UNIFIED_SETTINGS.retroFontPreset ? (
            <SettingResetButton
              ariaLabel={gt("Reset retro font to default")}
              onClick={() =>
                updateSettings({
                  retroFontPreset: DEFAULT_UNIFIED_SETTINGS.retroFontPreset,
                })
              }
            />
          ) : null
        }
        control={
          <div className="flex flex-col gap-2 sm:w-64">
            <Select
              value={retroFontPreset}
              onValueChange={(val) => {
                if (val && val in RETRO_FONT_DEFINITIONS) {
                  updateSettings({ retroFontPreset: val as RetroFontPreset });
                }
              }}
            >
              <SelectTrigger size="sm" aria-label={gt("Retro font preset")}>
                <SelectValue>
                  {m(RETRO_FONT_DEFINITIONS[retroFontPreset]?.label ?? msg("Default"))}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup align="end">
                {Object.entries(RETRO_FONT_DEFINITIONS).map(([key, def]) => (
                  <SelectItem key={key} value={key}>
                    <div className="flex flex-col">
                      <span className="font-medium">{m(def.label)}</span>
                      <span className="text-2xs text-muted-foreground">{m(def.description)}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            {retroFontPreset !== "none" ? (
              <div
                className="rounded border border-border/80 bg-muted/50 p-2 text-xs text-foreground select-none"
                style={{
                  fontFamily: RETRO_FONT_DEFINITIONS[retroFontPreset]?.family,
                }}
              >
                {/* oxlint-disable-next-line t3code/no-untranslated-copy -- sample code snippet for font preview */}
                const status = &quot;READY_01&quot;;
              </div>
            ) : null}
          </div>
        }
      />
    </SettingsSection>
  );
}
