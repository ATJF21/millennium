import { type HTMLAttributes, useLayoutEffect, useRef } from 'react';

interface Props extends Omit<HTMLAttributes<HTMLCanvasElement>, 'children'> {
  width: number;
  height: number;
  /** Called on every render with a context already scaled to CSS pixels. */
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  /** Accessible description of what the canvas shows. */
  label: string;
}

/** A DPR-aware 2D canvas that redraws whenever its parent re-renders. */
export function Canvas2D({ width, height, draw, label, style, ...rest }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv || width <= 0 || height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(width * dpr);
    const H = Math.round(height * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    draw(ctx, width, height);
  });
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      style={{ width, height, display: 'block', ...style }}
      {...rest}
    />
  );
}
