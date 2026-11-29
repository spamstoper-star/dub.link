import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type Point = { x: number; y: number };
type Camera = Point & { scale: number };

const initialCamera = { x: 0, y: 0, scale: 1 };
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function relativePoint(
  element: HTMLElement,
  event: { clientX: number; clientY: number },
) {
  const rect = element.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function center(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function useScanMapCamera(width: number, height: number) {
  const viewport = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const current = useRef(initialCamera);
  const frame = useRef<number | null>(null);
  const [camera, setCamera] = useState(initialCamera);

  const update = useCallback(
    (next: Camera) => {
      const xLimit = width * Math.max(1, next.scale);
      const yLimit = height * Math.max(1, next.scale);
      const constrained = {
        x: clamp(next.x, -xLimit, xLimit),
        y: clamp(next.y, -yLimit, yLimit),
        scale: next.scale,
      };
      const previous = current.current;
      if (
        previous.x === constrained.x &&
        previous.y === constrained.y &&
        previous.scale === constrained.scale
      )
        return;
      current.current = constrained;
      if (frame.current === null) {
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          setCamera(current.current);
        });
      }
    },
    [width, height],
  );

  const moveView = useCallback(
    (from: Point, to: Point, factor = 1) => {
      const previous = current.current;
      const scale = clamp(previous.scale * factor, 0.35, 12);
      const ratio = scale / previous.scale;
      update({
        x: to.x + (previous.x - from.x) * ratio,
        y: to.y + (previous.y - from.y) * ratio,
        scale,
      });
    },
    [update],
  );

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;

    function onWheel(event: WheelEvent) {
      const factor =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
      const delta = event.deltaY * factor;
      if (!delta) return;
      const point = relativePoint(element!, event);
      const before = current.current.scale;
      moveView(point, point, Math.exp(clamp(-delta * 0.002, -0.6, 0.6)));
      if (before !== current.current.scale) event.preventDefault();
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [height, moveView]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(
      event.pointerId,
      relativePoint(event.currentTarget, event),
    );
    event.currentTarget.style.cursor = "grabbing";
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = relativePoint(event.currentTarget, event);
    pointers.current.set(event.pointerId, next);
    const other = [...pointers.current].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    if (other) {
      const previousDistance = distance(previous, other);
      moveView(
        center(previous, other),
        center(next, other),
        previousDistance > 1 ? distance(next, other) / previousDistance : 1,
      );
    } else {
      moveView(previous, next);
    }
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) event.currentTarget.style.cursor = "grab";
  }

  function zoom(factor: number) {
    const point = { x: width / 2, y: height / 2 };
    moveView(point, point, factor);
  }

  function reset() {
    update(initialCamera);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const pan = {
      ArrowLeft: { x: 40, y: 0 },
      ArrowRight: { x: -40, y: 0 },
      ArrowUp: { x: 0, y: 40 },
      ArrowDown: { x: 0, y: -40 },
    };
    if (event.key === "+" || event.key === "=") zoom(1.3);
    else if (event.key === "-") zoom(1 / 1.3);
    else if (event.key === "Home") reset();
    else if (Object.hasOwn(pan, event.key))
      moveView({ x: 0, y: 0 }, pan[event.key as keyof typeof pan]);
    else return;
    event.preventDefault();
  }

  return {
    viewport,
    camera,
    zoom,
    reset,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd,
      onKeyDown,
    },
  };
}
