import { ChakraProvider, createSystem, defaultConfig } from "@chakra-ui/react";
import React from "react";

// Single-accent monochrome design system:
// Crisp white/black/slate neutrals + one primary accent (Cobalt Blue #2563eb).
// Decorative palettes (purple, pink, teal, cyan) are unified onto the single blue accent
// or neutral slate; semantic red/green/amber remain available strictly for necessary states.
const SINGLE_ACCENT_BLUE = {
  50: { value: "#eff6ff" },
  100: { value: "#dbeafe" },
  200: { value: "#bfdbfe" },
  300: { value: "#93c5fd" },
  400: { value: "#60a5fa" },
  500: { value: "#3b82f6" },
  600: { value: "#2563eb" },
  700: { value: "#1d4ed8" },
  800: { value: "#1e40af" },
  900: { value: "#1e3a8a" },
  950: { value: "#172554" },
};

const RESTRAINED_SLATE = {
  50: { value: "#f8fafc" },
  100: { value: "#f1f5f9" },
  200: { value: "#e2e8f0" },
  300: { value: "#cbd5e1" },
  400: { value: "#94a3b8" },
  500: { value: "#64748b" },
  600: { value: "#475569" },
  700: { value: "#334155" },
  800: { value: "#1e293b" },
  900: { value: "#0f172a" },
  950: { value: "#020617" },
};

export const erpSystem = createSystem(defaultConfig, {
  theme: {
    tokens: {
      colors: {
        blue: SINGLE_ACCENT_BLUE,
        // Unify decorative non-semantic palettes onto the single accent or clean neutral slate
        purple: SINGLE_ACCENT_BLUE,
        teal: SINGLE_ACCENT_BLUE,
        cyan: SINGLE_ACCENT_BLUE,
        pink: RESTRAINED_SLATE,
      },
    },
  },
});

export function Provider({ children }: { children: React.ReactNode }) {
  return <ChakraProvider value={erpSystem}>{children}</ChakraProvider>;
}
