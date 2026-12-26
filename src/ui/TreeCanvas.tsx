/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex --
   The viewport is a pan/zoom surface: it has to be focusable to be operated with the keyboard. */
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { cardLines, formatDate, type PersonId } from '@/domain';
import { useT } from '@/i18n';
import { CARD, type FamilyLayout, type MarriageLink, type PositionedCard } from '@/tree';
import { PersonCard } from './PersonCard';
import { ZOOM_STEP, usePanZoom, type Size } from './usePanZoom';

const KEY_STEP = 60;
/** Cards this far outside the viewport are still rendered (SDD NFR-02: culling). */
const CULL_MARGIN = 300;
const LABEL_MAX = 24;
/** A pointer that moves less than this is a click on a card, not a drag of the canvas. */
const DRAG_THRESHOLD = 4;
/** The crossed-arrows symbol of the families buttons (OQ-23, FR-19). */
const FAMILIES_SYMBOL = '\u21C4';
/** Space kept between a card and the edge of the viewport when the card is brought into view. */
const REVEAL_MARGIN = 20;

/** Arrow keys on a card move the focus to the nearest card in that direction (NFR-06). Screen y grows downwards. */
const DIRECTIONS: Readonly<Record<string, { dx: number; dy: number }>> = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
};

/**
 * The nearest card from `fromId` in a direction: a card that lies that way counts, the nearest in
 * that direction wins, and a card far off to the side loses to one straight ahead.
 */
function nearestCard(
  layout: FamilyLayout,
  fromId: PersonId,
  direction: { dx: number; dy: number },
): PositionedCard | undefined {
  const from = layout.cards.find((entry) => entry.card.id === fromId);
  if (!from) return undefined;
  const centreX = (entry: PositionedCard): number => entry.x + entry.width / 2;
  const centreY = (entry: PositionedCard): number => entry.y + CARD.height / 2;
  let best: { entry: PositionedCard; score: number } | undefined;
  for (const entry of layout.cards) {
    if (entry === from) continue;
    const offsetX = centreX(entry) - centreX(from);
    const offsetY = centreY(entry) - centreY(from);
    const ahead = offsetX * direction.dx + offsetY * direction.dy;
    if (ahead <= 0) continue;
    const aside = direction.dx !== 0 ? Math.abs(offsetY) : Math.abs(offsetX);
    const score = ahead + 2 * aside;
    if (!best || score < best.score) best = { entry, score };
  }
  return best?.entry;
}

function useElementSize(ref: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const update = (): void =>
      setSize({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

const clip = (text: string): string =>
  text.length > LABEL_MAX ? `${text.slice(0, LABEL_MAX - 1)}…` : text;

/** Marriage date and place, one line each; lines that are unknown are left out. */
function marriageLines(link: MarriageLink): string[] {
  return [formatDate(link.event?.date), link.event?.place?.text ?? '']
    .filter((line) => line !== '')
    .map(clip);
}

interface TreeCanvasProps {
  layout: FamilyLayout;
  /** The card whose panel is open. */
  selectedId?: PersonId;
  /** When given, every card gets a button that selects it (SDD FR-16). */
  onSelect?: (id: PersonId) => void;
  /** When given, a card of a person with several spouse families gets the families button (OQ-25). */
  onCycleFamilies?: (id: PersonId, total: number) => void;
  /** When given, a card of a person with several parent families gets the parents button (FR-19). */
  onCycleParentFamilies?: (id: PersonId, total: number) => void;
  /** True while the parents of the other families load: the parents buttons wait (FR-19). */
  parentBusy?: boolean;
}

export function TreeCanvas({
  layout,
  selectedId,
  onSelect,
  onCycleFamilies,
  onCycleParentFamilies,
  parentBusy = false,
}: TreeCanvasProps) {
  const t = useT();
  const viewportRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(viewportRef);
  const { transform, zoomBy, panBy, fit } = usePanZoom();
  const drag = useRef<{
    x: number;
    y: number;
    startX: number;
    startY: number;
    panning: boolean;
  } | null>(null);
  const fitted = useRef(false);
  const cardButtons = useRef(new Map<PersonId, HTMLButtonElement>());
  const center = { x: size.width / 2, y: size.height / 2 };

  useEffect(() => {
    if (fitted.current || size.width === 0 || layout.cards.length === 0) return;
    fitted.current = true;
    fit(layout, size);
  }, [layout, size, fit]);

  // A wheel listener has to be non-passive to stop the page from scrolling while zooming.
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      zoomBy(event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      });
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Keys pressed on a card button belong to the button, not to the canvas.
    if (event.target !== event.currentTarget) return;
    switch (event.key) {
      case 'ArrowLeft':
        panBy(KEY_STEP, 0);
        break;
      case 'ArrowRight':
        panBy(-KEY_STEP, 0);
        break;
      case 'ArrowUp':
        panBy(0, KEY_STEP);
        break;
      case 'ArrowDown':
        panBy(0, -KEY_STEP);
        break;
      case '+':
      case '=':
        zoomBy(ZOOM_STEP, center);
        break;
      case '-':
        zoomBy(1 / ZOOM_STEP, center);
        break;
      case '0':
        fit(layout, size);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  /** Brings a card into view by panning, when part of it is outside the viewport. */
  const revealCard = (entry: PositionedCard): void => {
    if (size.width === 0) return;
    const left = transform.x + entry.x * transform.scale;
    const top = transform.y + entry.y * transform.scale;
    const width = entry.width * transform.scale;
    const height = CARD.height * transform.scale;
    let dx = 0;
    let dy = 0;
    if (left < 0) dx = -left + REVEAL_MARGIN;
    else if (left + width > size.width) dx = size.width - (left + width) - REVEAL_MARGIN;
    if (top < 0) dy = -top + REVEAL_MARGIN;
    else if (top + height > size.height) dy = size.height - (top + height) - REVEAL_MARGIN;
    if (dx !== 0 || dy !== 0) panBy(dx, dy);
  };

  /** The arrow keys on a card focus the nearest card that way, and keep it in view (NFR-06). */
  const onCardKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: PersonId): void => {
    const direction = DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    const target = nearestCard(layout, id, direction);
    if (!target) return;
    cardButtons.current.get(target.card.id)?.focus({ preventScroll: true });
    revealCard(target);
  };

  // The pointer is captured only once it really drags, so a plain click still reaches the card.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      panning: false,
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const state = drag.current;
    if (!state) return;
    if (!state.panning) {
      const moved = Math.abs(event.clientX - state.startX) + Math.abs(event.clientY - state.startY);
      if (moved <= DRAG_THRESHOLD) return;
      state.panning = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    panBy(event.clientX - state.x, event.clientY - state.y);
    state.x = event.clientX;
    state.y = event.clientY;
  };
  const endDrag = (): void => {
    drag.current = null;
  };

  // Only cards near the viewport are rendered; with an unknown size everything is.
  const visible =
    size.width === 0
      ? layout.cards
      : layout.cards.filter((entry) => {
          const left = -transform.x / transform.scale - CULL_MARGIN;
          const right = (size.width - transform.x) / transform.scale + CULL_MARGIN;
          const top = -transform.y / transform.scale - CULL_MARGIN;
          const bottom = (size.height - transform.y) / transform.scale + CULL_MARGIN;
          return (
            entry.x + entry.width >= left &&
            entry.x <= right &&
            entry.y + CARD.height >= top &&
            entry.y <= bottom
          );
        });

  return (
    <div className="tree-canvas">
      <div className="tree-zoom">
        <button type="button" className="button" onClick={() => zoomBy(ZOOM_STEP, center)}>
          {t('tree.zoomIn')}
        </button>
        <button type="button" className="button" onClick={() => zoomBy(1 / ZOOM_STEP, center)}>
          {t('tree.zoomOut')}
        </button>
        <button type="button" className="button" onClick={() => fit(layout, size)}>
          {t('tree.fit')}
        </button>
      </div>
      <div
        ref={viewportRef}
        className="tree-viewport"
        role="region"
        aria-label={t('tree.canvas')}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="tree-stage"
          data-scale={transform.scale}
          data-x={transform.x}
          data-y={transform.y}
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          }}
        >
          <svg
            className="tree-links"
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
            focusable="false"
          >
            {layout.descents.map((link) => (
              <polyline
                key={`${link.coupleId}:${link.parentId}:${link.childId}`}
                className="tree-link"
                points={link.points.map(([x, y]) => `${x},${y}`).join(' ')}
              />
            ))}
            {layout.marriages.map((link) => {
              const lines = marriageLines(link);
              return (
                <g key={link.coupleId}>
                  <line
                    className="tree-marriage"
                    x1={link.x1}
                    x2={link.x2}
                    y1={link.y}
                    y2={link.y}
                  />
                  {lines.map((line, index) => (
                    <text
                      key={line}
                      className="tree-label"
                      x={(link.x1 + link.x2) / 2}
                      y={link.y - 6 - (lines.length - 1 - index) * 13}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>
          {visible.map((entry) => {
            const families = entry.card.families;
            const parents = entry.card.parentFamilies;
            return (
              <div
                key={entry.card.id}
                className="tree-card"
                style={{ left: entry.x, top: entry.y, width: entry.width }}
              >
                <PersonCard person={entry.card.person} />
                {onSelect ? (
                  <button
                    ref={(element) => {
                      if (element) cardButtons.current.set(entry.card.id, element);
                      else cardButtons.current.delete(entry.card.id);
                    }}
                    type="button"
                    className="tree-card-button"
                    aria-label={t('tree.select', { name: cardLines(entry.card.person).name })}
                    aria-pressed={selectedId === entry.card.id}
                    onClick={() => onSelect(entry.card.id)}
                    onKeyDown={(event) => onCardKeyDown(event, entry.card.id)}
                  />
                ) : null}
                {parents && onCycleParentFamilies ? (
                  <button
                    type="button"
                    className="parent-cycle"
                    style={{ position: 'absolute', top: 4, left: 4, zIndex: 2 }}
                    disabled={parentBusy}
                    aria-label={t('families.parentCycle', {
                      shown: parents.shown,
                      total: parents.total,
                    })}
                    onClick={() => onCycleParentFamilies(entry.card.id, parents.total)}
                  >
                    {FAMILIES_SYMBOL} {parents.total}
                  </button>
                ) : null}
                {parents?.empty ? (
                  <p
                    className="parent-empty"
                    role="status"
                    style={{ position: 'absolute', top: 34, left: 4, zIndex: 2, margin: 0 }}
                  >
                    {t('families.parentEmpty')}
                  </p>
                ) : null}
                {families && onCycleFamilies ? (
                  <button
                    type="button"
                    className="family-cycle"
                    style={{ position: 'absolute', top: 4, right: 4, zIndex: 2 }}
                    aria-label={t('families.cycle', {
                      shown: families.shown,
                      total: families.total,
                    })}
                    onClick={() => onCycleFamilies(entry.card.id, families.total)}
                  >
                    {FAMILIES_SYMBOL} {families.total}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
