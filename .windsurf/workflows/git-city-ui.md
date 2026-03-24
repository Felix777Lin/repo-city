---
description: Plan and implement UI for Git City
custom_instructions: |
  For Git City project, when designing UI:
  1. Use dark theme as default (#0a0a1a background)
  2. Follow pixel-art aesthetic with modern glassmorphism
  3. Use cyan/blue accent colors for tech feel
  4. Ensure all floating panels have backdrop-blur
  5. Building colors map to programming languages
  6. Use Lucide icons only, no emojis
  7. All controls must be accessible and have proper cursor-pointer
  8. Respect prefers-reduced-motion for animations
---

# UI/UX Pro Max - Git City Edition

## Project Context
- **Type**: 3D Data Visualization Dashboard
- **Stack**: Next.js 16 + React Three Fiber + Tailwind CSS v4
- **Style**: Dark mode, cyberpunk city aesthetic, pixel-art influence
- **Main Feature**: Interactive 3D city representing GitHub repositories

## Design Principles

### 1. Visual Hierarchy
```
Priority 1: 3D Scene (immersive, full-screen)
Priority 2: Selected Building Info (right panel, persistent)
Priority 3: Floating Controls (corners, unobtrusive)
Priority 4: Tooltips & Overlays (contextual, temporary)
```

### 2. Color System

**Primary Colors**
```css
/* Background */
--bg-primary: #0a0a1a;      /* Deep space blue */
--bg-secondary: #111827;   /* Panel backgrounds */
--bg-glass: rgba(17, 24, 39, 0.95);

/* Accents */
--accent-cyan: #00d4ff;     /* Interactive */
--accent-green: #00ff88;    /* Success/Selected */
--accent-gold: #ffdd44;     /* Stars/Highlights */
--accent-blue: #3b82f6;     /* Links/Buttons */

/* Text */
--text-primary: #ffffff;
--text-secondary: #94a3b8;
--text-muted: #64748b;

/* Semantic */
--border-default: rgba(255, 255, 255, 0.1);
--border-hover: rgba(255, 255, 255, 0.2);
--shadow-glow: 0 0 20px rgba(0, 212, 255, 0.3);
```

**Programming Language Colors (for buildings)**
- JavaScript: #f7df1e
- TypeScript: #3178c6
- Python: #3776ab
- Go: #00add8
- Rust: #dea584
- Java: #b07219
- etc.

### 3. Typography

**Font Stack**
```css
--font-ui: 'Inter', system-ui, sans-serif;
--font-mono: 'JetBrains Mono', 'Fira Code', monospace;
--font-display: 'Inter', sans-serif;
```

**Scale**
- xs: 0.75rem (12px) - Labels, metadata
- sm: 0.875rem (14px) - Secondary text
- base: 1rem (16px) - Body text
- lg: 1.125rem (18px) - Emphasis
- xl: 1.25rem (20px) - Headings
- 2xl: 1.5rem (24px) - Major headings

### 4. Spacing System

**Layout**
- Panel padding: 1rem (16px)
- Section gap: 1.5rem (24px)
- Control spacing: 0.5rem (8px)

**Component Spacing**
- Button padding: px-3 py-2 (12px 8px)
- Card padding: p-4 (16px)
- List item gap: space-y-2 (8px)

### 5. Components

**Floating Panel**
```jsx
<div className="fixed top-20 right-4 z-50">
  <div className="bg-gray-900/95 backdrop-blur-md rounded-xl border border-gray-700 shadow-2xl p-4 min-w-64">
    {/* Content */}
  </div>
</div>
```

**Control Button**
```jsx
<button className="bg-gray-900/90 backdrop-blur text-white px-3 py-2 rounded-lg border border-gray-700 text-sm flex items-center gap-2 hover:bg-gray-800 hover:border-gray-600 transition-all duration-200 cursor-pointer">
  <Icon className="w-4 h-4" />
  <span>Label</span>
</button>
```

**Building Tooltip**
```jsx
<div className="fixed z-[100] pointer-events-none bg-gray-900/95 backdrop-blur-sm rounded-lg border border-gray-700 shadow-xl p-3 min-w-48">
  <div className="font-bold text-white text-sm">{repoName}</div>
  <div className="text-xs text-gray-400">{fullName}</div>
  <div className="flex items-center gap-2 mt-2">
    <span className="text-yellow-400">⭐ {stars}</span>
  </div>
</div>
```

## Animation Guidelines

### Timing
- Fast feedback: 100-150ms (button clicks)
- Standard transition: 200-300ms (hover, focus)
- Complex animation: 500-800ms (panel open, scene transitions)
- Ambient animation: 2000-4000ms (breathing lights, pulse)

### Easing
```css
--ease-smooth: cubic-bezier(0.4, 0, 0.2, 1);
--ease-bounce: cubic-bezier(0.68, -0.55, 0.265, 1.55);
--ease-expo: cubic-bezier(0.16, 1, 0.3, 1);
```

### Effects
- **Building appear**: Scale from 0 to 1 + translate Y from -100%
- **Building selected**: Ring pulse animation (opacity 0.3 → 0.6)
- **Window lights**: Sine wave opacity (0.6 → 1.0)
- **Hover**: Subtle glow + scale(1.02)

## Layout Structure

### Z-Index Scale
```
0-10:    3D Scene elements
20-30:   UI base layer
40-50:   Floating controls
60-70:   Dropdowns, popovers
80-90:   Tooltips
100-110: Modals, overlays
```

### Responsive Breakpoints
- Mobile: < 640px (simplified UI, collapsible panels)
- Tablet: 640px - 1024px (adjusted spacing)
- Desktop: > 1024px (full experience)

## Iconography

**Library**: Lucide React only
**Sizes**:
- xs: 14px (inline with text)
- sm: 16px (buttons, list items)
- md: 20px (section headers)
- lg: 24px (empty states, major actions)

**Common Icons**
- Settings: `Settings`
- Sort: `ArrowUpDown`
- Filter: `Filter`
- Search: `Search`
- Stats: `BarChart3`
- GitHub: `Github`
- Star: `Star`
- Close: `X`
- Delete: `Trash2`

## Accessibility Requirements

- All interactive elements: `cursor-pointer`
- Focus states: visible outline or ring
- Color contrast: minimum 4.5:1 for text
- Keyboard navigation: full support
- Reduced motion: respect `prefers-reduced-motion`

## Implementation Notes

1. **3D Canvas**: Full viewport, handle pointer events carefully
2. **UI Overlay**: Position fixed, pointer-events-auto on interactive elements
3. **State Management**: Keep UI state minimal, derive from building data
4. **Performance**: Use CSS transitions over JS animations where possible
5. **Consistency**: All panels share same border-radius, shadow, backdrop-blur

## Pre-Delivery Checklist

- [ ] No emoji icons (use Lucide only)
- [ ] All buttons have cursor-pointer
- [ ] Dark mode has proper contrast
- [ ] Tooltips don't overflow viewport
- [ ] Animations respect reduced-motion
- [ ] Panels have consistent styling
- [ ] Loading states are handled
- [ ] Empty states are designed
