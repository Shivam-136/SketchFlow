import { screenToCanvas } from './canvasUtils.js';
import { hitTestElement } from './hitTestUtils.js';

export const DOUBLE_TAP_MAX_DELAY_MS = 350;
export const DOUBLE_TAP_MAX_HOLD_MS = 350;
export const DOUBLE_TAP_MAX_MOVE_PX = 12;
export const DOUBLE_TAP_MAX_DISTANCE_PX = 28;

const CREATE_TEXT_ALLOWED_TOOLS = new Set([
  'selection',
  'rectangle',
  'circle',
  'diamond',
  'arrow',
  'line'
]);

const EDIT_TEXT_BLOCKED_TOOLS = new Set(['text', 'pencil', 'eraser']);

/**
 * Determines whether double-click/double-tap on an empty canvas area
 * is permitted to open a new text editor for the given active tool.
 */
export function canCreateTextOnDoubleInteract(activeTool) {
  return CREATE_TEXT_ALLOWED_TOOLS.has(activeTool);
}

/**
 * Determines whether double-click/double-tap on an existing text element
 * should open it for in-place editing.
 */
export function canEditExistingTextOnDoubleInteract(activeTool) {
  return !EDIT_TEXT_BLOCKED_TOOLS.has(activeTool);
}

/**
 * Accurately converts viewport client coordinates to canvas world coordinates
 * accounting for container bounding rect offset, pan offset, and zoom level.
 */
export function getClientPointToCanvas(clientX, clientY, rect, panOffset, zoom) {
  const safeRect = rect || { left: 0, top: 0 };
  const screenX = clientX - safeRect.left;
  const screenY = clientY - safeRect.top;
  return screenToCanvas(screenX, screenY, panOffset, zoom);
}

/**
 * Resolves what action a double-click or double-tap at a canvas world point should trigger:
 * - 'edit_text' when an existing text element is hit
 * - 'create_text' when an empty canvas area is hit and active tool permits it
 * - 'none' otherwise (e.g. non-text shape/image hit or incompatible tool)
 */
export function resolveCanvasDoubleInteractAction({ canvasPoint, elements, zoom, activeTool }) {
  if (!canvasPoint || !Array.isArray(elements)) {
    return { action: 'none' };
  }

  // 1. Prioritize existing text elements top-to-bottom so text remains editable inside wireframe boxes
  if (canEditExistingTextOnDoubleInteract(activeTool)) {
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el.type === 'text' && hitTestElement(canvasPoint.x, canvasPoint.y, el, zoom)) {
        return { action: 'edit_text', element: el, point: canvasPoint };
      }
    }
  }

  // 2. Check if active tool allows creating new text on empty canvas
  if (!canCreateTextOnDoubleInteract(activeTool)) {
    return { action: 'none' };
  }

  // 3. Verify empty canvas area (no non-text element hit under pointer)
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (hitTestElement(canvasPoint.x, canvasPoint.y, el, zoom)) {
      return { action: 'none', hitElement: el };
    }
  }

  return { action: 'create_text', point: canvasPoint };
}

/**
 * Stateful touch/pen double-tap recognizer resilient against drags,
 * long presses, multi-touch pinch/pan, and pointer cancellation.
 */
export class DoubleTapDetector {
  constructor(options = {}) {
    this.maxDelayMs = options.maxDelayMs ?? DOUBLE_TAP_MAX_DELAY_MS;
    this.maxHoldMs = options.maxHoldMs ?? DOUBLE_TAP_MAX_HOLD_MS;
    this.maxMovePx = options.maxMovePx ?? DOUBLE_TAP_MAX_MOVE_PX;
    this.maxDistancePx = options.maxDistancePx ?? DOUBLE_TAP_MAX_DISTANCE_PX;

    this.pendingTap = null;
    this.lastTap = null;
    this.multiTouchActive = false;
  }

  reset() {
    this.pendingTap = null;
    this.lastTap = null;
    this.multiTouchActive = false;
  }

  invalidateMultiTouch() {
    this.multiTouchActive = true;
    this.pendingTap = null;
    this.lastTap = null;
  }

  onPointerDown({ pointerId, clientX, clientY, pointerType, activePointerCount = 1, now = Date.now() }) {
    if (pointerType !== 'touch' && pointerType !== 'pen') {
      return;
    }

    if (activePointerCount > 1) {
      this.invalidateMultiTouch();
      return;
    }

    this.pendingTap = {
      pointerId,
      startX: clientX,
      startY: clientY,
      startTime: now,
      moved: false
    };
  }

  onPointerMove({ pointerId, clientX, clientY }) {
    if (!this.pendingTap || this.pendingTap.pointerId !== pointerId) {
      return;
    }

    const moveDist = Math.hypot(clientX - this.pendingTap.startX, clientY - this.pendingTap.startY);
    if (moveDist > this.maxMovePx) {
      this.pendingTap.moved = true;
      this.lastTap = null;
    }
  }

  onPointerCancel() {
    this.pendingTap = null;
    this.lastTap = null;
    this.multiTouchActive = false;
  }

  onPointerUp({
    pointerId,
    clientX,
    clientY,
    pointerType,
    activePointerCountAfter = 0,
    now = Date.now()
  }) {
    if (pointerType !== 'touch' && pointerType !== 'pen') {
      return { isDoubleTap: false };
    }

    if (this.multiTouchActive) {
      if (activePointerCountAfter === 0) {
        this.multiTouchActive = false;
      }
      this.pendingTap = null;
      this.lastTap = null;
      return { isDoubleTap: false };
    }

    const tap = this.pendingTap;
    this.pendingTap = null;

    if (!tap || tap.pointerId !== pointerId || tap.moved) {
      this.lastTap = null;
      return { isDoubleTap: false };
    }

    const holdMs = now - tap.startTime;
    const moveDist = Math.hypot(clientX - tap.startX, clientY - tap.startY);

    if (holdMs >= this.maxHoldMs || moveDist > this.maxMovePx) {
      this.lastTap = null;
      return { isDoubleTap: false };
    }

    const prev = this.lastTap;
    if (
      prev &&
      now - prev.time <= this.maxDelayMs &&
      Math.hypot(clientX - prev.clientX, clientY - prev.clientY) <= this.maxDistancePx
    ) {
      this.lastTap = null;
      return {
        isDoubleTap: true,
        clientX,
        clientY
      };
    }

    this.lastTap = {
      time: now,
      clientX,
      clientY
    };

    return { isDoubleTap: false };
  }
}
