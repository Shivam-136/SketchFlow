/**
 * SketchFlow Double-Click & Double-Tap Text Creation Audit
 *
 * Tests desktop double-click, mobile double-tap detection, coordinate accuracy across
 * zoom/pan/container offsets, conflict prevention (pinch/drag/cancel/dedup), existing
 * text editing, non-text element protection, Light/Dark theme invariance, undo/redo,
 * and regressions across existing drawing tools.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

// Mock DOM & Storage before importing stores/utils
const mockStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => mockStorage.get(k) || null,
  setItem: (k, v) => mockStorage.set(k, String(v)),
  removeItem: (k) => mockStorage.delete(k),
  clear: () => mockStorage.clear()
};

let systemDark = false;
globalThis.window = {
  innerWidth: 360,
  innerHeight: 800,
  devicePixelRatio: 3,
  matchMedia: (query) => ({
    matches: query.includes('prefers-color-scheme: dark') ? systemDark : false,
    addEventListener: () => {},
    removeEventListener: () => {}
  })
};

globalThis.document = {
  documentElement: {
    classList: { toggle: () => {}, add: () => {}, remove: () => {} },
    setAttribute: () => {},
    style: {}
  },
  createElement: () => ({
    getContext: () => ({
      measureText: (txt) => ({ width: (txt || '').length * 11 })
    })
  })
};

const { useCanvasStore } = await import('../src/store/canvasStore.js');
const { useThemeStore } = await import('../src/store/themeStore.js');
const { screenToCanvas, canvasToScreen, measureText, generateId } = await import('../src/utils/canvasUtils.js');
const {
  DoubleTapDetector,
  resolveCanvasDoubleInteractAction,
  getClientPointToCanvas,
  canCreateTextOnDoubleInteract,
  canEditExistingTextOnDoubleInteract
} = await import('../src/utils/canvasInteractionUtils.js');
const { SelectionTool } = await import('../src/components/tools/SelectionTool.js');
const { RectangleTool } = await import('../src/components/tools/RectangleTool.js');
const { PencilTool } = await import('../src/components/tools/PencilTool.js');
const { EraserTool } = await import('../src/components/tools/EraserTool.js');
const { TextTool } = await import('../src/components/tools/TextTool.js');

let passedCount = 0;
let totalCount = 0;

function test(description, fn) {
  totalCount++;
  try {
    fn();
    console.log(`  [PASS] ${description}`);
    passedCount++;
  } catch (err) {
    console.error(`  [FAIL] ${description}`);
    console.error(`         ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('\n--- STARTING DOUBLE-CLICK / DOUBLE-TAP TEXT AUDIT ---\n');

// ============================================================================
// 1. Desktop Double-Click Target Resolution & Empty Canvas Detection
// ============================================================================
console.log('[1] Testing Double-Click Target Resolution (Empty Canvas vs Elements)...');

test('Empty canvas with selection tool resolves to create_text at exact point', () => {
  const res = resolveCanvasDoubleInteractAction({
    canvasPoint: { x: 245, y: 180 },
    elements: [],
    zoom: 1,
    activeTool: 'selection'
  });
  assert.strictEqual(res.action, 'create_text');
  assert.deepStrictEqual(res.point, { x: 245, y: 180 });
});

test('Double-clicking existing text resolves to edit_text with exact element', () => {
  const textEl = { id: 'txt_1', type: 'text', x: 100, y: 100, width: 120, height: 32, text: 'Hello' };
  const res = resolveCanvasDoubleInteractAction({
    canvasPoint: { x: 140, y: 115 },
    elements: [textEl],
    zoom: 1,
    activeTool: 'selection'
  });
  assert.strictEqual(res.action, 'edit_text');
  assert.strictEqual(res.element.id, 'txt_1');
});

test('Existing text inside wireframe rectangle prioritizes edit_text', () => {
  const textEl = { id: 'txt_inner', type: 'text', x: 120, y: 120, width: 80, height: 28, text: 'Label' };
  const rectEl = { id: 'rect_wrap', type: 'rectangle', x: 100, y: 100, width: 200, height: 150, strokeWidth: 2 };
  const res = resolveCanvasDoubleInteractAction({
    canvasPoint: { x: 145, y: 130 },
    elements: [textEl, rectEl],
    zoom: 1,
    activeTool: 'selection'
  });
  assert.strictEqual(res.action, 'edit_text');
  assert.strictEqual(res.element.id, 'txt_inner');
});

test('Double-clicking non-text shape or image resolves to none (respects existing element)', () => {
  const rectEl = { id: 'rect_1', type: 'rectangle', x: 100, y: 100, width: 120, height: 80, strokeWidth: 2 };
  const imgEl = { id: 'img_1', type: 'image', x: 300, y: 100, width: 150, height: 150, angle: 0 };

  const resRect = resolveCanvasDoubleInteractAction({
    canvasPoint: { x: 150, y: 140 },
    elements: [rectEl, imgEl],
    zoom: 1,
    activeTool: 'selection'
  });
  assert.strictEqual(resRect.action, 'none');

  const resImg = resolveCanvasDoubleInteractAction({
    canvasPoint: { x: 350, y: 170 },
    elements: [rectEl, imgEl],
    zoom: 1,
    activeTool: 'selection'
  });
  assert.strictEqual(resImg.action, 'none');

  // Outside shapes is empty canvas -> create_text
  const resEmpty = resolveCanvasDoubleInteractAction({
    canvasPoint: { x: 600, y: 400 },
    elements: [rectEl, imgEl],
    zoom: 1,
    activeTool: 'selection'
  });
  assert.strictEqual(resEmpty.action, 'create_text');
});

test('Shape tools allow double-click text creation on empty canvas; Pencil, Eraser, Hand, Text are protected', () => {
  for (const allowed of ['selection', 'rectangle', 'circle', 'diamond', 'arrow', 'line']) {
    assert.strictEqual(canCreateTextOnDoubleInteract(allowed), true, `${allowed} should allow double-interact text creation`);
  }
  for (const protectedTool of ['pencil', 'eraser', 'hand', 'text']) {
    assert.strictEqual(canCreateTextOnDoubleInteract(protectedTool), false, `${protectedTool} must not hijack double-interact`);
  }
  assert.strictEqual(canEditExistingTextOnDoubleInteract('selection'), true);
  assert.strictEqual(canEditExistingTextOnDoubleInteract('pencil'), false);
  assert.strictEqual(canEditExistingTextOnDoubleInteract('eraser'), false);
  assert.strictEqual(canEditExistingTextOnDoubleInteract('text'), false);
});

// ============================================================================
// 2. Mobile Double-Tap Recognition & Gesture Conflict Prevention
// ============================================================================
console.log('\n[2] Testing Mobile Double-Tap Detector...');

test('Two quick touch taps within 350ms and 28px detect double-tap', () => {
  const detector = new DoubleTapDetector();

  // Tap 1
  detector.onPointerDown({ pointerId: 1, clientX: 180, clientY: 320, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  const r1 = detector.onPointerUp({ pointerId: 1, clientX: 182, clientY: 321, pointerType: 'touch', activePointerCountAfter: 0, now: 1060 });
  assert.strictEqual(r1.isDoubleTap, false);

  // Tap 2 (190ms later, 6px offset for human finger jitter)
  detector.onPointerDown({ pointerId: 2, clientX: 186, clientY: 325, pointerType: 'touch', activePointerCount: 1, now: 1200 });
  const r2 = detector.onPointerUp({ pointerId: 2, clientX: 186, clientY: 326, pointerType: 'touch', activePointerCountAfter: 0, now: 1250 });
  assert.strictEqual(r2.isDoubleTap, true);
  assert.strictEqual(r2.clientX, 186);
  assert.strictEqual(r2.clientY, 326);
});

test('Triple tap does not double-fire on 3rd tap', () => {
  const detector = new DoubleTapDetector();

  detector.onPointerDown({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  detector.onPointerUp({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCountAfter: 0, now: 1040 });

  detector.onPointerDown({ pointerId: 2, clientX: 102, clientY: 101, pointerType: 'touch', activePointerCount: 1, now: 1150 });
  const r2 = detector.onPointerUp({ pointerId: 2, clientX: 102, clientY: 101, pointerType: 'touch', activePointerCountAfter: 0, now: 1180 });
  assert.strictEqual(r2.isDoubleTap, true);

  detector.onPointerDown({ pointerId: 3, clientX: 102, clientY: 101, pointerType: 'touch', activePointerCount: 1, now: 1250 });
  const r3 = detector.onPointerUp({ pointerId: 3, clientX: 102, clientY: 101, pointerType: 'touch', activePointerCountAfter: 0, now: 1280 });
  assert.strictEqual(r3.isDoubleTap, false);
});

test('Slow consecutive taps (>350ms) remain separate single taps', () => {
  const detector = new DoubleTapDetector();

  detector.onPointerDown({ pointerId: 1, clientX: 150, clientY: 200, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  detector.onPointerUp({ pointerId: 1, clientX: 150, clientY: 200, pointerType: 'touch', activePointerCountAfter: 0, now: 1050 });

  detector.onPointerDown({ pointerId: 2, clientX: 150, clientY: 200, pointerType: 'touch', activePointerCount: 1, now: 1450 });
  const r2 = detector.onPointerUp({ pointerId: 2, clientX: 150, clientY: 200, pointerType: 'touch', activePointerCountAfter: 0, now: 1500 });
  assert.strictEqual(r2.isDoubleTap, false);
});

test('Two distant taps (>28px apart) do not trigger double-tap', () => {
  const detector = new DoubleTapDetector();

  detector.onPointerDown({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  detector.onPointerUp({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCountAfter: 0, now: 1040 });

  detector.onPointerDown({ pointerId: 2, clientX: 160, clientY: 100, pointerType: 'touch', activePointerCount: 1, now: 1180 });
  const r2 = detector.onPointerUp({ pointerId: 2, clientX: 160, clientY: 100, pointerType: 'touch', activePointerCountAfter: 0, now: 1210 });
  assert.strictEqual(r2.isDoubleTap, false);
});

test('Single-finger drawing drag invalidates tap history (does not interfere with drawing)', () => {
  const detector = new DoubleTapDetector();

  // First tap
  detector.onPointerDown({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  detector.onPointerMove({ pointerId: 1, clientX: 140, clientY: 140 }); // 56px drag
  const r1 = detector.onPointerUp({ pointerId: 1, clientX: 140, clientY: 140, pointerType: 'touch', activePointerCountAfter: 0, now: 1080 });
  assert.strictEqual(r1.isDoubleTap, false);

  // Tap right where drag ended shortly after -> must NOT double-tap
  detector.onPointerDown({ pointerId: 2, clientX: 140, clientY: 140, pointerType: 'touch', activePointerCount: 1, now: 1180 });
  const r2 = detector.onPointerUp({ pointerId: 2, clientX: 140, clientY: 140, pointerType: 'touch', activePointerCountAfter: 0, now: 1220 });
  assert.strictEqual(r2.isDoubleTap, false);
});

test('Two-finger pinch/pan navigation invalidates double-tap across both pointer lifts', () => {
  const detector = new DoubleTapDetector();

  // Finger 1 hits
  detector.onPointerDown({ pointerId: 1, clientX: 120, clientY: 200, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  // Finger 2 hits 30ms later -> 2-finger pinch!
  detector.onPointerDown({ pointerId: 2, clientX: 240, clientY: 320, pointerType: 'touch', activePointerCount: 2, now: 1030 });

  const lift2 = detector.onPointerUp({ pointerId: 2, clientX: 240, clientY: 320, pointerType: 'touch', activePointerCountAfter: 1, now: 1090 });
  const lift1 = detector.onPointerUp({ pointerId: 1, clientX: 120, clientY: 200, pointerType: 'touch', activePointerCountAfter: 0, now: 1110 });
  assert.strictEqual(lift2.isDoubleTap, false);
  assert.strictEqual(lift1.isDoubleTap, false);

  // Immediately tapping after pinch must treat it as fresh 1st tap, not 2nd tap
  detector.onPointerDown({ pointerId: 3, clientX: 120, clientY: 200, pointerType: 'touch', activePointerCount: 1, now: 1180 });
  const r3 = detector.onPointerUp({ pointerId: 3, clientX: 120, clientY: 200, pointerType: 'touch', activePointerCountAfter: 0, now: 1210 });
  assert.strictEqual(r3.isDoubleTap, false);
});

test('PointerCancel and mouse events are cleanly ignored by Touch DoubleTapDetector', () => {
  const detector = new DoubleTapDetector();

  detector.onPointerDown({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCount: 1, now: 1000 });
  detector.onPointerCancel();
  detector.onPointerDown({ pointerId: 2, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCount: 1, now: 1100 });
  const r2 = detector.onPointerUp({ pointerId: 2, clientX: 100, clientY: 100, pointerType: 'touch', activePointerCountAfter: 0, now: 1140 });
  assert.strictEqual(r2.isDoubleTap, false);

  // Mouse pointerType must not double-trigger alongside native dblclick
  detector.onPointerDown({ pointerId: 1, clientX: 200, clientY: 200, pointerType: 'mouse', activePointerCount: 1, now: 2000 });
  detector.onPointerUp({ pointerId: 1, clientX: 200, clientY: 200, pointerType: 'mouse', activePointerCountAfter: 0, now: 2020 });
  detector.onPointerDown({ pointerId: 1, clientX: 200, clientY: 200, pointerType: 'mouse', activePointerCount: 1, now: 2100 });
  const rm = detector.onPointerUp({ pointerId: 1, clientX: 200, clientY: 200, pointerType: 'mouse', activePointerCountAfter: 0, now: 2120 });
  assert.strictEqual(rm.isDoubleTap, false);
});

// ============================================================================
// 3. Coordinate Accuracy Across Zoom Levels, Pan Offsets & Container Rect
// ============================================================================
console.log('\n[3] Testing Coordinate Accuracy Across Zoom, Pan & Container Rect...');

test('Coordinate transformation preserves exact position across zooms, pans & container offsets', () => {
  const zoomLevels = [0.5, 0.75, 1.0, 1.5, 2.0, 3.0];
  const panOffsets = [
    { x: 0, y: 0 },
    { x: 240, y: -135 },
    { x: -420, y: 310 }
  ];
  const containerRect = { left: 48, top: 64 };
  const clientClick = { x: 260, y: 410 };

  for (const z of zoomLevels) {
    for (const pan of panOffsets) {
      const worldPt = getClientPointToCanvas(clientClick.x, clientClick.y, containerRect, pan, z);
      const backToScreen = canvasToScreen(worldPt.x, worldPt.y, pan, z);
      const expectedScreenX = clientClick.x - containerRect.left;
      const expectedScreenY = clientClick.y - containerRect.top;

      assert.ok(
        Math.abs(backToScreen.x - expectedScreenX) < 1e-9 &&
        Math.abs(backToScreen.y - expectedScreenY) < 1e-9,
        `Exact coordinate match at zoom=${z}, pan=(${pan.x},${pan.y})`
      );
    }
  }
});

// ============================================================================
// 4. Touch Jitter Resilience & Store Lifecycle (Undo/Redo, Themes, Existing Tools)
// ============================================================================
console.log('\n[4] Testing Store Text Creation, Undo/Redo, Themes & Regression Tools...');

test('Double-click/tap text creation adds element at exact world position and supports Undo/Redo', () => {
  useCanvasStore.getState().clearCanvas();
  useCanvasStore.setState({
    elements: [],
    selectedIds: [],
    history: [[]],
    historyIndex: 0,
    activeTool: 'selection',
    zoom: 1.5,
    panOffset: { x: 120, y: -60 }
  });

  const targetWorld = getClientPointToCanvas(300, 240, { left: 0, top: 0 }, { x: 120, y: -60 }, 1.5);
  const res = resolveCanvasDoubleInteractAction({
    canvasPoint: targetWorld,
    elements: useCanvasStore.getState().elements,
    zoom: 1.5,
    activeTool: 'selection'
  });
  assert.strictEqual(res.action, 'create_text');

  // Simulate committing typed text "Architecture Node"
  const props = useCanvasStore.getState().toolProperties;
  const metrics = measureText('Architecture Node', props.fontSize, props.fontFamily);
  const newEl = {
    id: generateId(),
    type: 'text',
    x: res.point.x,
    y: res.point.y,
    width: metrics.width,
    height: metrics.height,
    text: 'Architecture Node',
    fontSize: props.fontSize,
    fontFamily: props.fontFamily,
    strokeColor: props.strokeColor,
    textAlign: props.textAlign,
    opacity: props.opacity
  };

  useCanvasStore.getState().addElement(newEl);
  useCanvasStore.getState().setSelectedIds([newEl.id]);

  const stored = useCanvasStore.getState().elements;
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].x, targetWorld.x);
  assert.strictEqual(stored[0].y, targetWorld.y);

  // Undo removes created text
  useCanvasStore.getState().undo();
  assert.strictEqual(useCanvasStore.getState().elements.length, 0);

  // Redo restores created text at identical coordinates
  useCanvasStore.getState().redo();
  assert.strictEqual(useCanvasStore.getState().elements.length, 1);
  assert.strictEqual(useCanvasStore.getState().elements[0].x, targetWorld.x);
  assert.strictEqual(useCanvasStore.getState().elements[0].y, targetWorld.y);
});

test('Light and Dark theme toggles preserve double-click created text color & coordinates', () => {
  const before = useCanvasStore.getState().elements[0];
  useThemeStore.getState().setThemePreference('light');
  useThemeStore.getState().setThemePreference('dark');
  const afterDark = useCanvasStore.getState().elements[0];
  useThemeStore.getState().setThemePreference('light');
  const afterLight = useCanvasStore.getState().elements[0];

  assert.strictEqual(afterDark.strokeColor, before.strokeColor);
  assert.strictEqual(afterLight.strokeColor, before.strokeColor);
  assert.strictEqual(afterDark.x, before.x);
  assert.strictEqual(afterLight.y, before.y);
});

test('SelectionTool touch jitter deadzone (<6px) prevents shifting existing text during double-tap', () => {
  const textEl = { id: 't_jitter', type: 'text', x: 200, y: 200, width: 100, height: 30, text: 'Tap Me' };
  useCanvasStore.setState({
    elements: [textEl],
    selectedIds: [textEl.id],
    history: [[textEl]],
    historyIndex: 0,
    activeTool: 'selection'
  });

  const sel = new SelectionTool(useCanvasStore);
  sel.onPointerDown({ x: 220, y: 210 }, false, 1.0, true); // isTouch = true
  sel.onPointerMove({ x: 223, y: 213 }); // 4.2px thumb roll (< 6px threshold)
  sel.onPointerUp();

  const elAfterJitter = useCanvasStore.getState().elements.find((e) => e.id === 't_jitter');
  assert.strictEqual(elAfterJitter.x, 200, 'Text X must not drift from 4px touch jitter');
  assert.strictEqual(elAfterJitter.y, 200, 'Text Y must not drift from 4px touch jitter');

  // Deliberate touch drag (+30px) STILL moves element normally
  sel.onPointerDown({ x: 220, y: 210 }, false, 1.0, true);
  sel.onPointerMove({ x: 250, y: 240 });
  sel.onPointerUp();
  const elAfterDrag = useCanvasStore.getState().elements.find((e) => e.id === 't_jitter');
  assert.strictEqual(elAfterDrag.x, 230);
  assert.strictEqual(elAfterDrag.y, 230);
});

test('Normal drawing tools (TextTool, RectangleTool, PencilTool, EraserTool) remain unaffected', () => {
  useCanvasStore.setState({ elements: [], selectedIds: [], history: [[]], historyIndex: 0 });

  // TextTool factory still works
  const textTool = new TextTool(useCanvasStore);
  const template = textTool.createTextElement({ x: 50, y: 60 });
  assert.strictEqual(template.type, 'text');
  assert.strictEqual(template.x, 50);

  // PencilTool single click still creates pencil dot
  const pencil = new PencilTool(useCanvasStore);
  pencil.onPointerDown({ x: 80, y: 90 });
  const dot = pencil.onPointerUp();
  assert.strictEqual(dot.type, 'pencil');
  assert.strictEqual(useCanvasStore.getState().elements.length, 1);

  // RectangleTool drag still works
  const rect = new RectangleTool(useCanvasStore);
  rect.onPointerDown({ x: 150, y: 150 });
  rect.onPointerMove({ x: 250, y: 220 });
  rect.onPointerUp();
  assert.strictEqual(useCanvasStore.getState().elements.length, 2);

  // EraserTool still removes hit elements
  const eraser = new EraserTool(useCanvasStore);
  eraser.onPointerDown({ x: 200, y: 185 }, 1.0);
  eraser.onPointerUp();
  assert.strictEqual(useCanvasStore.getState().elements.length, 1);
});

// ============================================================================
// 5. Whiteboard.jsx Integration & Conflict Prevention Contract Checks
// ============================================================================
console.log('\n[5] Testing Whiteboard.jsx Double-Click / Double-Tap Integration...');

test('Whiteboard.jsx integrates DoubleTapDetector, flushSync keyboard focus, dedup & propagation guards', () => {
  const wbCode = fs.readFileSync(path.resolve('src/components/canvas/Whiteboard.jsx'), 'utf-8');

  assert.ok(wbCode.includes('DoubleTapDetector'), 'Whiteboard must use DoubleTapDetector');
  assert.ok(wbCode.includes('resolveCanvasDoubleInteractAction'), 'Whiteboard must resolve double interactions cleanly');
  assert.ok(wbCode.includes("from 'react-dom'") && wbCode.includes('flushSync'), 'Whiteboard must use flushSync for synchronous mobile keyboard activation');
  assert.ok(wbCode.includes('preventScroll: true'), 'Textarea focus must preserve scroll position');
  assert.ok(wbCode.includes('lastTouchDoubleTapTimeRef'), 'Must deduplicate native dblclick after touch double-tap');
  assert.ok(wbCode.includes('editingTextRef'), 'Must sync editingTextRef to prevent stale closures');
  assert.ok(wbCode.includes('editorOpenedAtRef'), 'Must guard against premature synthetic blur on mount');
  assert.ok(wbCode.includes('editingSessionKey'), 'Auto-focus effect must key by session so cursor does not jump while typing');
  assert.ok(wbCode.includes('onDoubleClick={(e) => e.stopPropagation()}'), 'Editor overlay must stop double-click propagation');
  assert.ok(wbCode.includes("e?.type === 'pointercancel'"), 'Must safely handle pointercancel without triggering taps');
});

// ============================================================================
// SUMMARY
// ============================================================================
console.log('\n=============================================');
console.log(`DOUBLE-CLICK TEXT AUDIT: ${passedCount} PASSED | ${totalCount - passedCount} FAILED`);
console.log('=============================================\n');

if (passedCount !== totalCount) {
  process.exit(1);
}
