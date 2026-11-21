---
name: Vokko Marketplace
colors:
  surface: '#f1fcf5'
  surface-dim: '#d1ddd6'
  surface-bright: '#f1fcf5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#ebf6ef'
  surface-container: '#e5f1ea'
  surface-container-high: '#dfebe4'
  surface-container-highest: '#dae5de'
  on-surface: '#141e1a'
  on-surface-variant: '#3e4943'
  inverse-surface: '#28332e'
  inverse-on-surface: '#e8f3ed'
  outline: '#6e7a73'
  outline-variant: '#bdc9c1'
  surface-tint: '#006c4c'
  primary: '#006446'
  on-primary: '#ffffff'
  primary-container: '#087f5b'
  on-primary-container: '#cfffe5'
  inverse-primary: '#78d9af'
  secondary: '#3d665a'
  on-secondary: '#ffffff'
  secondary-container: '#bce9d9'
  on-secondary-container: '#416a5e'
  tertiary: '#056447'
  on-tertiary: '#ffffff'
  tertiary-container: '#2d7d5e'
  on-tertiary-container: '#d0ffe6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#94f6ca'
  primary-fixed-dim: '#78d9af'
  on-primary-fixed: '#002115'
  on-primary-fixed-variant: '#005139'
  secondary-fixed: '#bfecdc'
  secondary-fixed-dim: '#a3d0c0'
  on-secondary-fixed: '#002019'
  on-secondary-fixed-variant: '#244e42'
  tertiary-fixed: '#a3f3cd'
  tertiary-fixed-dim: '#88d6b2'
  on-tertiary-fixed: '#002115'
  on-tertiary-fixed-variant: '#005139'
  background: '#f1fcf5'
  on-background: '#141e1a'
  surface-variant: '#dae5de'
typography:
  display:
    fontFamily: Manrope
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Manrope
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Manrope
    fontSize: 21px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Manrope
    fontSize: 17px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Manrope
    fontSize: 15px
    fontWeight: '500'
    lineHeight: 22px
    letterSpacing: 0em
  body-md:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Manrope
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Manrope
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Manrope
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  caption:
    fontFamily: Manrope
    fontSize: 11px
    fontWeight: '400'
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 16px
  margin: 20px
  space-xs: 4px
  space-sm: 8px
  space-md: 16px
  space-lg: 24px
  space-xl: 32px
---

## Brand & Style

This design system defines an on-demand, multi-service marketplace designed for high-trust transactions, immediate service fulfillment, and effortless service discovery. Drawing influence from modern utility-driven interfaces and curated hospitality services, the aesthetic balances precision, accessibility, and elevated craftsmanship.

### Aesthetic Foundation
- **Modern Minimalist Utility:** Purposeful whitespace, deliberate information hierarchy, and restrained decorative elements allow service offerings, provider profiles, and pricing to remain legible at a glance.
- **Tactile Softness:** Balanced edge treatments and subtle structural framing create an interface that feels friendly, responsive, and tangible under the thumb without sliding into playful skeuomorphism.
- **Atmospheric Clarity:** An airy, cool-tinted canvas paired with dense, deep emerald tones projects institutional safety, operational reliability, and modern efficiency.

## Colors

The palette establishes immediate brand recognition and visual stability across complex marketplace flows.

### Core Swatches
- **Primary Emerald (`#087F5B`):** Main interactive drivers, primary actions, and confirmed state anchors.
- **Primary Dark (`#066447`):** Pressed states, active micro-interactions, and deep focal accents.
- **Primary Light (`#E6F4EF`):** Tonal badge fills, selected card backings, and subtle highlight rings.
- **Secondary Mint (`#B7E4D4`):** Soft decorative highlights, progress indicator tracks, and low-priority chips.

### Neutrals
- **Background (`#F8FAF9`):** Canvas foundation providing a clean, low-fatigue backdrop.
- **Surface (`#FFFFFF`):** High-elevation layers, floating cards, sheets, and inputs.
- **Border (`#E8EEEB`):** Structural partition lines, segmented buttons, and container boundaries.
- **Text Primary (`#17211D`):** High-contrast editorial titles and primary data values.
- **Text Secondary (`#75827C`):** Subtitles, meta-tags, and secondary descriptions.
- **Text Muted (`#A0AAA5`):** Placeholders, disabled iconography, and unselected status labels.

### Semantic Tones
- **Success:** `#16834A` (Background: `#E9F7EF`) for confirmed bookings, completed services, and verified providers.
- **Warning:** `#C78316` (Background: `#FFF5DF`) for action-required notices, pending arrivals, and low availability.
- **Error:** `#D64545` (Background: `#FDECEC`) for cancellation warnings, validation errors, and payment issues.
- **Information:** `#2877C7` (Background: `#EAF3FD`) for platform updates, service disclaimers, and tips.

## Typography

The type system is powered by Manrope to deliver modern, geometric readability on small viewports.

### Style Guidance
- **Sentence Case Standard:** Apply sentence case across all headings, labels, button text, and sheet actions. Avoid forced all-caps.
- **Visual Weight Pairing:** Use `headline-sm` (17px/600) for list and card titles, paired with `body-md` (14px/400) for descriptions to preserve rhythm.
- **Tabular Figures:** When presenting pricing, dates, and order numbers, enable tabular numerals (`fontVariant: ['tabular-nums']`) to maintain visual alignment across rows and summary breakdowns.

## Layout & Spacing

Engineered for modern mobile viewport standards (referencing 393x852pt frames), layout constraints prioritize vertical thumb reach, thumb-accessible toolbars, and scroll containment.

### The 8-Point Grid
All spatial intervals follow strict 8-point and half-step (4px) increments:
- `4px` (space-xs): Inner badge padding, icon-to-label inline gaps.
- `8px` (space-sm): Tight internal card grouping, chip row spacing.
- `12px`: Form input horizontal stack spacing, nested child separation.
- `16px` (space-md): Default edge padding for containers and cards, list spacing.
- `20px` (margin): Screen margin baseline for full-width views.
- `24px` (space-lg): Section separators, headline-to-content offsets.
- `32px` (space-xl): Major block separations and flow terminal padding.
- `40px` / `48px`: Sheet headers, checkout sticky action buffers.

### Layout Geometry
- **Outer Canvas Margins:** 20px on portrait mobile frames, expanding to 24px on larger devices.
- **Horizontal Sliders:** Break out to edge-to-edge bleed with 20px leading offset, preserving 12px item gutters.
- **Sticky Footers:** Anchor floating primary actions to the bottom with safe-area insets + 16px vertical padding.

## Elevation & Depth

Visual hierarchy uses surface layering, clean structural borders, and subtle tinted shadows rather than intense black drops.

### Elevation Levels
- **Level 0 (Flat Canvas):** Neutral Background (`#F8FAF9`). No shadow, no border.
- **Level 1 (Card / List Surface):** Surface (`#FFFFFF`) with a 1px border (`#E8EEEB`). Shadow: `0px 2px 8px rgba(23, 33, 29, 0.04)`.
- **Level 2 (Interactive Floating / Active State):** Surface (`#FFFFFF`) with a 1px border (`#E8EEEB`). Shadow: `0px 8px 24px rgba(23, 33, 29, 0.08)`.
- **Level 3 (Modals / Bottom Sheets):** Surface (`#FFFFFF`) top-boundary accent. Shadow: `0px -4px 32px rgba(23, 33, 29, 0.12)`.

### Border Guidelines
- Avoid heavy dividers. Use structural 1px borders in `#E8EEEB` for cards and content groups.
- Selected states drop the standard border in favor of a 1.5px border in Primary Emerald (`#087F5B`) paired with a `#E6F4EF` fill.

## Shapes

The design uses an intentional, differentiated corner radius hierarchy matched to component scale and function:

- **12px Radius:** Input fields, filter buttons, segmented controls, small thumbnail containers.
- **14px Radius:** Standard buttons (height: 52px), primary sticky action triggers.
- **16px Radius:** Cards, booking overview panels, provider highlights, expandable list items.
- **24px Radius:** Modal overlays, bottom sheets, context drawers (top-left/top-right corners only).
- **Full Pill (9999px):** Status chips, search tags, category pills, verified indicator tags.

## Components

### Buttons
- **Height & Touch Zone:** Standard interactive height is 52px; minimum tap target is 44x44px.
- **Primary:** Background `#087F5B`, text `#FFFFFF`, typography `label-lg` (15px/600), radius 14px. Pressed state `#066447`.
- **Secondary / Soft:** Background `#E6F4EF`, text `#087F5B`, typography `label-lg` (15px/600), radius 14px.
- **Outline:** Background transparent, border 1px `#E8EEEB`, text `#17211D`, radius 14px. Pressed background `#F8FAF9`.

### Input Fields
- **Height & Structure:** Height 52px, radius 12px, background `#FFFFFF`, border 1px `#E8EEEB`, internal horizontal padding 16px.
- **Text:** Typography `body-md` (14px/400), text `#17211D`, placeholder `#A0AAA5`.
- **States:** Focused border is 1.5px `#087F5B` with an optional soft `#E6F4EF` inner halo; error border is 1.5px `#D64545`.

### Cards
- **Construction:** Background `#FFFFFF`, border 1px `#E8EEEB`, radius 16px, internal padding 16px.
- **Interactive Provider / Service Cards:** Apply Level 1 shadow on rest; transition to Level 2 shadow with a 1.5px `#087F5B` border on selection.

### Chips & Filter Tags
- **Structure:** Height 36px, radius 9999px (full pill), horizontal padding 14px.
- **Inactive:** Background `#FFFFFF`, border 1px `#E8EEEB`, text `#75827C`, typography `label-md`.
- **Active:** Background `#E6F4EF`, border 1px `#087F5B`, text `#087F5B`, typography `label-md`.

### Checkboxes & Radio Buttons
- **Touch Target:** Centered in a 44x44px tap area; visual asset is 22x22px.
- **Checkbox:** Radius 6px, border 1.5px `#E8EEEB`. When checked: fill `#087F5B`, border `#087F5B`, icon white checkmark.
- **Radio:** Radius 9999px (circle), border 1.5px `#E8EEEB`. When checked: border 2px `#087F5B`, inner dot `#087F5B` (10px diameter).

### Bottom Sheets
- **Structure:** Top corners radius 24px, background `#FFFFFF`, drag handle (width 36px, height 4px, radius 2px, fill `#E8EEEB`, top margin 12px, bottom margin 16px).
- **Padding:** 20px horizontal margin, safe-area inset at bottom.