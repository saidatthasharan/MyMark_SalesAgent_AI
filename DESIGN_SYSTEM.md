# Design System — MyMark Sales Agent AI

## 1. Visual Identity & Principles
MyMark Sales Agent AI uses one unified, operationally focused enterprise SaaS design system across all 8 modules:
- **60-30-10 Color Discipline:**
  - **60% Canvas:** Cool Slate `#F8FAFC` (`--color-canvas`)
  - **30% Structural Surfaces:** White `#FFFFFF` (`--color-surface`) with crisp 1px hairline borders `#E2E8F0` (`--color-border-hairline`)
  - **10% Accent:** Slate Ink `#0F172A` for primary CTAs and Cobalt `#1D4ED8` for active focus/selection
  - **Semantic Status Text:** Emerald `#15803D` (Qualified / Operational), Amber `#B45309` (Qualifying / Escalated / Warning), Crimson `#B91C1C` (Opted Out / Error / Blocked) — always paired with explicit text labels (never color-only).
- **Typography (`src/index.css` & `index.html`):**
  - Headings & Brand: `Plus Jakarta Sans` (`--font-display`)
  - Body & Controls: `DM Sans` (`--font-sans`)
  - Metrics, Timestamps, Latencies, IDs: `IBM Plex Mono` (`--font-mono`) with `tabular-nums`
- **Restraint Rules:**
  - Single-elevation flat cards (`Panel`) with hairline borders — zero nested cards-within-cards.
  - Zero static pill badge enclosures around metadata; unboxed text with `·` separators.
  - Zero decorative pulsing status dots, random gradients, thick left accent borders, or code-comment prefixes.

## 2. Shared Component Library (`src/components/ui/Primitives.tsx`)
- `Panel` — Canonical surface container (`bg-white border border-slate-200/90 rounded-lg`).
- `SectionHeader` — Standardized panel header with title, muted description, and optional right action slot.
- `Button` — Four consistent variants (`primary`, `secondary`, `ghost`, `danger`), two heights (`sm`, `md`), single-line labels (`whitespace-nowrap shrink-0`), visible focus ring, and loading spinner state.
- `MetricTile` — Tabular KPI readout with label, monospace value, and contextual subtext.
- `StatusText` — Semantic text indicator.
- `Banner` — Info, warning, error, and success notification strips with `role="alert"` / `role="status"`.
- `EmptyState` — Clear explanation and primary recovery action for zero-data views.

## 3. Responsive Breakpoints
Tested across `360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px`:
- Sidebar collapses to an accessible slide-over drawer below `1024px` (`lg`).
- Leads data table transforms into stacked single-column cards below `768px` (`md`).
- Top sticky header remains `56px` (`h-14`), staying well below the 15% mobile viewport cap.
