/**
 * Widget Drag & Drop System
 * Allows users to reorder widgets by dragging within the container
 */

import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';

// Default widget order
const DEFAULT_WIDGET_ORDER = [
  'quote-widget-floating',
  'weather-widget-floating',
  'timezone-widget-floating',
  'ip-widget',
];

interface DragState {
  widget: HTMLElement;
  widgetId: string;
  startY: number;
  startX: number;
  placeholder: HTMLElement | null;
  container: HTMLElement | null;
  initialIndex: number;
}

let dragState: DragState | null = null;

/**
 * Get the saved widget order
 */
export function getWidgetOrder(): string[] {
  return store.settings.widgetOrder ?? [...DEFAULT_WIDGET_ORDER];
}

/**
 * Save the widget order
 */
function saveWidgetOrder(order: string[]): void {
  updateSettings({ widgetOrder: order });
  saveSettings();
}

/**
 * Get saved position for a widget (for backward compatibility)
 * @deprecated Use widget order instead
 */
export function getWidgetPosition(
  widgetId: string
): { x: number; y: number } | null {
  return store.settings.widgetPositions?.[widgetId] ?? null;
}

/**
 * Apply saved position to a widget element (no-op now, uses order instead)
 */
export function applyWidgetPosition(
  _widget: HTMLElement,
  _widgetId: string
): void {
  // No longer applies position - widgets use order-based layout
  // Keep function for backward compatibility
}

/**
 * Reset widget position to default (in container flow)
 */
export function resetWidgetPosition(widgetId: string): void {
  const positions = store.settings.widgetPositions ?? {};
  const { [widgetId]: _, ...rest } = positions;
  updateSettings({ widgetPositions: rest });
  saveSettings();
}

/**
 * Apply the saved widget order to the DOM
 */
export function applyWidgetOrder(): void {
  const container = document.getElementById('floating-widgets');
  if (!container) return;

  const order = getWidgetOrder();
  const widgets: HTMLElement[] = [];

  // Collect all visible widgets
  order.forEach((id) => {
    const widget = document.getElementById(id);
    if (widget && widget.style.display !== 'none' && widget.innerHTML.trim()) {
      widgets.push(widget);
    }
  });

  // Add any widgets not in the order (new widgets)
  DEFAULT_WIDGET_ORDER.forEach((id) => {
    if (!order.includes(id)) {
      const widget = document.getElementById(id);
      if (
        widget &&
        widget.style.display !== 'none' &&
        widget.innerHTML.trim()
      ) {
        widgets.push(widget);
      }
    }
  });

  // Reorder in DOM
  widgets.forEach((widget) => {
    container.appendChild(widget);
  });
}

/**
 * Make a widget draggable for reordering
 * Call this after rendering a widget
 */
export function makeWidgetDraggable(
  widget: HTMLElement,
  widgetId: string
): void {
  const header = widget.querySelector('.widget-header');
  if (!header) return;

  // Mark as initialized to avoid duplicate listeners
  if (header.hasAttribute('data-drag-init')) return;
  header.setAttribute('data-drag-init', 'true');

  // Mouse events - drag from anywhere in header except control buttons
  header.addEventListener('mousedown', (e) => {
    if ((e.target as HTMLElement).closest('.widget-btn')) return;
    startDrag(e as MouseEvent, widget, widgetId);
  });

  // Touch events
  header.addEventListener(
    'touchstart',
    (e: Event) => {
      if ((e.target as HTMLElement).closest('.widget-btn')) return;
      startDragTouch(e as TouchEvent, widget, widgetId);
    },
    { passive: false }
  );
}

function getWidgetIndex(widget: HTMLElement, container: HTMLElement): number {
  const children = Array.from(container.children).filter(
    (child) =>
      child.classList.contains('widget-floating') || child.id.includes('widget')
  );
  return children.indexOf(widget);
}

function startDrag(e: MouseEvent, widget: HTMLElement, widgetId: string): void {
  e.preventDefault();
  e.stopPropagation();

  const container = widget.parentElement;
  if (!container) return;

  const rect = widget.getBoundingClientRect();
  const initialIndex = getWidgetIndex(widget, container);

  // Create placeholder
  const placeholder = document.createElement('div');
  placeholder.className = 'widget-drag-placeholder';
  placeholder.style.height = `${rect.height}px`;
  placeholder.style.width = `${rect.width}px`;

  dragState = {
    widget,
    widgetId,
    startY: e.clientY,
    startX: e.clientX,
    placeholder,
    container,
    initialIndex,
  };

  // Set fixed position for dragging
  widget.style.position = 'fixed';
  widget.style.left = `${rect.left}px`;
  widget.style.top = `${rect.top}px`;
  widget.style.width = `${rect.width}px`;
  widget.style.zIndex = '1000';
  widget.classList.add('widget-dragging');
  document.body.classList.add('widget-drag-active');

  // Insert placeholder
  container.insertBefore(placeholder, widget.nextSibling);

  document.addEventListener('mousemove', handleDragMove);
  document.addEventListener('mouseup', handleDragEnd);
}

function startDragTouch(
  e: TouchEvent,
  widget: HTMLElement,
  widgetId: string
): void {
  e.preventDefault();

  const container = widget.parentElement;
  if (!container) return;

  const touch = e.touches[0];
  const rect = widget.getBoundingClientRect();
  const initialIndex = getWidgetIndex(widget, container);

  // Create placeholder
  const placeholder = document.createElement('div');
  placeholder.className = 'widget-drag-placeholder';
  placeholder.style.height = `${rect.height}px`;
  placeholder.style.width = `${rect.width}px`;

  dragState = {
    widget,
    widgetId,
    startY: touch.clientY,
    startX: touch.clientX,
    placeholder,
    container,
    initialIndex,
  };

  // Set fixed position for dragging
  widget.style.position = 'fixed';
  widget.style.left = `${rect.left}px`;
  widget.style.top = `${rect.top}px`;
  widget.style.width = `${rect.width}px`;
  widget.style.zIndex = '1000';
  widget.classList.add('widget-dragging');
  document.body.classList.add('widget-drag-active');

  // Insert placeholder
  container.insertBefore(placeholder, widget.nextSibling);

  document.addEventListener('touchmove', handleDragTouchMove, {
    passive: false,
  });
  document.addEventListener('touchend', handleDragEnd);
  document.addEventListener('touchcancel', handleDragEnd);
}

function handleDragMove(e: MouseEvent): void {
  if (!dragState) return;

  const deltaY = e.clientY - dragState.startY;
  const deltaX = e.clientX - dragState.startX;

  updateDragPosition(deltaY, deltaX, e.clientY);
}

function handleDragTouchMove(e: TouchEvent): void {
  if (!dragState) return;
  e.preventDefault();

  const touch = e.touches[0];
  const deltaY = touch.clientY - dragState.startY;
  const deltaX = touch.clientX - dragState.startX;

  updateDragPosition(deltaY, deltaX, touch.clientY);
}

function updateDragPosition(
  deltaY: number,
  deltaX: number,
  clientY: number
): void {
  if (!dragState || !dragState.placeholder || !dragState.container) return;

  const { widget, placeholder, container } = dragState;

  // Move the widget
  const rect = widget.getBoundingClientRect();
  widget.style.top = `${parseFloat(widget.style.top) + deltaY}px`;

  // Check if we're in header mode (horizontal layout)
  const isHeader = store.settings.widgetLocation === 'header';
  if (isHeader) {
    widget.style.left = `${parseFloat(widget.style.left) + deltaX}px`;
  }

  // Update start position for next move
  dragState.startY = clientY;
  dragState.startX += deltaX;

  // Find drop position based on mouse Y (or X for header mode)
  const siblings = Array.from(container.children).filter(
    (child) =>
      child !== widget &&
      child !== placeholder &&
      (child.classList.contains('widget-floating') ||
        (child as HTMLElement).id?.includes('widget'))
  ) as HTMLElement[];

  let insertBefore: HTMLElement | null = null;

  for (const sibling of siblings) {
    const siblingRect = sibling.getBoundingClientRect();
    const siblingCenter = isHeader
      ? siblingRect.left + siblingRect.width / 2
      : siblingRect.top + siblingRect.height / 2;
    const currentPos = isHeader
      ? rect.left + rect.width / 2
      : rect.top + rect.height / 2;

    if (currentPos < siblingCenter) {
      insertBefore = sibling;
      break;
    }
  }

  // Move placeholder
  if (insertBefore) {
    container.insertBefore(placeholder, insertBefore);
  } else {
    container.appendChild(placeholder);
  }
}

function handleDragEnd(): void {
  if (!dragState) return;

  const { widget, widgetId, placeholder, container } = dragState;

  widget.classList.remove('widget-dragging');
  document.body.classList.remove('widget-drag-active');

  // Reset widget styles
  widget.style.position = '';
  widget.style.left = '';
  widget.style.top = '';
  widget.style.width = '';
  widget.style.zIndex = '';

  // Insert widget at placeholder position
  if (placeholder && container) {
    container.insertBefore(widget, placeholder);
    placeholder.remove();

    // Calculate new order
    const newOrder: string[] = [];
    const children = Array.from(container.children);
    children.forEach((child) => {
      const id = (child as HTMLElement).id;
      if (id && DEFAULT_WIDGET_ORDER.includes(id)) {
        newOrder.push(id);
      }
    });

    // Save new order
    if (newOrder.length > 0) {
      saveWidgetOrder(newOrder);
    }
  }

  // Cleanup
  dragState = null;
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);
  document.removeEventListener('touchmove', handleDragTouchMove);
  document.removeEventListener('touchend', handleDragEnd);
  document.removeEventListener('touchcancel', handleDragEnd);
}

/**
 * Initialize drag functionality for all existing widgets
 */
export function initAllWidgetDrag(): void {
  const widgetIds = getWidgetOrder();

  widgetIds.forEach((id) => {
    const widget = document.getElementById(id);
    if (widget && widget.querySelector('.widget-header')) {
      makeWidgetDraggable(widget, id);
    }
  });

  // Apply saved order
  applyWidgetOrder();
}
