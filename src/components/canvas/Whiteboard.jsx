import React, { useRef, useEffect, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useCanvasStore } from '../../store/canvasStore.js';
import { useThemeStore } from '../../store/themeStore.js';
import { DrawingEngine } from './DrawingEngine.js';
import { renderElementOnContext, renderSelectionBox, renderMarquee } from './CanvasRenderer.js';
import { screenToCanvas, canvasToScreen, drawGrid, measureText, generateId } from '../../utils/canvasUtils.js';
import { getElementsBounds } from '../../utils/geometryUtils.js';
import {
  DoubleTapDetector,
  resolveCanvasDoubleInteractAction,
  getClientPointToCanvas
} from '../../utils/canvasInteractionUtils.js';
import { registerRedrawCallback } from '../../utils/imageStorage.js';
import { isSupportedImageFile, createImageElementFromFile } from '../../utils/imageUtils.js';

export function Whiteboard() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const textareaRef = useRef(null);

  // Store bindings
  const elements = useCanvasStore((s) => s.elements);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const activeTool = useCanvasStore((s) => s.activeTool);
  const setActiveTool = useCanvasStore((s) => s.setActiveTool);
  const toolProperties = useCanvasStore((s) => s.toolProperties);
  const panOffset = useCanvasStore((s) => s.panOffset);
  const setPanOffset = useCanvasStore((s) => s.setPanOffset);
  const zoom = useCanvasStore((s) => s.zoom);
  const setZoom = useCanvasStore((s) => s.setZoom);
  const gridType = useCanvasStore((s) => s.gridType);
  const isSpacePressed = useCanvasStore((s) => s.isSpacePressed);
  const addElement = useCanvasStore((s) => s.addElement);
  const updateElement = useCanvasStore((s) => s.updateElement);
  const deleteElement = useCanvasStore((s) => s.deleteElement);
  const setSelectedIds = useCanvasStore((s) => s.setSelectedIds);

  // Theme binding
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);

  // Engine instance
  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = new DrawingEngine(useCanvasStore);
  }

  // Double-tap detector for mobile touch devices
  const doubleTapDetectorRef = useRef(null);
  if (!doubleTapDetectorRef.current) {
    doubleTapDetectorRef.current = new DoubleTapDetector();
  }

  // Pointer & Touch State Refs (synchronous tracking to avoid React useState latency)
  const isPointerDownRef = useRef(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, initialPan: { x: 0, y: 0 } });
  const activePointersRef = useRef(new Map());
  const pinchStartRef = useRef(null);
  const textClickDownRef = useRef(null);
  const isCancelingRef = useRef(false);
  const isCommittingRef = useRef(false);
  const editingTextRef = useRef(null);
  const editorSessionCounterRef = useRef(0);
  const editorOpenedAtRef = useRef(0);
  const lastTouchDoubleTapTimeRef = useRef(0);
  const [cursorStyle, setCursorStyle] = useState('default');

  // Text inline editing overlay state
  const [editingText, setEditingText] = useState(null);

  // Canvas size state
  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });

  // Update canvas sizing using ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setDimensions({ width, height });
        }
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Main Render Loop
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = dimensions;

    // Adjust canvas resolution for high-DPI
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Clear background according to active theme
    const isDark = resolvedTheme === 'dark';
    ctx.fillStyle = isDark ? '#121212' : '#fbfbfa';
    ctx.fillRect(0, 0, width, height);

    // 2. Draw subtle background grid
    drawGrid(ctx, width, height, panOffset, zoom, gridType, isDark);

    // 3. Viewport transform
    ctx.save();
    ctx.translate(panOffset.x, panOffset.y);
    ctx.scale(zoom, zoom);

    // 4. Render all persistent elements (skip currently edited text element from canvas draw)
    for (const el of elements) {
      if (editingText && editingText.id === el.id) continue;
      renderElementOnContext(ctx, el);
    }

    // 5. Render live preview element while drawing
    if (engineRef.current.previewElement) {
      renderElementOnContext(ctx, engineRef.current.previewElement);
    }

    // 6. Render selection box & handles
    const selectedElements = elements.filter((e) => selectedIds.includes(e.id));
    if (selectedElements.length > 0 && activeTool === 'selection') {
      const bounds = getElementsBounds(selectedElements);
      renderSelectionBox(ctx, bounds, zoom);
    }

    // 7. Render marquee selection box
    const selectionTool = engineRef.current.getTool('selection');
    if (selectionTool.mode === 'marquee' && selectionTool.marqueeBox) {
      renderMarquee(ctx, selectionTool.marqueeBox);
    }

    ctx.restore();
    ctx.restore();
  }, [dimensions, elements, selectedIds, activeTool, panOffset, zoom, gridType, editingText, resolvedTheme]);

  // Re-render whenever dependencies change
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Re-render whenever an image asset finishes loading asynchronously
  useEffect(() => {
    return registerRedrawCallback(() => {
      renderCanvas();
    });
  }, [renderCanvas]);

  // Handle image files pasted from clipboard (Ctrl + V)
  useEffect(() => {
    const handlePaste = async (e) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      const items = Array.from(e.clipboardData?.items || []);
      const imageItems = items.filter((item) => item.type && item.type.startsWith('image/'));

      if (imageItems.length > 0) {
        e.preventDefault();
        e.stopPropagation();

        const centerScreen = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        const centerCanvas = screenToCanvas(centerScreen.x, centerScreen.y, panOffset, zoom);

        for (let i = 0; i < imageItems.length; i++) {
          const file = imageItems[i].getAsFile();
          if (file) {
            try {
              const offsetPoint = {
                x: centerCanvas.x + i * 25,
                y: centerCanvas.y + i * 25
              };
              const newEl = await createImageElementFromFile(file, offsetPoint);
              addElement(newEl);
              setSelectedIds([newEl.id]);
              setActiveTool('selection');
            } catch (err) {
              alert(err.message || 'Failed to paste image.');
            }
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [panOffset, zoom, addElement, setSelectedIds, setActiveTool]);

  // Transform client coordinates to canvas world coordinates (reads fresh viewport state)
  const getCanvasPoint = (clientX, clientY) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const { panOffset: livePan, zoom: liveZoom } = useCanvasStore.getState();
    return getClientPointToCanvas(clientX, clientY, rect, livePan, liveZoom);
  };

  // Focus textarea safely inside user interaction without triggering container scroll
  const focusTextareaNow = () => {
    const el = textareaRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    try {
      const len = el.value.length;
      el.setSelectionRange(len, len);
    } catch {
      // Ignore selection error
    }
  };

  // Synchronize editingTextRef + React state (optionally synchronous via flushSync for mobile keyboard activation)
  const syncSetEditingText = (nextState, { sync = false } = {}) => {
    editingTextRef.current = nextState;
    if (sync) {
      flushSync(() => {
        setEditingText(nextState);
      });
    } else {
      setEditingText(nextState);
    }
  };

  // Open inline text editor at a given point
  const openTextEditor = (canvasPoint, existingElement = null, options = {}) => {
    const { toolProperties: liveProps } = useCanvasStore.getState();
    const sessionKey = ++editorSessionCounterRef.current;
    editorOpenedAtRef.current = Date.now();
    doubleTapDetectorRef.current?.reset();

    const nextState = existingElement
      ? {
          sessionKey,
          id: existingElement.id,
          x: existingElement.x,
          y: existingElement.y,
          text: existingElement.text || '',
          originalText: existingElement.text || '',
          fontSize: existingElement.fontSize || liveProps.fontSize,
          fontFamily: existingElement.fontFamily || liveProps.fontFamily,
          color: existingElement.strokeColor || liveProps.strokeColor,
          textAlign: existingElement.textAlign || liveProps.textAlign
        }
      : {
          sessionKey,
          id: null,
          x: canvasPoint.x,
          y: canvasPoint.y,
          text: '',
          originalText: '',
          fontSize: liveProps.fontSize,
          fontFamily: liveProps.fontFamily,
          color: liveProps.strokeColor,
          textAlign: liveProps.textAlign
        };

    if (existingElement) {
      setSelectedIds([existingElement.id]);
    }

    syncSetEditingText(nextState, { sync: Boolean(options.syncFocus) });

    if (options.syncFocus) {
      focusTextareaNow();
    }
  };

  // Commit text editing (permanent canvas element)
  const commitTextEditor = () => {
    const currentEditing = editingTextRef.current;
    if (isCancelingRef.current || isCommittingRef.current || !currentEditing) return;
    isCommittingRef.current = true;
    editingTextRef.current = null;

    const store = useCanvasStore.getState();
    const trimmed = (currentEditing.text || '').trim();

    if (currentEditing.id) {
      // Editing existing text element
      if (trimmed.length > 0) {
        const metrics = measureText(
          currentEditing.text,
          currentEditing.fontSize,
          currentEditing.fontFamily
        );
        store.updateElement(
          currentEditing.id,
          {
            text: currentEditing.text,
            width: metrics.width,
            height: metrics.height,
            fontSize: currentEditing.fontSize,
            fontFamily: currentEditing.fontFamily,
            strokeColor: currentEditing.color,
            textAlign: currentEditing.textAlign
          },
          true
        );
      } else {
        // Text cleared completely -> delete element
        store.deleteElement(currentEditing.id);
      }
    } else if (trimmed.length > 0) {
      // Creating new text element
      const metrics = measureText(
        currentEditing.text,
        currentEditing.fontSize,
        currentEditing.fontFamily
      );
      const newEl = {
        id: generateId(),
        type: 'text',
        x: currentEditing.x,
        y: currentEditing.y,
        width: metrics.width,
        height: metrics.height,
        text: currentEditing.text,
        fontSize: currentEditing.fontSize,
        fontFamily: currentEditing.fontFamily,
        strokeColor: currentEditing.color,
        textAlign: currentEditing.textAlign,
        opacity: store.toolProperties.opacity
      };
      store.addElement(newEl);
      store.setSelectedIds([newEl.id]);
    }

    setEditingText(null);
    if (store.activeTool === 'text') {
      store.setActiveTool('selection');
    }
    setTimeout(() => {
      isCommittingRef.current = false;
    }, 80);
  };

  // Cancel text editing (Escape key cancels)
  const cancelTextEditor = () => {
    isCancelingRef.current = true;
    editingTextRef.current = null;
    setEditingText(null);
    const store = useCanvasStore.getState();
    if (store.activeTool === 'text') {
      store.setActiveTool('selection');
    }
    setTimeout(() => {
      isCancelingRef.current = false;
    }, 80);
  };

  // Unified handler for desktop double-click and mobile double-tap
  const triggerCanvasDoubleInteract = (canvasPoint) => {
    if (editingTextRef.current) return false;

    const { elements: liveElements, zoom: liveZoom, activeTool: liveTool } = useCanvasStore.getState();
    const resolution = resolveCanvasDoubleInteractAction({
      canvasPoint,
      elements: liveElements,
      zoom: liveZoom,
      activeTool: liveTool
    });

    if (resolution.action === 'none') {
      return false;
    }

    isPointerDownRef.current = false;
    engineRef.current.previewElement = null;
    const selTool = engineRef.current.getTool('selection');
    if (selTool) selTool.mode = 'idle';

    if (resolution.action === 'edit_text') {
      if (liveTool !== 'selection') {
        setActiveTool('selection');
      }
      openTextEditor(canvasPoint, resolution.element, { syncFocus: true });
      return true;
    }

    if (resolution.action === 'create_text') {
      if (liveTool !== 'text') {
        setActiveTool('text');
      }
      openTextEditor(resolution.point, null, { syncFocus: true });
      return true;
    }

    return false;
  };

  // POINTER DOWN
  const handlePointerDown = (e) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const activeCount = activePointersRef.current.size;

    // Multi-touch pinch-to-zoom detection
    if (activeCount === 2) {
      doubleTapDetectorRef.current.invalidateMultiTouch();
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      pinchStartRef.current = {
        distance: Math.max(10, dist),
        zoom,
        panOffset: { ...panOffset },
        midPoint: mid
      };
      // Cancel any accidental 1-finger stroke started when finger 1 hit before finger 2
      if (engineRef.current.previewElement) {
        engineRef.current.previewElement = null;
      }
      if (engineRef.current.getTool('selection').mode !== 'idle') {
        engineRef.current.getTool('selection').mode = 'idle';
      }
      isPointerDownRef.current = false;
      renderCanvas();
      return;
    }

    // Track single-finger tap candidate for mobile double-tap
    if (activeCount === 1) {
      doubleTapDetectorRef.current.onPointerDown({
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
        activePointerCount: activeCount,
        now: Date.now()
      });
    } else {
      doubleTapDetectorRef.current.invalidateMultiTouch();
    }

    // If text editor is open and clicked canvas outside, commit text and stop
    if (editingTextRef.current) {
      commitTextEditor();
      return;
    }

    const canvasPoint = getCanvasPoint(e.clientX, e.clientY);

    // Pan canvas via Spacebar, Middle click, or Hand tool
    if (isSpacePressed || e.button === 1 || activeTool === 'hand') {
      isPanningRef.current = true;
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        initialPan: { ...panOffset }
      };
      setCursorStyle('grabbing');
      return;
    }

    // Only handle primary left click
    if (e.button !== 0) return;

    // For Text Tool: do not capture pointer, record start click position
    if (activeTool === 'text') {
      textClickDownRef.current = { x: e.clientX, y: e.clientY, canvasPoint };
      return;
    }

    // For drawing/selection tools: capture pointer to enable smooth dragging beyond boundaries
    try {
      e.target.setPointerCapture?.(e.pointerId);
    } catch (err) {
      // Ignore
    }

    isPointerDownRef.current = true;
    const isTouch = e.pointerType === 'touch';
    engineRef.current.onPointerDown(canvasPoint, e.shiftKey, zoom, isTouch);
    renderCanvas();
  };

  // POINTER MOVE
  const handlePointerMove = (e) => {
    doubleTapDetectorRef.current.onPointerMove({
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY
    });

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // 2-Finger Touch Pinch Zoom and Pan
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const start = pinchStartRef.current;

      const scale = dist / start.distance;
      const newZoom = Math.max(0.1, Math.min(5.0, start.zoom * scale));

      const rect = canvasRef.current.getBoundingClientRect();
      const origin = { x: mid.x - rect.left, y: mid.y - rect.top };
      const startOrigin = { x: start.midPoint.x - rect.left, y: start.midPoint.y - rect.top };

      const scaleFactor = newZoom / start.zoom;
      const newPanX = origin.x - (startOrigin.x - start.panOffset.x) * scaleFactor;
      const newPanY = origin.y - (startOrigin.y - start.panOffset.y) * scaleFactor;

      setZoom(newZoom);
      setPanOffset({ x: newPanX, y: newPanY });
      return;
    }

    const rect = canvasRef.current.getBoundingClientRect();
    const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const canvasPoint = screenToCanvas(screenPoint.x, screenPoint.y, panOffset, zoom);

    // If panning
    if (isPanningRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPanOffset({
        x: panStartRef.current.initialPan.x + dx,
        y: panStartRef.current.initialPan.y + dy
      });
      return;
    }

    // Update cursor when hovering
    if (!isPointerDownRef.current) {
      const cursor = engineRef.current.getCursor(canvasPoint, zoom);
      setCursorStyle(cursor);
      return;
    }

    // Active tool pointer move
    engineRef.current.onPointerMove(canvasPoint, zoom);
    renderCanvas();
  };

  // POINTER UP
  const handlePointerUp = (e) => {
    const isCanceled = e?.type === 'pointercancel';

    if (e?.pointerId !== undefined) {
      activePointersRef.current.delete(e.pointerId);
    }
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    try {
      e?.target?.releasePointerCapture?.(e.pointerId);
    } catch (err) {
      // Ignore
    }

    if (isCanceled) {
      doubleTapDetectorRef.current.onPointerCancel();
      textClickDownRef.current = null;
      isPointerDownRef.current = false;
      isPanningRef.current = false;
      return;
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      setCursorStyle(isSpacePressed || activeTool === 'hand' ? 'grab' : 'default');
      doubleTapDetectorRef.current.onPointerUp({
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        pointerType: e.pointerType,
        activePointerCountAfter: activePointersRef.current.size,
        now: Date.now()
      });
      return;
    }

    // Handle Text Tool click on pointer up
    if (activeTool === 'text' && textClickDownRef.current) {
      const dist = Math.hypot(e.clientX - textClickDownRef.current.x, e.clientY - textClickDownRef.current.y);
      const canvasPoint = textClickDownRef.current.canvasPoint;
      textClickDownRef.current = null;

      if (dist < 6) {
        doubleTapDetectorRef.current.reset();
        openTextEditor(canvasPoint, null, { syncFocus: true });
        return;
      }
    }

    if (isPointerDownRef.current) {
      isPointerDownRef.current = false;
      engineRef.current.onPointerUp();
      renderCanvas();
    }

    // Check mobile touch/pen double-tap on canvas
    const tapResult = doubleTapDetectorRef.current.onPointerUp({
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      pointerType: e.pointerType,
      activePointerCountAfter: activePointersRef.current.size,
      now: Date.now()
    });

    if (tapResult.isDoubleTap) {
      lastTouchDoubleTapTimeRef.current = Date.now();
      const tapCanvasPoint = getCanvasPoint(tapResult.clientX, tapResult.clientY);
      triggerCanvasDoubleInteract(tapCanvasPoint);
    }
  };

  // DOUBLE CLICK (to edit existing text or create new text on empty canvas)
  const handleDoubleClick = (e) => {
    if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }

    // Prevent duplicate execution if touch double-tap just triggered
    if (Date.now() - lastTouchDoubleTapTimeRef.current < 450) {
      return;
    }

    const canvasPoint = getCanvasPoint(e.clientX, e.clientY);
    triggerCanvasDoubleInteract(canvasPoint);
  };

  // WHEEL (Zoom centered at cursor or 2-finger pan)
  const handleWheel = (e) => {
    e.preventDefault();

    const rect = canvasRef.current.getBoundingClientRect();
    const clientOrigin = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };

    if (e.ctrlKey || e.metaKey) {
      const zoomFactor = -e.deltaY * 0.002;
      const newZoom = zoom * (1 + zoomFactor);
      setZoom(newZoom, clientOrigin);
    } else {
      setPanOffset((prev) => ({
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY
      }));
    }
  };

  // Auto-focus textarea when a new editing session mounts (keyed by sessionKey, not keystrokes)
  const editingSessionKey = editingText?.sessionKey ?? null;
  useEffect(() => {
    if (editingSessionKey !== null && textareaRef.current) {
      focusTextareaNow();
      const timer = setTimeout(() => {
        if (textareaRef.current && editingTextRef.current) {
          focusTextareaNow();
        }
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [editingSessionKey]);

  // Calculate screen position and dimensions for inline text editor
  const rawEditorScreenPos = editingText
    ? canvasToScreen(editingText.x, editingText.y, panOffset, zoom)
    : { x: 0, y: 0 };

  const measuredTextDimensions = editingText
    ? measureText(editingText.text || 'Type text...', editingText.fontSize, editingText.fontFamily)
    : { width: 120, height: 32 };

  const textEditorScreenPos = editingText
    ? {
        x: Math.max(8, Math.min(rawEditorScreenPos.x, Math.max(8, dimensions.width - 148))),
        y: Math.max(8, Math.min(rawEditorScreenPos.y, Math.max(8, dimensions.height - 96)))
      }
    : { x: 0, y: 0 };

  // Handle dropping images onto the canvas
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const files = Array.from(e.dataTransfer?.files || []);
    const imageFiles = files.filter(isSupportedImageFile);
    if (imageFiles.length === 0) return;

    const basePoint = getCanvasPoint(e.clientX, e.clientY);

    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i];
      try {
        const offsetPoint = {
          x: basePoint.x + i * 25,
          y: basePoint.y + i * 25
        };
        const newEl = await createImageElementFromFile(file, offsetPoint);
        addElement(newEl);
        setSelectedIds([newEl.id]);
        setActiveTool('selection');
      } catch (err) {
        alert(err.message || 'Failed to upload dropped image.');
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none bg-[#fbfbfa]"
      style={{ cursor: cursorStyle }}
      onWheel={handleWheel}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block w-full h-full touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      />

      {/* Inline Text Area for live editing on canvas */}
      {editingText && (
        <div
          className="absolute z-50 transform-gpu select-text touch-manipulation"
          style={{
            left: `${textEditorScreenPos.x}px`,
            top: `${textEditorScreenPos.y}px`,
            transformOrigin: 'top left',
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <textarea
            ref={textareaRef}
            value={editingText.text}
            onChange={(e) => {
              const next = { ...editingText, text: e.target.value };
              editingTextRef.current = next;
              setEditingText(next);
            }}
            onBlur={(e) => {
              if (isCancelingRef.current || isCommittingRef.current) return;
              // Guard against synthetic mouse/pointer blur events right after touch mount
              if (Date.now() - editorOpenedAtRef.current < 140) {
                requestAnimationFrame(() => {
                  if (textareaRef.current && editingTextRef.current) {
                    focusTextareaNow();
                  }
                });
                return;
              }
              // Delay commit check so toolbar/property/text controls can be clicked cleanly
              if (!e.relatedTarget || !e.relatedTarget.closest('[data-text-control]')) {
                commitTextEditor();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                cancelTextEditor();
              } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                commitTextEditor();
              }
            }}
            placeholder="Type text..."
            className="outline-none border-2 border-indigo-500 bg-white/95 dark:bg-zinc-900/95 rounded-lg shadow-xl resize-none p-1.5 overflow-hidden whitespace-pre font-sans select-text"
            style={{
              fontSize: `${(editingText.fontSize || 24) * zoom}px`,
              fontFamily: editingText.fontFamily || 'Caveat, cursive',
              color: editingText.color || '#1e1e1e',
              textAlign: editingText.textAlign || 'left',
              lineHeight: 1.3,
              width: `${Math.max(140, measuredTextDimensions.width + 30) * zoom}px`,
              maxWidth: `${Math.max(140, dimensions.width - textEditorScreenPos.x - 16)}px`,
              height: `${Math.max(44, measuredTextDimensions.height + 20) * zoom}px`
            }}
            rows={Math.max(1, (editingText.text.split('\n').length || 1))}
          />
          <div
            data-text-control="true"
            className="flex items-center justify-between gap-2 text-[10px] text-zinc-600 dark:text-zinc-300 bg-white/95 dark:bg-zinc-900/95 px-2.5 py-1 rounded-lg shadow-md mt-1 border border-zinc-200 dark:border-zinc-800 select-none pointer-events-auto"
          >
            <div className="hidden sm:flex items-center gap-1.5">
              <span><strong>Enter</strong>: new line</span>
              <span>•</span>
              <span><strong>Ctrl+Enter</strong>: commit</span>
              <span>•</span>
              <span><strong>Esc</strong>: cancel</span>
            </div>
            <div className="flex sm:hidden items-center text-[10px] text-zinc-400">
              Tap Done to commit
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-text-control="true"
                onPointerDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  cancelTextEditor();
                }}
                className="px-2 py-0.5 rounded text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                data-text-control="true"
                onPointerDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  commitTextEditor();
                }}
                className="px-2.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
