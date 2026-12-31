"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export interface IntegritySettings {
  antiCheatEnabled: boolean;
  randomizeQuestions: boolean;
  randomizeAnswers: boolean;
  allowSkip: boolean;
}

type PresetId = "flexible" | "balanced" | "maximum";

const PRESETS: ReadonlyArray<{
  id: PresetId;
  title: string;
  description: string;
  bestFor: string;
  settings: IntegritySettings;
}> = [
  {
    id: "flexible",
    title: "Flexible",
    description: "A relaxed setup for learning, practice, and low-stakes classroom activities.",
    bestFor: "Warm-ups, practice quizzes, homework, and formative checks.",
    settings: {
      antiCheatEnabled: false,
      randomizeQuestions: false,
      randomizeAnswers: false,
      allowSkip: true,
    },
  },
  {
    id: "balanced",
    title: "Balanced",
    description: "Randomizes delivery and keeps students moving in order without full Premium Mode monitoring.",
    bestFor: "Regular classroom quizzes and routine assessments.",
    settings: {
      antiCheatEnabled: false,
      randomizeQuestions: true,
      randomizeAnswers: true,
      allowSkip: false,
    },
  },
  {
    id: "maximum",
    title: "Maximum Security",
    description: "Combines randomized delivery with Premium Mode monitoring for stronger exam integrity.",
    bestFor: "Major exams, final assessments, and other high-stakes activities.",
    settings: {
      antiCheatEnabled: true,
      randomizeQuestions: true,
      randomizeAnswers: true,
      allowSkip: false,
    },
  },
];

function matchesPreset(settings: IntegritySettings, preset: IntegritySettings) {
  return (
    settings.antiCheatEnabled === preset.antiCheatEnabled &&
    settings.randomizeQuestions === preset.randomizeQuestions &&
    settings.randomizeAnswers === preset.randomizeAnswers &&
    settings.allowSkip === preset.allowSkip
  );
}

function SettingSwitch({
  label,
  description,
  checked,
  onChange,
  premium = false,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
  premium?: boolean;
}) {
  return (
    <div
      className={cn(
        "integrity-setting flex items-center justify-between gap-4 rounded-xl border p-3.5 transition-all",
        checked ? "border-primary/35 bg-primary/5" : "border-border bg-white",
        premium && checked && "border-amber-300 bg-amber-50/80",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-foreground">{label}</p>
          {premium && <span className="premium-badge">Premium</span>}
        </div>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange}
        className={cn(
          "relative h-6 w-11 flex-shrink-0 rounded-full transition-colors duration-300",
          checked ? (premium ? "bg-warning" : "bg-primary") : "bg-border",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#fff] shadow transition-transform duration-300",
            checked && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}

export default function IntegrityPresetSelector({
  settings,
  onChange,
  compact = false,
}: {
  settings: IntegritySettings;
  onChange: (settings: IntegritySettings) => void;
  compact?: boolean;
}) {
  const [animationKey, setAnimationKey] = useState(0);
  const activePreset = PRESETS.find((preset) => matchesPreset(settings, preset.settings));

  function selectPreset(preset: (typeof PRESETS)[number]) {
    onChange(preset.settings);
    setAnimationKey((value) => value + 1);
  }

  function updateSetting(key: keyof IntegritySettings) {
    onChange({ ...settings, [key]: !settings[key] });
  }

  return (
    <div className="space-y-4">
      <div
        role="radiogroup"
        aria-label="Delivery and integrity preset"
        className={cn("grid gap-3", compact ? "grid-cols-1" : "md:grid-cols-3")}
      >
        {PRESETS.map((preset) => {
          const selected = activePreset?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => selectPreset(preset)}
              className={cn(
                "group rounded-xl border p-4 text-left transition-all duration-300",
                selected
                  ? preset.id === "maximum"
                    ? "border-warning/70 bg-amber-50 shadow-[0_10px_28px_-16px_rgba(183,121,31,0.65)] ring-1 ring-warning/30"
                    : "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                  : "border-border bg-white hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-bold text-foreground">{preset.title}</span>
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold transition-all",
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-surface text-transparent group-hover:border-primary/40",
                  )}
                  aria-hidden="true"
                >
                  ✓
                </span>
              </div>
              <span className="mt-2 block text-xs leading-5 text-muted">{preset.description}</span>
              <span className="mt-3 block border-t border-border/70 pt-2.5 text-[11px] leading-4 text-muted">
                <strong className="font-semibold text-foreground">Best for:</strong> {preset.bestFor}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-xs">
        <span className="text-muted">
          Current setup: <strong className="text-foreground">{activePreset?.title ?? "Custom"}</strong>
        </span>
        {animationKey > 0 && (
          <span key={animationKey} className="integrity-status text-success">
            Settings updated
          </span>
        )}
      </div>

      <div
        key={`${activePreset?.id ?? "custom"}-${animationKey}`}
        className={cn("space-y-2.5", animationKey > 0 && "integrity-settings-change")}
      >
        <SettingSwitch
          label="Premium Mode"
          description="Fullscreen and app-switch monitoring, copy/paste event recording, and live violation logs."
          checked={settings.antiCheatEnabled}
          onChange={() => updateSetting("antiCheatEnabled")}
          premium
        />
        <SettingSwitch
          label="Randomize question order"
          description="Shuffles the delivered question order for each student."
          checked={settings.randomizeQuestions}
          onChange={() => updateSetting("randomizeQuestions")}
        />
        <SettingSwitch
          label="Randomize answer choices"
          description="Changes multiple-choice and true/false option order."
          checked={settings.randomizeAnswers}
          onChange={() => updateSetting("randomizeAnswers")}
        />
        <SettingSwitch
          label="Disable question skipping"
          description="Students answer in order and cannot jump ahead or return to earlier questions."
          checked={!settings.allowSkip}
          onChange={() => updateSetting("allowSkip")}
        />
      </div>

      {activePreset?.id === "maximum" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-5 text-amber-950">
          <strong>Why this makes copying harder:</strong> students can see questions and answer choices in
          different orders, reducing the value of looking at a nearby screen or comparing answers. When a
          random per-student question set is enabled, students can also receive different questions. Premium
          Mode adds fullscreen, focus, and copy/paste monitoring. These controls strongly deter cheating but
          cannot guarantee that it is impossible.
        </div>
      )}
    </div>
  );
}
