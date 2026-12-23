"use client";

import { type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";

/** Where the rows were when the drag began, and where the dragged one is now. */
interface Drag {
  id: string;
  order: string[];
  dy: number;
  y: number;
  tops: Record<string, number>;
  heights: Record<string, number>;
  gap: number;
}

/**
 * A list whose order the person changes by dragging the handle at the start of each row
 * (DESIGN.md §4 Sortable list). With the keyboard: focus the handle, then the up and down arrows.
 * `onReorder` gets the new order once the row is let go; the parent saves it.
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  handleLabel,
  hint,
  moved,
  disabled = false,
  children,
}: {
  items: T[];
  onReorder: (items: T[]) => void;
  /** The handle's name for screen readers, for example "Move: Lesson one". */
  handleLabel: (item: T) => string;
  /** How to move with the keyboard, read with the handle. */
  hint: string;
  /** Read out after a keyboard move, for example "Lesson one is now 2 of 5". */
  moved: (item: T, position: number, total: number) => string;
  disabled?: boolean;
  children: (item: T, index: number, handle: ReactNode) => ReactNode;
}) {
  const rows = useRef<Record<string, HTMLLIElement | null>>({});
  const handles = useRef<Record<string, HTMLButtonElement | null>>({});
  const hintId = useId();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  const ids = items.map((item) => item.id);

  // A row moved with the keyboard keeps the focus on its handle.
  useEffect(() => {
    if (focus) handles.current[focus]?.focus();
  }, [focus, items]);

  const begin = (id: string, event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const tops: Record<string, number> = {};
    const heights: Record<string, number> = {};
    let first = 0;
    ids.forEach((key, index) => {
      const box = rows.current[key]?.getBoundingClientRect();
      if (!box) return;
      if (index === 0) first = box.top;
      tops[key] = box.top - first;
      heights[key] = box.height;
    });
    const gap = ids.length > 1 ? Math.max(0, tops[ids[1]] - heights[ids[0]]) : 0;
    setDrag({ id, order: ids, dy: 0, y: event.clientY, tops, heights, gap });
  };

  const follow = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const s = drag;
    const dy = event.clientY - s.y;
    const centre = s.tops[drag.id] + s.heights[drag.id] / 2 + dy;
    const others = ids.filter((key) => key !== drag.id);
    const place = others.filter((key) => s.tops[key] + s.heights[key] / 2 < centre).length;
    const order = [...others.slice(0, place), drag.id, ...others.slice(place)];
    setDrag({ ...drag, dy, order });
  };

  const end = () => {
    if (!drag) return;
    const changed = drag.order.some((key, index) => key !== ids[index]);
    setDrag(null);
    if (changed) onReorder(drag.order.map((key) => byId[key]));
  };

  const step = (id: string, by: -1 | 1) => {
    const from = ids.indexOf(id);
    const to = from + by;
    if (disabled || to < 0 || to >= ids.length) return;
    const order = [...ids];
    [order[from], order[to]] = [order[to], order[from]];
    setFocus(id);
    setSaid(moved(byId[id], to + 1, ids.length));
    onReorder(order.map((key) => byId[key]));
  };

  const shown = drag ? drag.order : ids;
  // Where the dragged row would sit in the new order, so it can follow the finger from there.
  const slotTop = (d: Drag) => {
    let top = 0;
    for (const key of d.order) {
      if (key === d.id) break;
      top += d.heights[key] + d.gap;
    }
    return top;
  };

  return (
    <>
      <ol className="flex flex-col">
        {shown.map((id, index) => {
          const item = byId[id];
          if (!item) return null;
          const dragged = drag?.id === id;
          const handle = (
            <button
              ref={(element) => {
                handles.current[id] = element;
              }}
              type="button"
              aria-label={handleLabel(item)}
              aria-describedby={hintId}
              disabled={disabled}
              onPointerDown={(event) => begin(id, event)}
              onPointerMove={follow}
              onPointerUp={end}
              onPointerCancel={end}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                  event.preventDefault();
                  step(id, event.key === "ArrowUp" ? -1 : 1);
                }
              }}
              // The finger drags the row, not the page.
              className={`relative z-10 flex size-11 shrink-0 touch-none items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-soft hover:text-primary disabled:pointer-events-none disabled:opacity-40 ${
                dragged ? "cursor-grabbing" : "cursor-grab"
              }`}
            >
              <Icon name="drag" />
            </button>
          );
          return (
            <li
              key={id}
              ref={(element) => {
                rows.current[id] = element;
              }}
              style={dragged && drag ? { transform: `translateY(${drag.tops[id] + drag.dy - slotTop(drag)}px)` } : undefined}
              className={`relative ${dragged ? "z-20 rounded-md bg-surface shadow-raised" : ""}`}
            >
              {children(item, index, handle)}
            </li>
          );
        })}
      </ol>
      <p id={hintId} hidden>
        {hint}
      </p>
      <p aria-live="assertive" className="sr-only">
        {said}
      </p>
    </>
  );
}
