"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { HelpCircle, Palette, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type ThemePresetId =
  | "default"
  | "caffeine"
  | "claude"
  | "corporate"
  | "ghibli"
  | "marvel"
  | "material"
  | "minimal"
  | "nature"
  | "perplexity"
  | "slack"
  | "pastel";

export type RadiusOption = "none" | "sm" | "md" | "lg";
export type ContentLayoutOption = "compact" | "full";
export type ScaleOption = "sm" | "md" | "lg";
export type SidebarVariantOption = "sidebar" | "inset" | "floating";
export type SidebarModeOption = "default" | "icon" | "full";

export interface ThemeCustomizerState {
  preset: ThemePresetId;
  font: string;
  radius: RadiusOption;
  contentLayout: ContentLayoutOption;
  scale: ScaleOption;
  sidebarVariant: SidebarVariantOption;
  sidebarMode: SidebarModeOption;
}

const DEFAULT_STATE: ThemeCustomizerState = {
  preset: "default",
  font: "Geist",
  radius: "sm",
  contentLayout: "full",
  scale: "md",
  sidebarVariant: "floating",
  sidebarMode: "default",
};

const STORAGE_KEY = "prakalp-theme-customizer";

const THEME_PRESETS: {
  id: ThemePresetId;
  label: string;
  swatch: string;
  primary?: string;
  primaryForeground?: string;
  charts?: [string, string, string, string, string];
}[] = [
  { id: "default", label: "Default", swatch: "#e5e5e5" },
  {
    id: "caffeine",
    label: "Caffeine",
    swatch: "#d4a373",
    primary: "#d4a373",
    primaryForeground: "#17130e",
    charts: ["#d4a373", "#b07d4f", "#e9c46a", "#8c5a3c", "#6b4226"],
  },
  {
    id: "claude",
    label: "Claude",
    swatch: "#d97757",
    primary: "#d97757",
    primaryForeground: "#ffffff",
    charts: ["#d97757", "#e09f7d", "#6b7280", "#c2593f", "#8d493a"],
  },
  {
    id: "corporate",
    label: "Corporate",
    swatch: "#2563eb",
    primary: "#2563eb",
    primaryForeground: "#ffffff",
    charts: ["#2563eb", "#0ea5e9", "#4f46e5", "#1d4ed8", "#38bdf8"],
  },
  {
    id: "ghibli",
    label: "Ghibli Studio",
    swatch: "#6b705c",
    primary: "#6b705c",
    primaryForeground: "#ffffff",
    charts: ["#6b705c", "#a5a58d", "#cb997e", "#ddbea9", "#3f4238"],
  },
  {
    id: "marvel",
    label: "Marvel",
    swatch: "#dc2626",
    primary: "#dc2626",
    primaryForeground: "#ffffff",
    charts: ["#dc2626", "#f59e0b", "#2563eb", "#991b1b", "#fbbf24"],
  },
  {
    id: "material",
    label: "Material Design",
    swatch: "#6366f1",
    primary: "#6366f1",
    primaryForeground: "#ffffff",
    charts: ["#6366f1", "#8b5cf6", "#06b6d4", "#ec4899", "#3b82f6"],
  },
  {
    id: "minimal",
    label: "Modern Minimal",
    swatch: "#3b82f6",
    primary: "#3b82f6",
    primaryForeground: "#ffffff",
    charts: ["#3b82f6", "#06b6d4", "#64748b", "#2563eb", "#0ea5e9"],
  },
  {
    id: "nature",
    label: "Nature",
    swatch: "#16a34a",
    primary: "#16a34a",
    primaryForeground: "#ffffff",
    charts: ["#16a34a", "#10b981", "#84cc16", "#0d9488", "#15803d"],
  },
  {
    id: "perplexity",
    label: "Perplexity",
    swatch: "#06b6d4",
    primary: "#06b6d4",
    primaryForeground: "#042f2e",
    charts: ["#06b6d4", "#14b8a6", "#38bdf8", "#0284c7", "#2dd4bf"],
  },
  {
    id: "slack",
    label: "Slack",
    swatch: "#9333ea",
    primary: "#9333ea",
    primaryForeground: "#ffffff",
    charts: ["#9333ea", "#e11d48", "#06b6d4", "#f59e0b", "#7e22ce"],
  },
  {
    id: "pastel",
    label: "Pastel Dreams",
    swatch: "#a78bfa",
    primary: "#a78bfa",
    primaryForeground: "#1e1b4b",
    charts: ["#a78bfa", "#f472b6", "#34d399", "#60a5fa", "#c084fc"],
  },
];

const FONT_GROUPS = [
  {
    group: "Sans",
    items: ["Geist"],
  },
];

const RADIUS_VALUES: Record<RadiusOption, string> = {
  none: "0rem",
  sm: "0.5rem",
  md: "0.625rem",
  lg: "0.875rem",
};

const SCALE_VALUES: Record<ScaleOption, string> = {
  sm: "13px",
  md: "14px",
  lg: "15px",
};

interface ThemeCustomizerContextValue {
  settings: ThemeCustomizerState;
  updateSettings: (patch: Partial<ThemeCustomizerState>) => void;
  resetSettings: () => void;
}

const ThemeCustomizerContext =
  React.createContext<ThemeCustomizerContextValue | null>(null);

export function useThemeCustomizer(): ThemeCustomizerContextValue {
  const ctx = React.useContext(ThemeCustomizerContext);
  if (!ctx) {
    return {
      settings: DEFAULT_STATE,
      updateSettings: () => {},
      resetSettings: () => {},
    };
  }
  return ctx;
}

function applySettingsToDocument(settings: ThemeCustomizerState) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  // Radius & Scale
  root.style.setProperty("--radius", RADIUS_VALUES[settings.radius]);
  root.style.fontSize = SCALE_VALUES[settings.scale];

  // Theme Preset (Theme Accent + All Chart Colors)
  const preset = THEME_PRESETS.find((p) => p.id === settings.preset);
  if (preset && preset.primary) {
    root.style.setProperty("--primary", preset.primary);
    root.style.setProperty(
      "--primary-foreground",
      preset.primaryForeground ?? "#ffffff"
    );
    root.style.setProperty("--sidebar-primary", preset.primary);
    root.style.setProperty(
      "--sidebar-primary-foreground",
      preset.primaryForeground ?? "#ffffff"
    );
    root.style.setProperty("--ring", preset.primary);

    if (preset.charts) {
      const [c1, c2, c3, c4, c5] = preset.charts;
      root.style.setProperty("--chart-1", c1);
      root.style.setProperty("--chart-2", c2);
      root.style.setProperty("--chart-3", c3);
      root.style.setProperty("--chart-4", c4);
      root.style.setProperty("--chart-5", c5);
      root.style.setProperty("--tone-emerald", c1);
      root.style.setProperty("--tone-blue", c2);
      root.style.setProperty("--tone-violet", c3);
      root.style.setProperty("--tone-amber", c4);
      root.style.setProperty("--tone-cyan", c5);
      root.style.setProperty("--tone-green", c1);
      root.style.setProperty("--tone-indigo", c3);
      root.style.setProperty("--tone-teal", c5);
      root.style.setProperty("--tone-orange", c4);
    }
  } else {
    [
      "--primary",
      "--primary-foreground",
      "--sidebar-primary",
      "--sidebar-primary-foreground",
      "--ring",
      "--chart-1",
      "--chart-2",
      "--chart-3",
      "--chart-4",
      "--chart-5",
      "--tone-emerald",
      "--tone-blue",
      "--tone-violet",
      "--tone-amber",
      "--tone-cyan",
      "--tone-green",
      "--tone-indigo",
      "--tone-teal",
      "--tone-orange",
    ].forEach((token) => root.style.removeProperty(token));
  }

  // Font Family — enforce Geist across the entire project
  document.body.style.fontFamily =
    'var(--font-geist-sans), "Geist Fallback", ui-sans-serif, system-ui, sans-serif';
}

export function ThemeCustomizerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] =
    React.useState<ThemeCustomizerState>(DEFAULT_STATE);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ThemeCustomizerState>;
        const merged = { ...DEFAULT_STATE, ...parsed };
        setSettings(merged);
        applySettingsToDocument(merged);
        return;
      }
    } catch {
      // Ignore malformed storage
    }
    applySettingsToDocument(DEFAULT_STATE);
  }, []);

  const updateSettings = React.useCallback(
    (patch: Partial<ThemeCustomizerState>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        applySettingsToDocument(next);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const resetSettings = React.useCallback(() => {
    setSettings(DEFAULT_STATE);
    applySettingsToDocument(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return (
    <ThemeCustomizerContext.Provider
      value={{ settings, updateSettings, resetSettings }}
    >
      {children}
    </ThemeCustomizerContext.Provider>
  );
}

function SegmentedRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (val: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-foreground">{label}</p>
      <div
        className="grid overflow-hidden rounded-lg border border-border bg-background/50"
        style={{
          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        }}
      >
        {options.map((opt, idx) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                "flex h-8 items-center justify-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                idx > 0 && "border-l border-border",
                active
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ThemeCustomizerPopover() {
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings, resetSettings } = useThemeCustomizer();
  const activePreset =
    THEME_PRESETS.find((p) => p.id === settings.preset) ?? THEME_PRESETS[0];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground hover:text-foreground"
          aria-label="Open Theme Customizer"
        >
          <Palette className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold leading-none text-foreground">
              Theme Customizer
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Customize your theme to your liking.
            </p>
          </div>
          <div className="flex items-center gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-foreground"
                    aria-label="Theme Customizer info"
                  >
                    <HelpCircle className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" className="max-w-52 text-xs">
                  Changes apply live across all dashboards and persist locally.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              aria-label="Reset theme settings"
              onClick={() => {
                resetSettings();
                setTheme("dark");
              }}
            >
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        </div>

        <div className="mt-4 space-y-3.5">
          {/* Theme Preset */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">Theme Preset</p>
            <Select
              value={settings.preset}
              onValueChange={(v) =>
                updateSettings({ preset: v as ThemePresetId })
              }
            >
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue>
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: activePreset.swatch }}
                    />
                    <span>{activePreset.label}</span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {THEME_PRESETS.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id} className="text-xs">
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: preset.swatch }}
                      />
                      <span>{preset.label}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Font */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">Font</p>
            <Select
              value={settings.font}
              onValueChange={(v) => updateSettings({ font: v })}
            >
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {FONT_GROUPS.map((grp) => (
                  <SelectGroup key={grp.group}>
                    <SelectLabel className="text-[11px] text-muted-foreground">
                      {grp.group}
                    </SelectLabel>
                    {grp.items.map((fontName) => (
                      <SelectItem
                        key={fontName}
                        value={fontName}
                        className="text-xs"
                      >
                        {fontName}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Color Mode */}
          <SegmentedRow
            label="Color Mode"
            value={(theme as "light" | "dark" | "system") ?? "dark"}
            onChange={(val) => setTheme(val)}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />

          {/* Radius */}
          <SegmentedRow
            label="Radius"
            value={settings.radius}
            onChange={(val) => updateSettings({ radius: val })}
            options={[
              { value: "none", label: "0" },
              { value: "sm", label: "SM" },
              { value: "md", label: "MD" },
              { value: "lg", label: "LG" },
            ]}
          />

          {/* Content Layout */}
          <SegmentedRow
            label="Content Layout"
            value={settings.contentLayout}
            onChange={(val) => updateSettings({ contentLayout: val })}
            options={[
              { value: "compact", label: "Compact" },
              { value: "full", label: "Full" },
            ]}
          />

          {/* Scale */}
          <SegmentedRow
            label="Scale"
            value={settings.scale}
            onChange={(val) => updateSettings({ scale: val })}
            options={[
              { value: "sm", label: "SM" },
              { value: "md", label: "MD" },
              { value: "lg", label: "LG" },
            ]}
          />

          {/* Sidebar Variant */}
          <SegmentedRow
            label="Sidebar Variant"
            value={settings.sidebarVariant}
            onChange={(val) => updateSettings({ sidebarVariant: val })}
            options={[
              { value: "sidebar", label: "Default" },
              { value: "inset", label: "Inset" },
              { value: "floating", label: "Floating" },
            ]}
          />

          {/* Sidebar Mode */}
          <SegmentedRow
            label="Sidebar Mode"
            value={settings.sidebarMode}
            onChange={(val) => updateSettings({ sidebarMode: val })}
            options={[
              { value: "default", label: "Default" },
              { value: "icon", label: "Icon" },
              { value: "full", label: "Full" },
            ]}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
