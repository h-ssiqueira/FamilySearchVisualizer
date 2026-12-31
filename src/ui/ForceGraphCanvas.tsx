import { useEffect, useRef } from 'react';
import ForceGraph3D from '3d-force-graph';
import SpriteText from 'three-spritetext';
import { cardLines, formatDate, type FamilyCard, type LifeEvent, type PersonId } from '@/domain';
import { nodeLines, sphereCollisionForce, type GraphData } from '@/graph';
import { downloadBlob } from './download';
import { themeStore } from './theme';

/**
 * The graph is a 3D network: each person is a sphere with the name written next to it. The cards stay
 * in the tree page. The camera is orbited with the mouse, so the network can be seen from any side.
 */
const FILL = { male: '#7ea6e0', female: '#ea6b66', unknown: '#b3b3b3' } as const;
/** A person whose data is unexpected or unavailable is white, and the note is written with the name. */
const STATE_FILL = '#ffffff';
const SYMBOL = { male: '\u2642', female: '\u2640', unknown: '?' } as const;
const REPEAT_SYMBOL = '\u{1F504}';
const LABEL_HEIGHT = 5;
/** How far below the sphere centre the label is written (world units). */
const LABEL_OFFSET = 10;
/** Collision radius of a person: the sphere plus room for the label. */
const COLLIDE_RADIUS = 14;
const LINE_COLOR = '#8a939c';
const ACCENT_COLOR = '#1a4fa3';
const TEXT_COLOR = '#111111';
/**
 * Spacing of the network (OQ-27). First values for a tree of about 200 people; the units are the
 * 3D world units of the library.
 */
const PARENT_LINK_DISTANCE = 200;
const MARRIAGE_LINK_DISTANCE = 120;
const CHARGE_STRENGTH = -300;
/** The simulation keeps cooling for at most this long (the library stops earlier by default). */
const COOLDOWN_MS = 60000;
const ZOOM_TO_FIT_MS = 400;
const PARENT_LINK_WIDTH = 1;
const MARRIAGE_LINK_WIDTH = 2.5;
/** When the camera is focused on a person, it stands this far from them (world units, FR-44). */
const FOCUS_DISTANCE = 120;
const FOCUS_MS = 800;

/** A node as the library hands it back: our data plus the position the library computes. */
interface PaintedNode {
  id: PersonId;
  card: FamilyCard;
}

interface PaintedLink {
  kind: 'parent' | 'marriage';
  event?: LifeEvent;
}

/** A point in the 3D scene. */
interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A node with the position the library has computed for it. */
interface PositionedNode {
  id: PersonId;
  x?: number;
  y?: number;
  z?: number;
}

/** The graph as the library holds it, with the positions of the nodes. */
interface GraphSnapshot {
  nodes: PositionedNode[];
  links: object[];
}

/** The label sprite, as the library draws it; its position is set by this page. */
interface PositionedSprite {
  position: { y: number };
}

/** The WebGL renderer of the library: its canvas, and the call that draws one frame (R-G10). */
interface RenderTarget {
  domElement: HTMLCanvasElement;
  render(scene: unknown, camera: unknown): void;
}

/** The marriage shows its date and place, as on the tree (TC-65). In 3D it is shown on hover. */
function marriageText(link: PaintedLink): string {
  if (link.kind !== 'marriage') return '';
  return [formatDate(link.event?.date), link.event?.place?.text ?? '']
    .filter((line) => line !== '')
    .join(' \u00b7 ');
}

/**
 * The part of the library this page uses, kept in one place: a change in the library touches this
 * file only. The library's own typings are not relied on.
 */
interface GraphHandle {
  width(px: number): GraphHandle;
  height(px: number): GraphHandle;
  backgroundColor(color: string): GraphHandle;
  nodeLabel(label: (node: object) => string): GraphHandle;
  nodeColor(color: (node: object) => string): GraphHandle;
  nodeThreeObjectExtend(extend: boolean): GraphHandle;
  nodeThreeObject(build: (node: object) => unknown): GraphHandle;
  linkColor(color: (link: object) => string): GraphHandle;
  linkWidth(width: (link: object) => number): GraphHandle;
  linkLabel(label: (link: object) => string): GraphHandle;
  cooldownTime(ms: number): GraphHandle;
  onNodeClick(handler: (node: object) => void): GraphHandle;
  onEngineStop(handler: () => void): GraphHandle;
  zoomToFit(ms: number): GraphHandle;
  cameraPosition(position: Vec3, lookAt: Vec3, transitionMs: number): GraphHandle;
  renderer(): RenderTarget;
  scene(): unknown;
  camera(): unknown;
  d3Force(name: string): unknown;
  d3Force(name: string, force: unknown): GraphHandle;
  graphData(): GraphSnapshot;
  graphData(data: { nodes: object[]; links: object[] }): GraphHandle;
  _destructor(): void;
}

/** The part of the link force this page sets: the distance of each link. */
type LinkForce = { distance?: (distance: (link: object) => number) => unknown };

/** The part of the charge force this page sets: how strongly people push each other apart. */
type ChargeForce = { strength?: (value: number) => unknown };

/** The fill of a person: the gender colour, or white when the data is unexpected or unavailable. */
function fillOf(card: FamilyCard): string {
  return nodeLines(card).note ? STATE_FILL : FILL[card.person.gender];
}

/** The label of a person: the gender symbol, the name, the repeat symbol and the note (NFR-06). */
function labelOf(
  card: FamilyCard,
  noteText: (note: 'unexpected' | 'unavailable') => string,
): string {
  const lines = nodeLines(card);
  const gender = card.person.gender;
  const name = `${SYMBOL[gender]} ${lines.name}${lines.repeated ? ` ${REPEAT_SYMBOL}` : ''}`;
  return lines.note ? `${name} \u00b7 ${noteText(lines.note)}` : name;
}

interface ForceGraphCanvasProps {
  data: GraphData;
  selectedId?: PersonId;
  onSelect: (id: PersonId) => void;
  /** A request to move the camera to a person. A new `nonce` makes the same person focus again. */
  focus?: { id: PersonId; nonce: number };
  label: string;
  exportLabel: string;
  noteText: (note: 'unexpected' | 'unavailable') => string;
}

/**
 * The canvas of the graph page, in 3D. The library owns the WebGL canvas and the physics; React only
 * passes the data and listens to clicks. The library is created once and fed new data when the view
 * changes.
 */
export function ForceGraphCanvas({
  data,
  selectedId,
  onSelect,
  focus,
  label,
  exportLabel,
  noteText,
}: ForceGraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<GraphHandle | undefined>(undefined);
  const onSelectRef = useRef(onSelect);
  const noteTextRef = useRef(noteText);
  const textColorRef = useRef(TEXT_COLOR);
  const selectedRef = useRef<PersonId | undefined>(selectedId);

  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    onSelectRef.current = onSelect;
    noteTextRef.current = noteText;
  }, [onSelect, noteText]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;
    const handle = new ForceGraph3D(element) as unknown as GraphHandle;
    handle
      .width(element.clientWidth)
      .height(element.clientHeight)
      // Transparent, so the page's own background shows through.
      .backgroundColor('rgba(0,0,0,0)')
      .nodeColor((node) => fillOf((node as PaintedNode).card))
      // The default sphere is kept, and the label is added next to it.
      .nodeThreeObjectExtend(true)
      .nodeThreeObject((node) => {
        const sprite = new SpriteText(
          labelOf((node as PaintedNode).card, (note) => noteTextRef.current(note)),
          LABEL_HEIGHT,
          textColorRef.current,
        ) as unknown as PositionedSprite;
        sprite.position.y = -LABEL_OFFSET;
        return sprite;
      })
      // Hovering a person shows the full name, since the label may be long.
      .nodeLabel((node) => cardLines((node as PaintedNode).card.person).name)
      // A marriage is thicker than a parent-child link, so the two are not confused.
      .linkWidth((link) =>
        (link as PaintedLink).kind === 'marriage' ? MARRIAGE_LINK_WIDTH : PARENT_LINK_WIDTH,
      )
      .linkLabel((link) => marriageText(link as PaintedLink))
      .cooldownTime(COOLDOWN_MS)
      .onNodeClick((node) => onSelectRef.current((node as PaintedNode).id))
      // Once the layout has settled, the whole network is brought into view.
      .onEngineStop(() => {
        handle.zoomToFit(ZOOM_TO_FIT_MS);
      })
      // Keeps the people apart in 3D (OQ-27 gap, design section 4).
      .d3Force('collide', sphereCollisionForce(COLLIDE_RADIUS));
    // Spacing (OQ-27): longer links for parents and children, shorter for partners, and a stronger
    // charge so that unrelated people do not crowd each other.
    const linkForce = handle.d3Force('link') as LinkForce | undefined;
    linkForce?.distance?.((link) =>
      (link as PaintedLink).kind === 'marriage' ? MARRIAGE_LINK_DISTANCE : PARENT_LINK_DISTANCE,
    );
    const chargeForce = handle.d3Force('charge') as ChargeForce | undefined;
    chargeForce?.strength?.(CHARGE_STRENGTH);
    handleRef.current = handle;

    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(() => {
            handle.width(element.clientWidth).height(element.clientHeight);
          });
    observer?.observe(element);

    return () => {
      observer?.disconnect();
      handle._destructor();
      handleRef.current = undefined;
    };
  }, []);

  // The colours follow the theme (FR-35): read the variables again whenever the theme changes.
  useEffect(() => {
    const apply = (): void => {
      const style = getComputedStyle(document.documentElement);
      const line = style.getPropertyValue('--line').trim() || LINE_COLOR;
      const accent = style.getPropertyValue('--accent').trim() || ACCENT_COLOR;
      const text = style.getPropertyValue('--text').trim();
      textColorRef.current = text === '' ? TEXT_COLOR : text;
      handleRef.current?.linkColor((link) =>
        (link as PaintedLink).kind === 'marriage' ? accent : line,
      );
    };
    apply();
    return themeStore.subscribe(apply);
  }, []);

  useEffect(() => {
    handleRef.current?.graphData({
      nodes: data.nodes.map((node) => ({ ...node })),
      links: data.links.map((link) => ({ ...link })),
    });
  }, [data]);

  // Moves the camera to the person asked for, from the side and a little above the sphere (FR-44).
  useEffect(() => {
    if (!focus) return;
    const handle = handleRef.current;
    if (!handle) return;
    const snapshot = handle.graphData() as Partial<GraphSnapshot> | undefined;
    const node = snapshot?.nodes?.find((candidate) => candidate.id === focus.id);
    if (!node) return;
    const target: Vec3 = { x: node.x ?? 0, y: node.y ?? 0, z: node.z ?? 0 };
    handle.cameraPosition(
      { x: target.x, y: target.y, z: target.z + FOCUS_DISTANCE },
      target,
      FOCUS_MS,
    );
  }, [focus]);

  /**
   * Saves what is on the canvas as a PNG (FR-22, OQ-30). A WebGL canvas is cleared once a frame is
   * shown, so the scene is drawn again right before the canvas is read, in the same task (R-G10).
   * The canvas is the only thing in the file.
   */
  const exportPng = (): void => {
    const handle = handleRef.current;
    if (!handle) return;
    const renderer = handle.renderer();
    renderer.render(handle.scene(), handle.camera());
    renderer.domElement.toBlob((blob) => {
      if (blob) downloadBlob('family-graph.png', blob);
    }, 'image/png');
  };

  return (
    <>
      <div
        ref={containerRef}
        role="img"
        aria-label={label}
        style={{ width: '100%', height: '100%' }}
      />
      <button
        type="button"
        className="button"
        onClick={exportPng}
        style={{ position: 'absolute', top: 4, right: 4, zIndex: 2 }}
      >
        {exportLabel}
      </button>
    </>
  );
}
