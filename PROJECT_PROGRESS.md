# SketchFlow — Project Documentation & Engineering Progress

**Document Version:** 1.5.0  
**Last Updated:** December 2026  
**Project Name:** SketchFlow  
**Project Type:** Excalidraw-inspired Online Whiteboard Application  
**Architecture:** Pure Client-Side Single Page Application (SPA)  

---

## 1. Project Overview

**SketchFlow** is a modern, responsive, client-side digital whiteboard inspired by Excalidraw. It delivers an intuitive, infinite-canvas drawing experience designed for diagramming, wireframing, architecture design, and freehand ideation directly in the web browser.

### 1.1 Core Objectives
- **Zero-Latency Interactions:** High-performance 60 FPS drawing and manipulation using native HTML5 Canvas 2D rendering.
- **Client-Side Autonomy:** 100% frontend architecture with no external server, database, or cloud dependencies. All state persistence, export rendering, and file processing happen locally in the browser.
- **Excalidraw Aesthetic:** Organic, hand-drawn look and feel alongside clean geometric rendering options, custom fill algorithms (hachure cross-hatching, semi-translucent, solid), and distinct roughness presets.
- **Robust Tooling Suite:** Complete vector primitives (rectangles, circles, diamonds, arrows, lines), freehand pencil strokes, multiline text elements, local image elements, and an object eraser.
- **State Management & History:** Full undo/redo history stacks, multi-selection marquee, eight-point transform handles, layer depth ordering, and persistent session storage.
- **Universal Theme Engine:** Production-ready Light Mode, Dark Mode, and System Default themes with zero visual flashing, LocalStorage persistence, and 100% canvas drawing color protection.

### 1.2 Architecture Diagram

```
+-----------------------------------------------------------------------------------------+
|                                    React 18 Shell                                       |
|  +--------------------+  +-----------------------+  +--------------------------------+  |
|  |     Navbar.jsx     |  |      Toolbar.jsx      |  |      PropertiesPanel.jsx       |  |
|  |  (Export/Import/   |  |   (11 Active Tools,   |  | (Stroke, Fill, Roughness,      |  |
|  | Clear/Theme/Help)  |  |    Tool Switching)    |  |  Fonts, Image Props, Opacity) |  |
|  +--------------------+  +-----------------------+  +--------------------------------+  |
|                                                                                         |
|  +-----------------------------------------------------------------------------------+  |
|  |                                  Whiteboard.jsx                                   |  |
|  |  +-------------------------------------+  +------------------------------------+  |  |
|  |  |           HTML5 Canvas              |  |         Inline Textarea DOM        |  |  |
|  |  | (Pointer Events, Viewport Transform,|  |  (Caret navigation, Multiline typing|  |  |
|  |  |   High-DPI Retina, Drag & Drop,     |  |    Ctrl+Enter commit, Esc cancel)  |  |  |
|  |  |   Theme-Aware Canvas & Grid)        |  |                                    |  |  |
|  |  +------------------+------------------+  +-----------------+------------------+  |  |
|  +---------------------|---------------------------------------|---------------------+  |
|                        |                                       |                        |
|  +---------------------v---------------------------------------v---------------------+  |
|  |                                DrawingEngine.js                                   |  |
|  |     Directs pointer events to active tool class; manages live previews & cursors  |  |
|  +-------------------------------------+---------------------------------------------+  |
|                                        |                                                |
|  +-------------------------------------v---------------------------------------------+  |
|  |              Tool Classes (SelectionTool, RectangleTool, ArrowTool, ...)           |  |
|  +-------------------------------------+---------------------------------------------+  |
|                                        |                                                |
|  +-------------------------------------v---------------------------------------------+  |
|  |              canvasStore.js & themeStore.js (Zustand Central State)               |  |
|  |  Elements, selectedIds, toolProperties, history, viewport, Light/Dark/System State |  |
|  +------------------+----------------------------------+-----------------------------+  |
|                     |                                  |                                |
|  +------------------v---------------+  +---------------v-----------------------------+  |
|  |         CanvasRenderer.js        |  |         storageUtils.js / exportUtils.js    |  |
|  | (Roughness, Hachure, Primitives, |  |   (Debounced LocalStorage, PNG 2x scale,    |  |
|  |  Image Rendering, Rotated Bounds,|  |       SVG Vector XML, JSON File I/O)        |  |
|  |      Bounding Box & Handles)     |  |                                             |  |
|  +----------------------------------+  |         imageStorage.js (IndexedDB Blobs)   |  |
|                                        +---------------------------------------------+  |
+-----------------------------------------------------------------------------------------+
```

### 1.3 Permanent Architecture Rules (Non-Negotiable)

For all ongoing and future development of the SketchFlow project, the following core architecture rules are strictly enforced:

#### 1. 100% Frontend Only
SketchFlow must permanently remain a pure client-side application.
- **Strictly Prohibited:**
  - Backend servers (Node.js runtime APIs, Express.js, Nest.js, Fastify, Python, etc.)
  - Databases (MongoDB, MySQL, PostgreSQL, SQLite on servers)
  - Backend-as-a-Service (Firebase, Supabase, Appwrite, PocketBase)
  - Cloud database sync services
  - Custom authentication servers or OAuth redirect requirements
  - External API dependencies for core functionality

#### 2. Allowed Technology Stack
- React.js
- Vite
- Modern JavaScript (ESM)
- Tailwind CSS
- HTML Canvas API (2D Context)
- Zustand
- IndexedDB (IDB)
- LocalStorage
- SVG
- Standard Browser APIs (File System Access API, Blob, URL, FileReader, Web Workers, Clipboard API, etc.)
- Service Workers & Progressive Web App (PWA) technologies

#### 3. Data Storage Mandate
All user data, drawings, multi-boards, templates, application settings, and history must be stored locally in the browser:
- **IndexedDB**: Primary binary storage for drawings, high-volume shape data, and local image assets (`sketchflow_db`, `image_assets`).
- **LocalStorage**: Preferences, UI toggles, grid settings, and lightweight element metadata references.
- **File System / File APIs**: Browser-native file pickers, drag-and-drop, clipboard paste, and download triggers for importing and exporting `.sketchflow` JSON, PNG, SVG, or other local files.

#### 4. Feature Development Principles
Every feature—present and future—must operate completely without server infrastructure:
- *Image Upload:* Local `FileReader` / `URL.createObjectURL` stored locally via IndexedDB binary blobs with in-memory caching.
- *Layers & Grouping:* Client-side array transforms, z-indices, and composite bounding boxes.
- *Multiple Boards & Templates:* Local board schemas stored in IndexedDB.
- *Offline Functionality:* Fully operational offline via standard browser caching or Service Workers.
- *PDF/Vector Export:* Client-side raster/vector engines (`canvas.toBlob`, SVG generator).

#### 5. Existing Architecture Protection
- Never rewrite the entire application or replace working drawing engines.
- Do not redesign or alter the existing UI without explicit user instruction.
- Do not break existing drawing tools or regression test suites.
- Preserve all working features.
- Update `PROJECT_PROGRESS.md` after completing any new feature.
- Always run `npm test` and `npm run build` after changes to verify zero regressions.

#### 6. Pre-Implementation Verification Rule
Before implementing any feature:
1. Verify that it can be implemented 100% in the client browser.
2. If a feature traditionally uses a backend (e.g. storage, processing, auth, synchronization), engineer a client-side alternative (IndexedDB, Web Crypto, Web Workers, local file handles).
3. Under no circumstances introduce backend servers or cloud services.

---

## 2. Technology Stack

| Technology | Purpose in SketchFlow |
| :--- | :--- |
| **React 18.3.1** | Component lifecycle, DOM overlay management, reactive UI controls, modals, and toolbar state. |
| **Vite 5.4.11** | Next-generation frontend tooling, Hot Module Replacement (HMR), and optimized production rollups. |
| **JavaScript (ESM)** | Modern ECMAScript (ES2022) with native ES Modules, class syntax, and zero compile-time TypeScript overhead. |
| **Tailwind CSS 3.4.15** | Utility-first styling for toolbar popovers, properties panels, color swatches, responsive layouts, and modals. |
| **HTML5 Canvas 2D API** | Primary drawing surface handling vector primitives, image rendering, high-DPI scaling, transformations, and coordinate clipping. |
| **Zustand 4.5.5** | High-performance, lightweight state management decoupled from React render cycles, powering canvas elements and history. |
| **Lucide React 1.16.0** | Professional, accessible vector UI icons for tools, viewport controls, alignment, and actions. |
| **IndexedDB API** | Browser-native transactional binary object store (`sketchflow_db`, `image_assets`) storing full-resolution image blobs locally without LocalStorage quota constraints. |
| **LocalStorage API** | Automated, debounced browser persistence restoring drawings across sessions and refreshes. |
| **SVG (Scalable Vector Graphics)** | Native SVG generation engine exporting vector artwork with embedded styles, image assets, and path definitions. |
| **Browser File & Clipboard API** | System file dialogs, canvas drag-and-drop file ingestion, and clipboard paste listener (`Ctrl + V`) for zero-friction image importing. |

---

## 3. Complete Feature Documentation

### 3.1 Drawing Tools

SketchFlow implements 11 specialized tool classes and capabilities under [`src/components/tools/`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/tools/):

1. **Selection Tool (`V` / `1`)**:
   - Single-element selection via precise geometry hit-testing.
   - Multi-element selection using drag-to-select marquee bounding box.
   - Translation of single or grouped elements with mouse/touch drag.
   - Proportional and directional resizing using 8 distinct bounding box handles.
   - Shift-click toggling for adding or removing individual shapes to/from an active selection.
2. **Hand Tool (`H`)**:
   - Free canvas navigation without altering elements.
   - Supports active tool panning, `Spacebar + Drag` shortcut, and Middle Mouse Button drag.
3. **Rectangle Tool (`R` / `2`)**:
   - Bidirectional drag-to-draw rectangle creation.
   - Normalization of negative width/height coordinates.
   - Sharp corners (`edgeStyle: 'sharp'`) or smooth curved corners (`edgeStyle: 'round'`).
   - Supports transparent, solid, semi-translucent, and hachure sketch fills.
4. **Circle / Ellipse Tool (`O` / `3`)**:
   - Drag-to-draw organic ellipses and circles.
   - Automatic center and radii calculation from bounding box.
   - Multi-pass sketchy stroke rendering and fill styles.
5. **Diamond Tool (`D` / `4`)**:
   - Rhombus geometry with four cardinal vertices (top, right, bottom, left).
   - Standardized flowchart decision node creation with full styling.
6. **Arrow Tool (`A` / `5`)**:
   - Directed linear arrow from origin `(x, y)` to endpoint `(x2, y2)`.
   - Dynamic arrowhead geometry computed via vector trigonometry with automatic stroke width scaling.
7. **Line Tool (`L` / `6`)**:
   - Two-point straight segment rendering with roughness jitter support.
8. **Pencil / Freehand Tool (`P` / `7`)**:
   - Continuous vector path collection without stroke disconnection.
   - Quadratic Bézier curve smoothing across recorded points.
   - Single-click micro-point support rendering visible round dots (`arc` pass).
9. **Text Tool (`T` / `8`)**:
   - Direct click-to-type inline editing with automatic caret focus.
   - Multiline support (`Enter` creates new line; `Ctrl + Enter` commits).
   - Double-click on existing canvas text to re-open editor in-place.
   - Font family choices: Handwritten (`Caveat`), Sans-serif (`Inter`), Monospace (`JetBrains Mono`).
   - Font sizes: Small (16px), Medium (24px), Large (36px), Extra Large (48px).
10. **Image Tool (`9`)**:
    - Upload image via file picker dialog from toolbar.
    - Drag and drop image files directly from operating system onto the canvas surface.
    - Clipboard paste (`Ctrl + V`) detection for instantaneous image placement.
    - Supports PNG, JPG, JPEG, WebP, and sanitized SVG formats up to 25MB.
    - Full image manipulation: 8-handle resizing, aspect ratio lock toggle, free rotation (-180° to +180°), opacity adjustments, layer ordering, duplicate, and deletion.
11. **Eraser Tool (`E` / `0`)**:
    - Single-click element deletion or continuous drag-to-erase sweep.
    - Deletes vector shapes and image elements with single-stroke batch undo support.

### 3.2 Selection & Transformation System

- **Bounding Box Computation:** Accurately calculated via [`geometryUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/geometryUtils.js) across all element types, including lines, arrows, multi-point pencil paths, and multiline text.
- **Eight-Point Resizing (`SelectionManager.js`)**:
  - Handles: `nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w`.
  - Opposite handle anchoring ensures intuitive resizing without coordinate inversion.
  - Directional scaling for group selections and endpoint scaling for lines/arrows.
- **Duplicate (`Ctrl + D`)**: Clones selected elements with a +20px offset and automatically shifts selection to duplicates.
- **Copy & Paste (`Ctrl + C`, `Ctrl + V`)**: In-memory clipboard enabling copying and pasting across canvas regions.
- **Layer Ordering**:
  - Bring to Front (`Ctrl + ]` or panel action).
  - Send to Back (`Ctrl + [` or panel action).
  - Bring Forward / Send Backward incremental layer shifts.
- **Alignment Controls**: Align Left, Align Center X, Align Right, Align Top, Align Middle Y, Align Bottom.

### 3.3 Canvas & Viewport Navigation

- **Infinite Canvas Experience:** Arbitrary pan offsets and continuous coordinate space.
- **Zoom Engine:**
  - Range clamped between 10% (0.1x) and 500% (5.0x).
  - Mouse-wheel zoom centered precisely at pointer coordinates.
  - Shortcut zoom (`Ctrl + +`, `Ctrl + -`, `Ctrl + 0` reset).
- **Center Canvas & Fit to Screen:**
  - `Center Canvas`: Calculates composite bounding box and pans viewport to center all elements.
  - `Fit to Screen`: Computes optimal zoom scale factor and pan offset to fit all elements within the current viewport dimensions with an 80px visual padding.
- **Grid Modes:** Cycling toggle between `Dots` (density scales with zoom), `Lines` (subtle grid graph paper), and `None` (plain background).
- **High-DPI Retina Rendering:** Canvas internal resolution automatically matches `window.devicePixelRatio` (e.g. 2x, 3x) while maintaining CSS layout coordinates.

### 3.4 Shape & Image Properties Panel

Located in the floating sidebar (`PropertiesPanel.jsx`), adapting contextually to selected elements:
- **Vector Shape Controls:**
  - **Stroke Color:** Quick-select palette (Black, Gray, Red, Orange, Amber, Green, Blue, Indigo, Purple, Pink) + HTML5 custom color picker.
  - **Background Fill:** Transparent toggle, solid color swatches, and hex picker.
  - **Fill Style:** `None`, `Semi` (35% alpha fill), `Solid`, `Hachure` (45° cross-hatch sketch lines).
  - **Stroke Width:** Thin (1px), Regular (2px), Bold (4px), Extra (6px).
  - **Stroke Style:** Solid, Dashed (`8 6`), Dotted (`3 5`).
  - **Roughness / Aesthetic:**
    - `Architect` (0): Sharp, geometric, precision CAD lines.
    - `Artist` (1): Natural, organic, hand-drawn sketch lines.
    - `Cartoonist` (2): Exaggerated, double-stroked playful sketch lines.
  - **Rectangle Corners:** Sharp vs Rounded edges.
  - **Text Controls:** Font Family (Caveat, Inter, JetBrains Mono), Font Size (S/M/L/XL), and Text Alignment (Left, Center, Right).
- **Dedicated Image Controls (When Image Element Selected):**
  - **Dimensions (Width & Height):** Interactive numeric pixel inputs showing true canvas size.
  - **Lock Aspect Ratio Toggle:** Switch between proportional constrained resizing (default) and freeform scaling.
  - **Rotation Slider & Presets:** Free rotation slider (-180° to +180°) and quick ±90° step buttons + reset to 0°.
  - **Opacity Slider:** 10% to 100% fine-grained transparency control.
  - **Layer Ordering:** Bring to Front, Send to Back, Bring Forward, Send Backward.
  - **Quick Actions:** Duplicate (`Ctrl + D`) and Delete (`Del` / `Backspace`).

### 3.5 History & State Management

- **Undo / Redo Stack:** Maintained in Zustand (`canvasStore.js`) with a 50-step circular snapshot stack.
- **Atomic Operations:** Dragging, resizing, rotating, multi-element erasing, and text editing commit only once on pointer release or commit, avoiding history pollution during active interaction.
- **Group Undo:** Erasing or moving multiple shapes/images in a single stroke is undone in a single `Ctrl + Z` step.

### 3.6 Text Tool Inline Workflow

```
[User presses 'T'] ──> [Clicks Canvas] ──> [Textarea mounts at exact world coordinate]
                                                     │
                                                     ▼
                                          [Auto-focus + caret set]
                                                     │
               ┌─────────────────────────────────────┴─────────────────────────────────────┐
               ▼                                                                           ▼
       [Types Multiline Text]                                                     [Presses Escape]
               │                                                                           │
       ┌───────┴───────────────────────┐                                                   ▼
       ▼                               ▼                                       [Discards edit without saving]
[Presses Ctrl + Enter]        [Clicks Canvas Outside]
       │                               │
       └───────────────┬───────────────┘
                       │
                       ▼
          [Measures text dimensions]
          [Commits permanent element to store]
          [Selects new text element]
          [Reverts active tool to 'selection']
```

- **Double-Click / Double-Tap Re-editing & Quick Creation:**
  - **Double-Click / Double-Tap on Existing Text:** Hit-tests existing text elements top-to-bottom, temporarily hides static canvas text rendering, and mounts the textarea overlay in-place with identical typography and styling.
  - **Double-Click / Double-Tap on Empty Canvas Area:** In `selection` and non-interfering shape tools (`rectangle`, `circle`, `diamond`, `arrow`, `line`), double-clicking (desktop) or double-tapping (mobile touch/pen via `DoubleTapDetector`) an empty canvas region mounts the inline text editor synchronously via `flushSync` and activates immediate input focus (`preventScroll: true`) at exact zoom- and pan-adjusted canvas coordinates. Non-text shapes/images, single-click Pencil dots, Eraser clicks, Hand pan mode, and single-click Text Tool behavior are unaffected.

### 3.7 Export and Import

- **Export as PNG:** High-resolution rasterization using an offscreen canvas at 2x device scale, bounding box cropping, custom background options, and preloaded bitmap images rendered with rotation and opacity.
- **Export as SVG:** Full vector SVG document generation with embedded CSS styles, hachure pattern definitions, polygon/ellipse/rect nodes, multiline text `<tspan>` tags, and embedded `<image>` elements with Base64 data and rotation transforms.
- **Export as JSON (`.sketchflow`):** Complete portable project serialization bundling element models, layer metadata, view settings, and a self-contained `assets: { [fileId]: { mimeType, base64 } }` dictionary enabling instant cross-machine file sharing without broken image links.
- **Import JSON:** File upload dialog parses, validates, sanitizes elements, extracts embedded assets into IndexedDB, and restores drawings with undo history preservation.

### 3.8 Persistence & Canvas Management

- **LocalStorage Sync:** Debounced (400ms) automatic saving of vector shapes and lightweight image metadata (`fileId`, bounds, angle, opacity) to key `sketchflow_canvas_data_v1`.
- **IndexedDB Asset Storage:** Binary Blobs stored asynchronously in `sketchflow_db` (`image_assets`), preventing LocalStorage quota exhaustion.
- **Session Restoration:** Automatically restores shapes, images, zoom, and pan offset on browser reload.
- **Clear Canvas Modal:** Displays a modal confirmation dialog before resetting canvas elements. Supports single-step undo if accidentally cleared.

### 3.9 Image Upload & Manipulation Architecture

```
                                [Image Ingestion]
                     ┌──────────────────┼──────────────────┐
                     ▼                  ▼                  ▼
             [Toolbar Picker]    [Drag & Drop]     [Clipboard Paste]
              (Shortcut '9')     (Canvas Drop)        (Ctrl + V)
                     │                  │                  │
                     └──────────────────┼──────────────────┘
                                        │
                                        ▼
                        [Format & Security Sanitization]
                         - PNG, JPG/JPEG, WebP, SVG
                         - SVG DOMParser strips <script>,
                           <foreignObject>, on*, javascript:
                         - Max 25MB file validation
                                        │
                                        ▼
                           [IndexedDB Storage Layer]
                         - Store binary Blob in sketchflow_db
                         - Assign unique fileId (img_<timestamp>_<rand>)
                         - Decode into in-memory hot cache
                                        │
                                        ▼
                           [Canvas Element Creation]
                         - Calculate default dimensions (max 500x500)
                         - lockAspectRatio: true, angle: 0, opacity: 100
                         - Position at cursor drop / viewport center
                         - Select element & switch to Selection Tool
                                        │
                                        ▼
                        [Interactive Manipulation & 2D Render]
                         - 8-Handle Resizing with Aspect Ratio Lock
                         - Full Angle Rotation (-180° to +180°)
                         - 4-Corner Rotated Bounding Box
                         - Inverse-Rotation Point Hit-Testing
                         - Undo/Redo, Duplicate, Layering, Export
```

#### Ingestion Workflow
1. **File Picker:** Clicking the toolbar Image icon (or pressing `9`) opens the native system file dialog filtered to `image/png,image/jpeg,image/webp,image/svg+xml`.
2. **Drag & Drop:** Users can drag images directly from their file manager onto the canvas. The drop coordinates are accurately translated to world coordinates via `screenToCanvas(e.clientX, e.clientY)`.
3. **Clipboard Paste:** Listens to window `paste` events. If clipboard items contain an image blob, it automatically creates an image centered within the user's active viewport.

#### Security & Validation
- **MIME & Extension Whitelist:** Strict acceptance of `image/png`, `image/jpeg`, `image/webp`, and `image/svg+xml`.
- **Client-Side SVG Sanitization:** To prevent XSS vulnerabilities, SVGs are parsed through browser `DOMParser`. The sanitizer systematically strips:
  - `<script>` and `<foreignObject>` tags.
  - Inline event handlers (`onload`, `onclick`, `onerror`, etc.).
  - `href` or `xlink:href` attributes containing `javascript:` URIs.
- **Size Limitation:** Rejects files exceeding 25MB with an informative toast message.

#### IndexedDB Segregation Model
- **Database:** `sketchflow_db` (Version 1).
- **Store:** `image_assets` (Key: `fileId`, Value: `{ fileId, blob, mimeType, timestamp }`).
- **Memory Hot Cache:** Decoded `HTMLImageElement` instances are held in an in-memory `Map` for instant, non-blocking 60 FPS canvas repaints without repeated Blob URL decoding.
- **Asynchronous Redraw Notifier:** `registerRedrawCallback` re-renders the canvas surface once background image assets finish loading into memory, eliminating blank frames.
- **Orphan Cleanup:** `cleanupUnusedImages(elements)` prunes unreferenced Blobs from IndexedDB when images are deleted or canvas is cleared.

#### Manipulation Capabilities
- **8-Handle Resizing:** Proportional scaling locked by default (`lockAspectRatio: true`). Can be unlocked in Properties Panel for freeform distortion.
- **Rotated Geometry:**
  - `geometryUtils.getElementBounds`: Computes the enclosing 4-corner bounding box for rotated images using trigonometric projections:
    $$\Delta x = \pm \frac{w}{2}\cos(\theta) \mp \frac{h}{2}\sin(\theta),\quad \Delta y = \pm \frac{w}{2}\sin(\theta) \pm \frac{h}{2}\cos(\theta)$$
  - `hitTestUtils.hitTestElement`: Applies inverse affine transformation matrix $(-\theta)$ centered at image midpoint, enabling 100% accurate hit-testing on rotated images.
- **Multi-Selection:** Images seamlessly combine with vector shapes in marquee selections, group translations, and batch actions.
- **Cross-Machine Portability:** Exported `.sketchflow` JSON files serialize all referenced image assets into an `assets` dictionary (`{ [fileId]: { mimeType, base64 } }`), allowing diagrams to be shared and opened on any computer without missing images.

### 3.10 Theme System (Light Mode, Dark Mode, System Default)

```
                            [Theme Selection]
                  ┌─────────────────┼─────────────────┐
                  ▼                 ▼                 ▼
             [Light Mode]      [Dark Mode]     [System Default]
              (Sun Icon)       (Moon Icon)      (Monitor Icon)
                  │                 │                 │
                  └─────────────────┼─────────────────┘
                                    │
                                    ▼
                      [useThemeStore State Manager]
                       - themePreference: 'light' | 'dark' | 'system'
                       - resolvedTheme: 'light' | 'dark'
                       - localStorage: 'sketchflow_theme_preference'
                                    │
                                    ▼
                      [DOM Synchronization & Tokens]
                       - html.classList.toggle('dark', isDark)
                       - html.setAttribute('data-theme', resolved)
                       - CSS variables: --sketch-bg, --sketch-panel,
                         --sketch-border, --sketch-text, --sketch-grid-*
                       - Immediate <head> anti-flash execution
                                    │
                  ┌─────────────────┴─────────────────┐
                  ▼                                   ▼
       [UI Panels & Components]           [Canvas Rendering Engine]
       - Navbar, Toolbar, Panels,         - Background: #fbfbfa / #121212
         Modals, Dropdowns, Tooltips,     - Grid dots & lines adapt
         Inputs, Scrollbars adapt         - DRAWING ELEMENTS 100% INVARIANT:
                                            strokeColor, fillColor, text colors,
                                            image pixels, and exports UNTOUCHED
```

#### Theme Preferences
1. **Light Mode (`light`):** Clean, paper-white canvas background (`#fbfbfa`), pure white floating panels (`#ffffff`), subtle gray borders (`#e4e4e7`), and crisp dark typography (`#18181b`).
2. **Dark Mode (`dark`):** High-contrast dark canvas workspace (`#121212`), elevated charcoal panels (`#1e1e1e`), subtle dark borders (`#27272a`), and readable light typography (`#f4f4f5`).
3. **System Default (`system`):** Follows the operating system's color scheme via `window.matchMedia('(prefers-color-scheme: dark)')` with real-time dynamic listener callbacks.

#### Zero-Flash Initialization
An inline, synchronous script in `<head>` of `index.html` inspects `sketchflow_theme_preference` in LocalStorage before the DOM paints, instantly toggling `.dark` on `document.documentElement` and eliminating light-to-dark flashing.

#### Canvas Protection & Color Invariance (Critical Design Contract)
- **Zero Drawing Alteration:** Changing application themes does **NOT** modify or invert drawing element colors. A black shape stroke drawn as `#1e1e1e` remains `#1e1e1e`; colored arrows, rectangles, diamonds, and freehand pencil paths retain their exact hex values.
- **Image Pixel Protection:** Bitmaps and SVG vector images are rendered directly without CSS filters (`filter: invert(...)` is strictly forbidden).
- **Undo / Redo Isolation:** Theme switching does not pollute or mutate canvas undo/redo history stacks.
- **Export Fidelity:** Exported PNG, SVG, and JSON files retain the user's authentic drawing elements, colors, and asset embeddings without theme interference.

### 3.11 Multiple Boards Management System

SketchFlow includes an enterprise-grade, client-side Multiple Boards Management System that enables users to create, organize, switch between, duplicate, rename, and delete multiple independent whiteboards within a single browser session.

#### Architecture & Isolation Principles
- **100% Frontend & Client-Side:** Operates completely without backend APIs, cloud databases, or authentication servers.
- **Strict Board Isolation:** Each whiteboard maintains completely independent data:
  - Vector shapes and freehand pencil strokes
  - Text elements and image elements
  - Element coordinates, layers, colors, and roughness settings
  - Canvas viewport state (pan offset `panX`, `panY` and zoom factor `zoom`)
  - Grid mode preferences (`dots`, `lines`, `none`)
  - Undo/redo history stacks (per-board session stacks preventing cross-board history pollution)
- **Zero Drawing Bleed:** Switching whiteboards instantly flushes the active board's pending changes, clears current selection, restores target board state with deep clones, and updates the canvas without visual flash or stale element retention.

#### IndexedDB & LocalStorage Hybrid Schema
SketchFlow uses a dual-tier persistence architecture in IndexedDB (`sketchflow_db` v2) and LocalStorage:

1. **IndexedDB (`sketchflow_db`):**
   - **`boards` Object Store (keyPath: `id`):** Stores complete board records:
     ```javascript
     {
       id: "board_m5x7z1_8f92a",        // Unique collision-resistant board ID
       name: "System Architecture",     // Human-readable board title
       createdAt: 1730700000000,        // Timestamp of creation
       updatedAt: 1730700050000,        // Timestamp of last modification
       elements: [ ... ],               // Independent array of canvas elements
       viewport: {
         zoom: 1.25,
         panX: 150,
         panY: 80
       },
       gridSettings: {
         gridType: "dots"
       },
       thumbnail: "data:image/png;...", // Auto-generated visual preview
       metadata: {
         elementCount: 18
       }
     }
     ```
   - **`image_assets` Object Store (keyPath: `fileId`):** Stores high-resolution binary image blobs and base64 strings.
2. **LocalStorage:**
   - **`sketchflow_active_board_id`:** Tracks active board ID across page reloads and browser sessions.
   - **`sketchflow_migration_v2_done`:** Idempotency guard flag ensuring legacy single-board migration executes exactly once.
   - **`sketchflow_canvas_data_v1`:** Mirrored active board data for seamless backward compatibility with legacy tools.

#### Board Switching Lifecycle
When switching between boards:
1. **Immediate Flush:** Cancels any active debounce timers and synchronously persists the outgoing board to IndexedDB and LocalStorage (`flushSaveCurrentBoard`).
2. **History Caching:** Saves the outgoing board's `history` and `historyIndex` into an in-memory session cache (`boardHistoryCache`).
3. **Target Load:** Fetches the incoming board from IndexedDB or memory cache.
4. **Deep Clone:** Performs a deep clone of the elements array to prevent shared references between boards.
5. **Asset Preloading:** Asynchronously preloads any image assets referenced on the target board via `loadImageAsset(fileId)`.
6. **State Restoration:** Synchronously updates `useCanvasStore`:
   - `elements`: Cloned target elements
   - `panOffset`: Target `panX`, `panY`
   - `zoom`: Target `zoom`
   - `gridType`: Target `gridType`
   - `selectedIds`: Cleared to `[]`
   - `history` & `historyIndex`: Restored from `boardHistoryCache` (or initialized with snapshot)
   - `activeBoardId` & `activeBoardName`: Updated
7. **Active Board Tracking:** Persists new active board ID to `localStorage.getItem('sketchflow_active_board_id')`.

#### Safe Image Asset Reference Management
- Multiple boards can safely reference the same image file ID (`fileId`), such as when duplicating a board.
- Deleting an element or deleting a board performs safe reference validation across **all remaining boards** in IndexedDB (`getAllReferencedFileIds`).
- Orphan image cleanup (`cleanupOrphanImages`) purges an image asset from storage **only if zero remaining boards** reference its `fileId`, preventing broken image icons or data loss.

#### Backward-Compatible Legacy Migration
- On initial launch after upgrading to version 1.3.0, `migrateLegacyBoard()` detects existing legacy drawings in `sketchflow_canvas_data_v1`.
- If legacy drawing elements exist, they are automatically migrated into a new default board ("My Whiteboard") in IndexedDB with exact element geometry, viewport coordinates, and grid mode.
- Migration is **100% idempotent**: subsequent launches, reloads, or function invocations check `sketchflow_migration_v2_done` and never duplicate boards.
- Legacy storage keys are preserved during and after migration for zero data loss.

#### Multi-Board Project Export & Import
- **`.sketchflow-project` Export:** Serializes project metadata, all boards in IndexedDB, and all bundled image assets (as base64) into a single portable JSON file.
- **Project Import:** Validates file structure, restores image assets into IndexedDB, resolves board ID collisions safely by generating unique IDs, and switches to the imported active board.
- **Backward Compatibility:** Single-board `.sketchflow` files continue to export and import without disruption.

#### Board Management Interface (`BoardManagerModal.jsx`)
- Professional modal accessible from Navbar via the active board switcher pill.
- Responsive card grid displaying:
  - Board name with inline rename modal
  - Auto-generated visual thumbnail preview (with fallback for empty canvases)
  - Element count badge
  - Relative modified time ("Updated 2m ago") and created date
  - Active board indicator badge with pulse animation
  - Three-dot actions menu (Open, Rename, Duplicate, Delete)
- Search filter: Real-time substring filter on board names.
- Multi-criteria sorting:
  - Recently Modified (default)
  - Creation Date (Newest first)
  - Creation Date (Oldest first)
  - Name (A – Z)
  - Name (Z – A)
  - Most Elements
- Safe board deletion with confirmation modal displaying board name; automatically falls back to an available board or creates a clean default board if the last board is deleted.
- Real-time auto-save indicator in Navbar: "Saving..." with spinner, "Auto-saved locally" with checkmark, or "Save failed" with alert badge.

---

### 3.12 Double-Click / Double-Tap to Create Text Architecture (v1.5.0)

SketchFlow provides immediate, friction-free text creation by double-clicking (desktop) or double-tapping (mobile) directly on empty canvas areas without requiring manual tool switching, while preserving every capability of the dedicated Text Tool (`T`).

1. **Unified Target Resolution ([`canvasInteractionUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/canvasInteractionUtils.js)):**
   - `resolveCanvasDoubleInteractAction({ canvasPoint, elements, zoom, activeTool })` resolves actions deterministically:
     1. Existing text elements hit-tested top-to-bottom open for in-place editing (`action: 'edit_text'`).
     2. Non-interfering active tools (`selection`, `rectangle`, `circle`, `diamond`, `arrow`, `line`) hitting an empty canvas region (zero overlapping elements) open a new text editor (`action: 'create_text'`).
     3. Active tools where single-click has immediate actions (`text`, `pencil`, `eraser`, `hand`) or clicks landing on non-text shapes/images return `action: 'none'`.
2. **Mobile Touch Double-Tap Recognizer (`DoubleTapDetector`):**
   - Tracks single-finger `touch`/`pen` taps inside [`Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx) (`maxDelayMs: 350`, `maxHoldMs: 350`, `maxMovePx: 12`, `maxDistancePx: 28`).
   - Automatically invalidates tap history on single-finger drawing drags, two-finger pinch/pan navigation (`activePointerCount > 1`), triple taps, and `pointercancel` events.
   - Deduplicates native trailing `dblclick` events (`lastTouchDoubleTapTimeRef`) so mobile and touchscreen hybrid browsers never trigger twice.
   - [`SelectionTool.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/tools/SelectionTool.js) applies a `6 / zoom` touch jitter deadzone on initial tap-drag checks so minor thumb roll (`< 6px`) while double-tapping existing text never nudges text coordinates.
3. **Synchronous Keyboard Activation & Conflict Protection ([`Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx)):**
   - Uses `flushSync` from `react-dom` and `focus({ preventScroll: true })` inside user tap/double-click handlers so mobile browsers open the virtual keyboard immediately without scrolling ancestor viewports.
   - Synchronizes `editingTextRef` alongside React state (`syncSetEditingText`), reads live store viewport/elements on demand (`useCanvasStore.getState()`), keys auto-focus strictly by `editingSessionKey` (preserving mid-text caret position during typing), guards against premature synthetic blur within `140ms` of editor mount (`editorOpenedAtRef`), and halts event bubbling (`onDoubleClick={(e) => e.stopPropagation()}`).

---

### 3.5 Mobile Responsive & Touch System Architecture (v1.4.0)

SketchFlow incorporates a fully responsive, touch-first mobile architecture providing parity across smartphone viewports (320px–480px), large phones (481px–640px), tablets (641px–1024px), and desktop displays (1025px+):

1. **Responsive Viewport Adaptation Strategy:**
   - **Desktop Layout Preserved:** Floating top-center toolbar, floating left Properties Panel, standard top Navbar, and multi-island bottom controls remain unaltered on desktop screens.
   - **Mobile Bottom Toolbar:** On screens `< 768px`, the drawing toolbar automatically relocates to the bottom of the viewport (`bottom-3 left-1/2 -translate-x-1/2 mb-safe`), featuring smooth horizontal scrolling (`overflow-x-auto no-scrollbar touch-pan-x`) and touch-target sizing (`size="touch"`, min 44 × 44 CSS pixels) for all 11 drawing tools.
   - **Properties Slide-Up Drawer:** Properties Panel converts into an ergonomic floating "Style" pill at `bottom-20 right-3 mb-safe` with live color indicator. Tapping opens a full-featured slide-up bottom sheet drawer with drag handle, constrained to `max-h-[75vh]` with smooth vertical scrolling.
   - **Floating Mobile Undo / Redo & Zoom Island:** Positioned at `bottom-20 left-3 mb-safe` directly above the mobile toolbar, providing 1-tap Undo, Redo, and Fit-to-Screen controls.
   - **Compact Header & Slide-Out Menu:** Mobile Navbar collapses board switcher and branding into a compact header with a `MoreVertical` button that reveals a slide-out drawer hosting Export (PNG, SVG, JSON, Project), Import, Clear Canvas, Theme toggle, and Shortcuts.

2. **Touch-First Canvas Engine & Gestures:**
   - **Multi-Touch Pinch-to-Zoom & Pan:** Native pointer tracking calculates two-finger distance and midpoint dynamically, scaling zoom between 0.1x and 5.0x with sub-pixel canvas offsets.
   - **Staggered Pinch Cancellation:** Prevents rogue 1-finger strokes or marquee boxes if one finger touches down milliseconds before the second during pinch gestures (`previewElement = null` and `selectionTool.mode = 'idle'` on `activePointers.size === 2`).
   - **Touch-Aware Resize Handles:** `SelectionManager` automatically applies a generous 16px touch radius for fingertips (vs 8px for precision mouse pointers), scaled by canvas zoom.
   - **Virtual Keyboard Friendly Text Editing:** Inline text editor overlay renders accessible "Done" (commit) and "Cancel" touch buttons to overcome mobile virtual keyboards lacking physical `Ctrl+Enter` or `Esc` keys.

3. **Safe-Area Insets & 320px Viewport Safety:**
   - Viewport meta configured with `viewport-fit=cover` and double-tap zoom suppression.
   - Dedicated Tailwind utilities (`.pb-safe`, `.pt-safe`, `.pl-safe`, `.pr-safe`, `.mb-safe`) dynamically read `env(safe-area-inset-*)`.
   - All modals (`BoardManagerModal`, `ConfirmModal`, `ShortcutsModal`, Rename/Delete dialogs) enforce `max-w-[calc(100vw-2rem)]`, guaranteeing zero clipping or horizontal scroll on 320px–360px displays.

---

## 4. Major Bugs Identified and Fixed

### 4.1 Drawing Engine Fixes

#### Issue 1: React State Latency in Pointer Event Handling
- **Problem:** Fast mouse movements produced disconnected freehand strokes or dropped pointer-up events.
- **Root Cause:** Using asynchronous React `useState` hooks for tracking pointer coordinates and drag states introduced a 16–32ms latency gap between user input and render updates.
- **Solution:** Replaced interaction state with synchronous mutable React references (`isPointerDownRef`, `panStartRef`, `activePointersRef`, `textClickDownRef`).
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified. High-speed freehand strokes record 200+ continuous points without breaks.

#### Issue 2: Pointer Capture Interference Caused by `pointerleave`
- **Problem:** Dragging a shape or drawing outside the canvas viewport boundary halted interactions unexpectedly.
- **Root Cause:** Without pointer capture, moving the mouse beyond the `<canvas>` element boundary fired `pointerleave` or `pointerout`, losing tracking.
- **Solution:** Added `e.target.setPointerCapture(e.pointerId)` on pointer down and `releasePointerCapture` on pointer up.
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified. Dragging continues seamlessly when mouse traverses outside the browser window.

#### Issue 3: Resize Handle Visual and Hit-Test Coordinate Mismatch
- **Problem:** Clicking directly on a resize handle sometimes failed to trigger resizing, particularly at non-100% zoom levels.
- **Root Cause:** Visual handles in `CanvasRenderer.js` included a 4px zoom-adjusted visual padding (`pad = 4 / zoom`), but `geometryUtils.js` calculated handle hit boxes without accounting for the offset.
- **Solution:** Synchronized handle bounding calculations in [`geometryUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/geometryUtils.js) with the renderer’s padded bounding box.
- **Files Modified:** [`src/utils/geometryUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/geometryUtils.js), [`src/components/canvas/SelectionManager.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/SelectionManager.js).
- **Verification Status:** Verified. NW, NE, SW, SE, N, S, E, W handles hit-tested and verified across 50% to 200% zoom.

#### Issue 4: Transparent Shape Hit-Testing Failure
- **Problem:** Rectangles and circles with `backgroundColor: 'transparent'` could only be selected by clicking precisely on their 1–2px stroke.
- **Root Cause:** Ray-casting hit-testing required point-on-border distance checks and rejected all clicks inside the shape interior if fill was none or transparent.
- **Solution:** Enhanced [`hitTestUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/hitTestUtils.js) to treat the full interior bounding box of closed shapes (rectangles, diamonds, ellipses) as selectable, matching modern whiteboard UX.
- **Files Modified:** [`src/utils/hitTestUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/hitTestUtils.js).
- **Verification Status:** Verified. Clicks anywhere inside transparent shapes select the element.

#### Issue 5: Single-Click Pencil Dot Visibility
- **Problem:** Clicking the pencil tool once without dragging created an element with 1 point that failed to render on canvas.
- **Root Cause:** Canvas path drawing used `ctx.quadraticCurveTo` requiring at least 2 points to draw a segment.
- **Solution:** Added a single-point branch in [`CanvasRenderer.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/CanvasRenderer.js) rendering `ctx.arc(p[0].x, p[0].y, strokeWidth / 2, 0, Math.PI * 2)` to display a distinct circular dot.
- **Files Modified:** [`src/components/canvas/CanvasRenderer.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/CanvasRenderer.js).
- **Verification Status:** Verified. Single clicks produce visible pencil dots.

#### Issue 6: Arrowhead Geometry Issues
- **Problem:** Arrowheads appeared distorted, inverted, or disconnected at short distances or steep angles.
- **Root Cause:** Arrowhead length was fixed and angle calculation did not constrain minimum line lengths.
- **Solution:** Implemented dynamic arrowhead scaling in [`CanvasRenderer.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/CanvasRenderer.js) and [`ArrowTool.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/tools/ArrowTool.js) using clamped head length based on stroke width and line magnitude.
- **Files Modified:** [`src/components/canvas/CanvasRenderer.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/CanvasRenderer.js), [`src/components/tools/ArrowTool.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/tools/ArrowTool.js).
- **Verification Status:** Verified in automated vector rendering tests.

#### Issue 7: Selection Resizing Anchor Clamping
- **Problem:** Dragging the West or North handles past the opposite edge flipped the coordinate system into negative dimensions, breaking bounding calculations.
- **Root Cause:** Coordinates were updated directly from raw mouse position without bounding box normalization.
- **Solution:** Added normalization and opposite handle anchoring in [`SelectionManager.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/SelectionManager.js).
- **Files Modified:** [`src/components/canvas/SelectionManager.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/SelectionManager.js).
- **Verification Status:** Verified. Handles clamp properly without inverting shapes.

---

### 4.2 Text Tool Fixes

#### Issue 8: Pointer Capture Interfering with Textarea Focus
- **Problem:** Clicking canvas with Text Tool selected failed to display a functioning text input.
- **Root Cause:** Canvas called `setPointerCapture` on `pointerdown`. When `<textarea>` mounted, the subsequent `pointerup` redirected focus to `<canvas>`, immediately triggering `onBlur` on `<textarea>`.
- **Solution:** Excluded the Text Tool from canvas `setPointerCapture`. Clicks are tracked via `textClickDownRef` on mouse up.
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified. Textarea mounts and retains active input focus.

#### Issue 9: Premature `onBlur` Execution
- **Problem:** Textarea unmounted within 50ms of appearing before user could type a character.
- **Root Cause:** The premature `onBlur` executed `commitTextEditor()`, which saw an empty string (`""`) and immediately deleted the editor.
- **Solution:** Added a 20ms auto-focus delay (`textareaRef.current.focus()`) and protected against canvas event steal.
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified. Input remains open and ready for keyboard input.

#### Issue 10: Stale Closure and Commit/Cancel Race Conditions
- **Problem:** Clicking outside or pressing Escape occasionally created duplicate elements or committed canceled text.
- **Root Cause:** Canvas `onPointerDown` and textarea `onBlur` fired in the same event tick, invoking `commitTextEditor` twice with outdated closures.
- **Solution:** Introduced `isCancelingRef` and `isCommittingRef` synchronizers that guard against duplicate executions during state transitions.
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified in `textToolWorkflowAudit.mjs`.

#### Issue 11: Double-Click Interception by Selection Tool
- **Problem:** Double-clicking text dragged the text slightly instead of opening the editor.
- **Root Cause:** The first click of the double-click put `SelectionTool` into `mode = 'dragging'`.
- **Solution:** `handleDoubleClick` resets `SelectionTool.mode = 'idle'` and immediately calls `openTextEditor(canvasPoint, el)`.
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified. Double-clicking text reliably enters in-place editing.

#### Issue 12: Text Positioning at Different Zoom Levels
- **Problem:** Text editor shifted away from the cursor when zoom was not 100%.
- **Root Cause:** Textarea CSS coordinates were mixed between screen pixels and world coordinates.
- **Solution:** Used `canvasToScreen(editingText.x, editingText.y, panOffset, zoom)` for container positioning and multiplied font size/dimensions by `zoom`.
- **Files Modified:** [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified at 50%, 75%, 100%, 150%, and 200% zoom levels.

---

### 4.3 Image Upload and Manipulation Fixes

#### Issue 13: LocalStorage Quota Exceeded on High-Resolution Image Insertion
- **Problem:** Storing Base64-encoded image data directly in LocalStorage crashed after inserting 1–2 large photos with `DOMException: QuotaExceededError`, breaking canvas persistence and board loading.
- **Root Cause:** LocalStorage has a strict 5MB quota limit per origin and serializes data synchronously as UTF-16 strings.
- **Solution:** Designed a client-side storage segregation architecture: image binary Blobs are stored in IndexedDB (`sketchflow_db`, object store `image_assets`) managed by `src/utils/imageStorage.js`. Canvas elements in the Zustand store and LocalStorage store only a lightweight reference (`fileId`).
- **Files Created/Modified:** [`src/utils/imageStorage.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/imageStorage.js), [`src/utils/imageUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/imageUtils.js), [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified in `tests/imageToolAudit.mjs`. Large images load and persist cleanly without triggering quota errors.

#### Issue 14: Rotated Image Hit-Testing and Bounding Box Mismatch
- **Problem:** When an image was rotated (e.g. 45°), clicks on visible rotated corners failed to select the element, while clicking empty space previously occupied by the unrotated element selected it.
- **Root Cause:** `hitTestUtils.js` evaluated axis-aligned coordinates `(x, y, w, h)`, ignoring rotation angle $\theta$. Similarly, `geometryUtils.js` returned an axis-aligned box that clipped rotated corners.
- **Solution:** Enhanced `geometryUtils.getElementBounds` to calculate 4-corner rotated bounding boxes via trigonometric projection. Updated `hitTestUtils.hitTestElement` for image elements to apply an inverse coordinate transformation (translating to origin, rotating by $-\theta$, translating back) before evaluating local bounds.
- **Files Modified:** [`src/utils/geometryUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/geometryUtils.js), [`src/utils/hitTestUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/hitTestUtils.js).
- **Verification Status:** Verified across full 0° to 360° rotation ranges.

#### Issue 15: Cross-Device JSON Portability without Broken Image Links
- **Problem:** Storing only local IndexedDB `fileId` keys meant exported `.sketchflow` JSON files opened on another computer or browser would have broken images.
- **Root Cause:** IndexedDB is sandboxed strictly to the origin of the originating browser on that single machine.
- **Solution:** Updated `exportToJSON` in `exportUtils.js` to bundle an `assets` dictionary (`{ [fileId]: { mimeType, base64 } }`) with the exported file. Updated `importFromJSON` to extract bundled assets and restore binary blobs to IndexedDB automatically.
- **Files Modified:** [`src/utils/exportUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/exportUtils.js).
- **Verification Status:** Verified in `tests/imageToolAudit.mjs` test 9.

#### Issue 16: SVG Script Injection Security Vulnerability
- **Problem:** Untrusted uploaded SVG images could contain malicious `<script>` tags, inline event handlers (`onload`, `onerror`), or `javascript:` links.
- **Root Cause:** SVG is an XML-based vector format supporting embedded JavaScript execution.
- **Solution:** Implemented `sanitizeSvgText` in `imageUtils.js` using browser `DOMParser`. The sanitizer systematically strips all `<script>` and `<foreignObject>` tags, removes all attributes starting with `on*`, and removes `href`/`xlink:href` attributes beginning with `javascript:`.
- **Files Created:** [`src/utils/imageUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/imageUtils.js).
- **Verification Status:** Verified in automated security audit tests.

---

### 4.4 Theme Integration & Invariance Fixes

#### Issue 17: White Flash on Initial Page Load in Dark Mode
- **Problem:** When Dark Mode was selected, reloading the browser rendered a blinding white canvas for ~100–300ms before React hydrated and applied the theme.
- **Root Cause:** Theme classes were applied inside a React `useEffect` hook, which runs asynchronously after initial DOM paint.
- **Solution:** Injected an immediate, synchronous `<script>` tag inside `<head>` of `index.html`. It reads `localStorage.getItem('sketchflow_theme_preference')` and immediately applies `class="dark"` to `document.documentElement` before the browser paints the first frame.
- **Files Modified:** [`index.html`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/index.html).
- **Verification Status:** Verified. Zero-flash paint confirmed across hard reloads.

#### Issue 18: Canvas Grid and Background Contrast Inversion
- **Problem:** When switching to Dark Mode, the canvas grid dots (`#d4d4d8`) and lines (`#e4e4e7`) disappeared or washed out against the dark canvas background (`#121212`).
- **Root Cause:** Hardcoded light color hexes in `drawGrid` inside `canvasUtils.js`.
- **Solution:** Added `isDark` theme awareness to `drawGrid`: in dark mode, dots use `#3f3f46` (zinc-700) and lines use `#27272a` (zinc-800); in light mode, dots use `#d4d4d8` and lines use `#e4e4e7`.
- **Files Modified:** [`src/utils/canvasUtils.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/utils/canvasUtils.js), [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified in `tests/themeAudit.mjs`.

#### Issue 19: Drawing Element Color Mutation Prevention
- **Problem:** In typical dark mode implementations, global CSS invert filters or CSS variable inheritance accidentally invert the user's artwork (e.g., turning a black line white or altering hex values).
- **Root Cause:** Unscoped CSS rules or canvas filter mutations altering canvas 2D context colors.
- **Solution:** Enforced strict separation between UI shell styling and canvas 2D rendering. Canvas elements retain their exact user-selected hex colors (`strokeColor`, `backgroundColor`, text `color`, image pixels). Only UI controls and canvas viewport background adapt.
- **Files Created/Modified:** [`src/store/themeStore.js`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/store/themeStore.js), [`src/components/canvas/Whiteboard.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/canvas/Whiteboard.jsx).
- **Verification Status:** Verified in `tests/themeAudit.mjs` Section 5.

### 4.5 Multiple Boards Interface Fixes

#### Issue 20: Three-Dot Actions Dropdown Clipping in Card Container
- **Problem:** Clicking the three-dot menu trigger on a board card displayed only the "Open" action. The "Rename", "Duplicate", and "Delete" actions were completely missing or clipped.
- **Root Cause:** The parent board card element had CSS `overflow: hidden` to maintain rounded thumbnail corners, causing the dropdown menu rendered inside the card content to be clipped beyond the card's boundary. Additionally, the scrollable grid container's `overflow-y-auto` clipped bottom-row menus.
- **Solution:** Re-architected the three-dot action dropdown using a React Portal (`createPortal`) targeting `document.body`. Dynamically computes trigger geometry via `getBoundingClientRect()`, flips upwards when near the bottom viewport boundary, renders a transparent full-screen backdrop for click-outside dismissal with `stopPropagation()`, binds the global `Escape` key listener, and guarantees that all four options (*Open*, *Rename*, *Duplicate*, *Delete*) are 100% visible across Light and Dark themes without triggering accidental board selection.
- **Files Modified:** [`src/components/boards/BoardManagerModal.jsx`](file:///c:/Users/ASUS/OneDrive/Desktop/SketchFlow/src/components/boards/BoardManagerModal.jsx).
- **Verification Status:** Verified in `tests/multipleBoardsAudit.mjs` and Vite production build.

---

## 5. File Structure Documentation

The codebase follows a modular structure decoupling state management, tool logic, canvas rendering, and React UI:

```
SketchFlow/
├── index.html                      # HTML5 entry point, fonts & anti-flash theme script
├── package.json                    # Project configuration, scripts, and dependencies
├── vite.config.js                  # Vite build configuration with React plugin
├── tailwind.config.js              # Tailwind theme (darkMode: 'class'), typography & colors
├── postcss.config.js               # PostCSS Autoprefixer pipeline
├── README.md                       # High-level project summary and shortcut table
├── PROJECT_PROGRESS.md             # Comprehensive architecture and progress documentation
│
├── tests/                          # Automated Node.js QA test suites
│   ├── qaAudit.mjs                 # 39 tests: Geometry, hit-testing, zoom, marquee, persistence
│   ├── storeAndActionsAudit.mjs    # 26 tests: Tool lifecycles, undo/redo, layers, alignment
│   ├── regressionFlowAudit.mjs     # 30 tests: Combinations, multi-zoom math, stress tests
│   ├── textToolWorkflowAudit.mjs   # 50 tests: Text creation, multiline, persistence, regressions
│   ├── imageToolAudit.mjs          # 59 tests: Formats, sanitization, IndexedDB, transforms, export
│   ├── themeAudit.mjs              # 32 tests: Light/Dark/System, persistence, listeners, canvas protection
│   ├── multipleBoardsAudit.mjs     # 94 tests: Creation, isolation, switching, duplicate, delete flow, cancellation, image safety, migration, project I/O
│   ├── mobileResponsiveAudit.mjs   # 19 tests: Touch targets, pinch-to-zoom math, handle hit tolerance, responsive layout, 320px safety
│   └── doubleClickTextAudit.mjs    # 18 tests: Desktop double-click, mobile DoubleTapDetector, coordinate accuracy, conflict & regression guards
│
└── src/
    ├── main.jsx                    # React DOM root initialization
    ├── App.jsx                     # Top-level application layout with dark mode background & board init
    ├── index.css                   # Global Tailwind utilities, CSS variables, safe-area insets & themed scrollbars
    │
    ├── components/
    │   ├── canvas/
    │   │   ├── Whiteboard.jsx          # Primary canvas, touch/pointer event handling, pinch-to-zoom, double-click/tap text editor
    │   │   ├── CanvasRenderer.js       # Pure 2D canvas drawing routines (roughness, shapes, images)
    │   │   ├── DrawingEngine.js        # Dispatches canvas events to active tool classes
    │   │   └── SelectionManager.js     # Touch-aware 8-point handle hit-testing (16px touch / 8px mouse), resizing math
    │   │
    │   ├── boards/
    │   │   └── BoardManagerModal.jsx   # Dedicated Whiteboards modal: responsive card grid, search, sort, rename, delete
    │   │
    │   ├── layout/
    │   │   ├── Navbar.jsx              # Responsive header bar: Logo, Board Switcher, slide-out mobile drawer, Export, Import, Clear, Theme
    │   │   ├── ThemeToggle.jsx         # 3-state Theme switcher: Light (Sun), Dark (Moon), System (Monitor)
    │   │   ├── Toolbar.jsx             # Responsive toolbar: floating top on desktop, horizontally scrollable bottom-bar on mobile (44px touch targets)
    │   │   ├── PropertiesPanel.jsx     # Responsive properties: floating left panel on desktop, floating Style Pill & slide-up drawer on mobile
    │   │   ├── BottomBar.jsx           # Responsive viewport controls: 3 islands on desktop, floating bottom-left Undo/Redo & Zoom on mobile
    │   │   ├── ShortcutsModal.jsx      # Modal dialog listing complete keyboard shortcut reference (responsive 320px+)
    │   │   └── ConfirmModal.jsx        # Confirmation dialog before canvas clear (responsive 320px+)
    │   │
    │   ├── common/
    │   │   ├── ColorPicker.jsx         # Custom color swatch grid with enlarged mobile touch targets
    │   │   ├── IconButton.jsx          # Themed accessible button with min 44x44px touch preset
    │   │   └── Tooltip.jsx             # Themed hover tooltip suppressed on touch screens
    │   │
    │   └── tools/
    │       ├── SelectionTool.js        # Single selection, marquee drag, translation, touch jitter guard, touch-aware resize dispatch
    │       ├── RectangleTool.js        # Drag-to-draw rectangle with corner rounding support
    │       ├── CircleTool.js           # Drag-to-draw ellipse and circle geometry
    │       ├── DiamondTool.js          # Decision diamond geometry with 4 vertices
    │       ├── ArrowTool.js            # Directed arrow with trigonometric arrowhead
    │       ├── LineTool.js             # Two-point straight segment tool
    │       ├── PencilTool.js           # Smooth freehand curve tracking with dot support
    │       ├── TextTool.js             # Factory class creating template text elements
    │       └── EraserTool.js           # Element hit-test eraser with batch undo support
    │
    ├── store/
    │   ├── canvasStore.js              # Zustand store: boards, elements, selectedIds, toolProperties, history, saveStatus
    │   └── themeStore.js               # Centralized Zustand store: Light, Dark, System preference & listener
    │
    ├── hooks/
    │   ├── useKeyboardShortcuts.js     # Global keyboard event listener (V, H, R, O, D, A, L, P, T, 9, E, etc.)
    │   └── useMediaQuery.js            # Responsive media query hooks (useIsMobile, useIsTablet) with SSR fallbacks
    │
    └── utils/
        ├── canvasUtils.js              # Transforms (screenToCanvas, canvasToScreen), themed grid, measureText
        ├── canvasInteractionUtils.js   # DoubleTapDetector, double-click/tap text resolution, container client coordinate conversion
        ├── geometryUtils.js            # Bounding box calculations, distance formulas, resize handle positions
        ├── hitTestUtils.js             # Exact geometric hit-testing for rectangles, diamonds, circles, lines, images
        ├── exportUtils.js              # High-DPI PNG, SVG XML, single-board JSON, and .sketchflow-project export/import
        ├── storageUtils.js             # LocalStorage persistence wrapper with error handling
        ├── boardStorage.js             # IndexedDB boards database (sketchflow_db v2), migration, and safe orphan cleanup
        ├── imageStorage.js             # IndexedDB asset database (sketchflow_db) with in-memory caching & cleanup
        └── imageUtils.js               # Image validation, safe SVG sanitization, aspect ratio scaling, element creation
```

---

## 6. QA and Testing History

### 6.1 Automated Test Suites Summary

The project includes nine automated test suites run directly via `npm test`:

| Test Suite | File | Tests Run | Result | Scope & Focus |
| :--- | :--- | :---: | :---: | :--- |
| **QA Audit** | `tests/qaAudit.mjs` | 39 | 39 Passed | Geometry formulas, bounds calculation, 8 resize handles, hit-testing, zoom math, LocalStorage, SVG/JSON export, 2000-element stress test. |
| **Store & Tools Audit** | `tests/storeAndActionsAudit.mjs` | 26 | 26 Passed | Tool pointer lifecycles, store mutation, undo/redo multi-step chain, duplicate, copy/paste, layer ordering, alignment, batch eraser undo. |
| **Regression Flow Audit** | `tests/regressionFlowAudit.mjs` | 30 | 30 Passed | Multi-step user workflows (draw -> move -> resize -> color -> undo), coordinate precision at 50%–200% zoom, 1000-shape performance benchmarks. |
| **Text Tool Workflow Audit**| `tests/textToolWorkflowAudit.mjs`| 50 | 50 Passed | Complete 10-step text creation workflow, multiline editing, Escape cancel, double-click in-place editing, persistence, and regression on all drawing tools. |
| **Image Tool Audit** | `tests/imageToolAudit.mjs` | 59 | 59 Passed | Format validation (PNG, JPG, WebP, SVG), SVG security sanitization (stripping scripts & handlers), 25MB limit, IndexedDB storage, 8-handle resizing with aspect ratio lock, rotation, opacity, multi-selection, undo/redo, 50%–200% zoom, and portable export/import. |
| **Theme System Audit** | `tests/themeAudit.mjs` | 32 | 32 Passed | Light/Dark/System theme resolution, LocalStorage persistence, DOM attribute synchronization, dynamic OS preference change listener, zero element color mutation, undo/redo history isolation, export invariance, and theme-adaptive grid rendering. |
| **Multiple Boards Audit** | `tests/multipleBoardsAudit.mjs` | 94 | 94 Passed | Creation, unique IDs, data independence, switching lifecycle, refresh persistence, rename validation, duplicate deep-clone, delete inactive/active/last, cancellation handling, deletion error handling, image asset safety, orphan cleanup, legacy migration, migration idempotency, undo/redo isolation, viewport isolation, rapid switching race conditions, project export/import, single-board compatibility, Light & Dark modes, search & sorting. |
| **Mobile Responsive Audit** | `tests/mobileResponsiveAudit.mjs` | 19 | 19 Passed | Touch target sizing (min 44x44px), all 11 drawing tools on mobile toolbar, color swatch sizing, tooltip hover suppression, touch-aware resize handles (16px touch vs 8px mouse tolerance), pinch-to-zoom distance & midpoint math, 2-finger stroke cancellation, mobile layout transformations (Navbar drawer, bottom sheet properties, bottom-bar floating controls), and 320px viewport safety. |
| **Double-Click Text Audit** | `tests/doubleClickTextAudit.mjs` | 18 | 18 Passed | Desktop double-click on empty canvas vs existing text vs shapes/images, mobile `DoubleTapDetector` (delay/hold/jitter/triple-tap/drag/pinch/cancel), zoom/pan/rect coordinate precision, undo/redo, Light/Dark themes, touch jitter guard, existing tools regression, and Whiteboard integration guards. |
| **Total** | | **367** | **367 Passed (0 Failed)** | **100% Automated Test Pass Rate** |

### 6.2 Board Deletion Flow & IndexedDB Persistence Fix (v1.3.1 Audit)

#### Root Causes Identified
1. **Active Board Resave via `switchBoard()` Flush:** When an active board was deleted, `deleteBoard(boardId)` in `canvasStore.js` called `switchBoard(targetId)`. Step 1 of `switchBoard` invoked `flushSaveCurrentBoard()`. At that moment `get().activeBoardId` was still set to the deleted board ID, causing `saveBoard(boardRecord)` to immediately recreate and re-save the deleted board back into IndexedDB (`sketchflow_db`) and memory cache. Subsequent `refreshBoardsList()` re-queried IndexedDB and restored the deleted board to state.
2. **Pending Save Debounce Race Condition:** Any drawing or interaction prior to deletion queued a 400ms debounce timer (`saveDebounceTimer`). If deletion occurred before the timer fired, `debouncedSave` executed `saveBoard()` using `activeBoardId`, resurrecting the board.
3. **In-Memory Cache Desynchronization:** `boardsMemoryStorage` in `boardStorage.js` retained deleted keys if transactions erred or `getAllBoards()` executed without clearing the in-memory map.
4. **UI Event Handling & Modal State:** In `BoardManagerModal.jsx`, `setActiveMenuId` triggered a runtime `ReferenceError` on backdrop click; the confirmation modal lacked proper z-index isolation, toast notification feedback, and exact button text matching.

#### Deletion Implementation & Fixes
- **`src/utils/boardStorage.js`:**
  - Implemented transactional error handling for IndexedDB deletion requests and transactions.
  - Cleared and re-synced `boardsMemoryStorage` during `getAllBoards()` to guarantee 1:1 synchronization with IndexedDB.
  - Transaction failures return `false` preventing optimistic state removal on storage errors.
- **`src/store/canvasStore.js`:**
  - Introduced `skipFlush: true` option in `switchBoard()` to skip flushing the current board during active board deletion.
  - Cleared `saveDebounceTimer` immediately at the start of `deleteBoard()`.
  - Added safety guards in `debouncedSave` and `flushSaveCurrentBoard` verifying that `activeBoardId` exists in `boardsList` before persisting.
  - Updated active board deletion to load the replacement board's state, viewport, grid, and cached history cleanly.
  - Handled last board deletion by generating a fresh default board with clean undo/redo history and synchronized LocalStorage.
- **`src/components/boards/BoardManagerModal.jsx`:**
  - Fixed runtime ReferenceError (`setActiveMenuId` -> `setMenuState`).
  - Implemented Delete Confirmation modal displaying exact board name with "Cancel" and "Delete Board" buttons.
  - Added interactive feedback toast notification with auto-dismiss (3500ms) for deletion success and error feedback.
  - Stopped event propagation and prevented backdrop dismiss conflicts.
- **`tests/multipleBoardsAudit.mjs`:**
  - Added test cases verifying inactive board deletion, active board deletion without resurrection, last board fallback creation, deletion cancellation, persistence verification after simulated refresh, and storage error handling.

### 6.3 Test Coverage Highlights
- **Geometry & Math:** Verified Pythagorean distance, rectangle normalization with negative dimensions, group bounding box generation, 4-corner rotated bounds, and segment distance.
- **Resize Handles & Aspect Ratio:** Verified handle detection on all 8 corners and borders with visual padding compensation; verified aspect ratio preservation during corner drags for images and freeform scaling when unlocked.
- **Coordinate Inversion & Rotations:** Roundtrip mathematical accuracy verified between `screenToCanvas` and `canvasToScreen` at 50%, 75%, 100%, 150%, and 200% zoom with zero floating-point drift (`delta < 1e-9`); inverse matrix rotation transforms validated for rotated image hit-testing.
- **Image Security & Storage:** Client-side SVG DOM sanitization validated against malicious tags (`<script>`, `<foreignObject>`) and inline JavaScript handlers; IndexedDB transactional blob read/write validated.
- **Theme Invariance & Protection:**
  - 100% color invariance confirmed for all drawing elements (rectangles, circles, diamonds, arrows, lines, pencil paths, text elements, and images) when toggling between Light Mode, Dark Mode, and System Default.
  - Undo and redo history stacks remain completely unpolluted by theme switching.
  - Zero-flash startup verified using immediate `<script>` execution in `index.html`.
  - SVG and JSON exports verified to preserve original user artwork colors and attributes across all themes.
- **Performance Benchmarks:**
  - Bounding box calculation for 1,000 elements executed in **1.05 ms** (well under 20 ms budget).
  - Bounding box for 2,000 elements executed in **0.91 ms** (under 50 ms budget).
  - 500 consecutive hit-test iterations executed in **0.34 ms**.
- **Undo / Redo Multi-Operation Integrity:** Verified state restoration across sequential shape additions, image insertion, property edits, multi-deletions, batch eraser strokes, and text edits.

> [!IMPORTANT]
> **Automated vs. Manual Browser Verification Notice:**  
> The 367 automated tests execute in a Node.js simulation environment utilizing headless DOM, Canvas 2D context, IndexedDB, and LocalStorage mocks. While these tests verify mathematical logic, state transitions, event lifecycles, and serialization integrity, they are **automated programmatic tests** and do not replace physical hardware QA on actual touch devices or long-term browser memory leak profiling.

---

## 7. Production Build

The production build is executed using Vite and compiles the application into optimized static assets ready for deployment:

- **Build Command:** `npm run build`
- **Bundler Version:** Vite v5.4.21
- **Target:** ECMAScript Modern Browsers (`esbuild`)
- **Compilation Time:** ~13.6 seconds
- **Exit Code:** 0 (Clean build, zero warnings or errors)

### Build Output & Asset Sizes
```
dist/index.html                   2.19 kB │ gzip:  1.04 kB
dist/assets/index-t9kr13kb.css   38.29 kB │ gzip:  7.00 kB
dist/assets/index-DeN5yhZs.js   336.52 kB │ gzip: 91.87 kB
```
- **Total Compressed Size:** ~99.91 kB (gzipped)

---

## 8. Current Project Status

| Module | Status | Verification Method |
| :--- | :---: | :--- |
| **Double-Click / Double-Tap Text** | **Implemented** | 18-test suite: empty canvas create, existing text edit, `DoubleTapDetector`, pinch/drag/cancel guards, zoom/pan math, undo/redo, themes |
| **100% Mobile Responsive Whiteboard** | **Implemented** | 19-test dedicated suite: touch targets >=44px, bottom toolbar, drawer, 16px touch handle hits, pinch-to-zoom math, 320px safety |
| **Multiple Boards Management** | **Implemented** | 94-test suite: creation, isolation, switching, duplicate, delete flow, cancellation, image safety, migration, project I/O |
| **Drawing Tools (11 Tools)** | **Implemented** | Automated tool lifecycle & regression tests (236 tests) |
| **Light & Dark Theme System** | **Implemented** | 32-test suite: Light/Dark/System, persistence, listeners, canvas protection |
| **Image Upload & Manipulation** | **Implemented** | 59-test suite: formats, sanitization, IndexedDB, transforms, export |
| **Selection & 8-Point Resizing**| **Implemented** | Automated geometry & handle hit-testing suites |
| **Canvas Viewport (Pan/Zoom)** | **Implemented** | Sub-pixel coordinate transformation math tests |
| **Text Tool & Inline Editing** | **Implemented** | 50-step dedicated text workflow test suite |
| **Properties & Styling Panel** | **Implemented** | Automated store property mutation & styling tests |
| **Undo / Redo History Stack** | **Implemented** | Multi-operation history chain & per-board isolation tests |
| **PNG, SVG & JSON Export** | **Implemented** | Validated SVG vector XML, 2x canvas & asset bundling |
| **.sketchflow-project Export/Import** | **Implemented** | Multi-board project packaging, ID collision handling & asset restore |
| **JSON File Import** | **Implemented** | Schema validation, asset unpacking & sanitization tests |
| **LocalStorage & IndexedDB Sync** | **Implemented** | Segregated storage: lightweight metadata + binary blobs + boards store |
| **Keyboard Shortcuts (`?` modal)**| **Implemented** | Global key listener implementation (shortcuts 1-9, V, H, R, etc.) |
| **Real Browser Hardware Testing**| **Pending QA** | Requires manual verification across browsers |
| **Physical Touch Device QA** | **Pending QA** | Requires testing on iOS Safari & Android Chrome |
| **Memory Leak Profiling** | **Pending QA** | Requires Chrome DevTools memory allocation timeline |

---

## 9. Remaining Work and Future Roadmap

### 9.1 Pending Quality Assurance (Next Steps)
1. **Physical Browser Interaction Testing:** Verify smooth drawing and selection responsiveness on Google Chrome, Mozilla Firefox, Microsoft Edge, and Apple Safari.
2. **Touch Device Verification:** Test multi-touch pinch-to-zoom and one-finger drawing on iOS (iPad/iPhone) and Android touch tablets.
3. **Browser Console Monitoring:** Monitor browser DevTools console during 30+ minute active drawing sessions to ensure zero uncaught warnings or errors.
4. **Memory Profiling:** Perform Chrome Heap Snapshots before and after creating 2,000+ shapes and clearing the canvas to confirm full garbage collection of discarded element references.
5. **Continuous Canvas Benchmark:** Measure frametimes via `requestAnimationFrame` during high-frequency panning on 4K monitors.

### 9.2 Proposed Future Roadmap (Not Implemented)
The following capabilities are conceptual proposals for future versions and are **not** present in the current codebase:
- **Hierarchical Grouping (`Ctrl + G`):** Grouping multiple shapes into a single compound element with ungrouping support.
- **Advanced Layers Panel:** Dedicated floating panel showing tree view of elements with visibility and lock toggles.
- **Collaborative Whiteboard:** Multi-user real-time collaboration powered by WebSockets / WebRTC.
- **Cloud Persistence:** Optional cloud storage synchronization (Google Drive, Dropbox, or custom backend).
- **User Authentication:** Accounts, private boards, and sharing permissions.
- **AI Diagram Generation:** Natural language to architecture diagram generation.
- **Specialized Diagramming:** Native flowchart connectors with automatic routing, UML class shapes, and mind-mapping nodes.
- **Template Library:** Pre-designed templates for system architecture, agile retrospectives, and wireframes.
- **Canvas Version History:** Named snapshots and visual revision rollback.

---

## 10. Installation and Running Instructions

### 10.1 Prerequisites
- **Node.js:** v18.0.0 or higher (v24.x tested and supported)
- **npm:** v9.0.0 or higher

### 10.2 Installation
Clone or navigate to the project repository and install required packages:
```bash
npm install
```

### 10.3 Development Server
Start the local Vite development server:
```bash
npm run dev
```
- **Default Local URL:** `http://localhost:5173`
- Supports instant Hot Module Replacement (HMR).

### 10.4 Running Tests
Run the comprehensive 367-test automated verification suite:
```bash
npm test
```

### 10.5 Production Build
Compile optimized production assets:
```bash
npm run build
```
To preview the production build locally:
```bash
npm run preview
```
Default preview URL: `http://localhost:4173`.

