import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from 'framer-motion';
import { AnimatedCounter, AnimatedProgress, FadeSwap, pathlyEase } from './motion';
import {
  ArrowLeft, ArrowRight, Award, Bell, BookOpen, CalendarDays, ClipboardCheck,
  Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock3, Compass,
  Flame, Lightbulb, LoaderCircle, LockKeyhole, MessageCircle, MoreHorizontal,
  Pencil, Plus, RefreshCw, Route as RouteIcon, Search, Send, Sparkles, Target, Trash2,
  X, ChartNoAxesCombined, CircleHelp, CircleCheckBig, Bookmark, BookmarkCheck,
  Mic, Paperclip, AlertTriangle, FileText, UploadCloud
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ApiError, api, post, put } from './api';
import { useAppUser } from './App';
import { WindingRoadmap } from './WindingRoadmap';
import CareerRoleSuggestions from './CareerRoleSuggestions';

type Topic = {
  id: string;
  title: string;
  introduction: string;
  explanation: string;
  objectives: string[];
  subtopics: Array<{ id?: string; title: string; explanation: string; estimatedMinutes?: number }>;
  examples: string[];
  applications?: string[];
  resources?: Array<{ title: string; type: string; url?: string; note?: string }>;
  exercises: string[];
  completionCriteria: string[];
  estimatedMinutes: number;
};
type Module = { id: string; name: string; description: string; objectives: string[]; estimatedHours: number; topics: Topic[] };
type Phase = { id: string; name: string; purpose: string; milestone: string; estimatedHours: number; modules: Module[] };
type Roadmap = {
  _id: string;
  title: string;
  goal: string;
  level: string;
  targetWeeks: number;
  targetOutcome: string;
  learningStrategy: string;
  assumptions: string[];
  phases: Phase[];
  progress?: number;
  topicCount?: number;
  completedTopics?: number;
  moduleCount?: number;
  phaseCount?: number;
  courseId?: string;
  updatedAt?: string;
};
type Course = {
  _id: string;
  title: string;
  description: string;
  roadmapId?: string;
  targetWeeks?: number;
  topicCount?: number;
  completedTopics?: number;
  progress?: number;
  phases?: Phase[];
};
type Message = { id?: string; requestId?: string; role: 'assistant' | 'user'; text: string; createdAt: string; clientId?: string; replyToId?: string };
type Conversation = {
  _id: string;
  title: string;
  kind: string;
  contextId?: string;
  interviewState?: string;
  answers: Record<string, any>;
  roadmapDraft?: (Omit<Roadmap, '_id'> & { _id?: string; requestedTargetWeeks?: number; totalEstimatedHours?: number }) | null;
  messages: Message[];
  updatedAt: string;
};
type ScheduleItem = {
  _id: string;
  course: string;
  roadmap: string;
  topicId: string;
  topicTitle: string;
  courseTitle: string;
  startsAt: string;
  endsAt: string;
  status: string;
};

function applyTheme(theme: string) {
  const resolved = theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : theme;
  document.documentElement.dataset.theme = resolved;
}

function useRemote<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    let timedOut = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 12_000);
    setLoading(true);
    setError('');
    api<T>(path, { signal: controller.signal }).then((value) => { if (active) setData(value); })
      .catch((reason) => {
        if (active) setError(timedOut
          ? 'This request timed out after 12 seconds. Check your connection and try again.'
          : reason instanceof Error ? reason.message : 'Could not load this page.');
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [path, version]);
  return { data, loading, error, reload, setData };
}

function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description?: string; actions?: ReactNode }) {
  return <motion.div className="page-heading" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: pathlyEase }}><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-heading-actions">{actions}</div>}</motion.div>;
}

function InlineError({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return <div className="inline-error" role="alert"><CircleHelp size={17} /><span>{error}</span>{onRetry && <button className="text-button" onClick={onRetry}>Try again</button>}</div>;
}

function LoadingPanel({ text = 'Loading your learning…' }: { text?: string }) {
  return <div className="loading-panel" role="status" aria-live="polite"><LoaderCircle className="spin" size={20} />{text}</div>;
}

function EmptyState({ icon: Icon = Compass, title, description, action }: { icon?: typeof Compass; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} /></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

function ProgressBar({ value }: { value: number }) {
  return <AnimatedProgress value={value} />;
}

function getPhaseCompletion(phase: Phase, completedTopicIds: string[]) {
  const topics = phase.modules.flatMap((module) => module.topics);
  const completed = topics.filter((topic) => completedTopicIds.includes(topic.id)).length;
  return { completed, total: topics.length, complete: topics.length > 0 && completed === topics.length };
}

function updateJourneyReveal(container: HTMLDivElement, progress: number) {
  container.querySelectorAll<HTMLElement | SVGPathElement>('[data-route-reveal]').forEach((element) => {
    if (element.dataset.routeReveal === 'branch') {
      const start = Number(element.dataset.revealStart);
      const end = Number(element.dataset.revealEnd);
      const amount = end <= start
        ? progress >= end ? 1 : 0
        : Math.min(1, Math.max(0, (progress - start) / (end - start)));
      element.style.strokeDashoffset = String(1 - amount);
      element.style.opacity = amount > 0 ? '1' : '0';
      element.style.visibility = amount > 0 ? 'visible' : 'hidden';
      return;
    }
    const visible = progress >= Number(element.dataset.revealAt);
    element.style.opacity = visible ? '1' : '0';
    element.style.visibility = visible ? 'visible' : 'hidden';
  });
}

export function RoadmapRouteMap({ phases, completedTopicIds = [], progress, animateOnMount = false, activePhaseId, onSelectPhase }: {
  phases: Phase[];
  completedTopicIds?: string[];
  progress: number;
  animateOnMount?: boolean;
  activePhaseId?: string;
  onSelectPhase?: (phase: Phase) => void;
}) {
  const reduceMotion = useReducedMotion();
  const routeRef = useRef<SVGPathElement>(null);
  const routeLength = useRef(0);
  const [nodes, setNodes] = useState<Array<{ x: number; y: number }>>([]);
  const [mobile, setMobile] = useState(false);
  const phaseProgress = useMotionValue(animateOnMount ? 0 : Math.min(1, Math.max(0, progress / 100)));
  const headX = useMotionValue(44);
  const headY = useMotionValue(100);
  const segments = Math.max(2, Math.min(8, phases.length + 1));
  const mobileHeight = Math.max(120, phases.length * 72);
  const routeWidth = Math.max(1000, phases.length * 140);
  const route = useMemo(() => {
    if (mobile) {
      if (phases.length < 2) return 'M 170 30 C 170 42, 170 58, 170 78';
      let path = 'M 90 30';
      for (let index = 1; index < phases.length; index += 1) {
        const fromX = index === 1 ? 90 : (index - 1) % 2 ? 250 : 90;
        const toX = index % 2 ? 250 : 90;
        const fromY = 30 + (index - 1) * 72;
        const toY = 30 + index * 72;
        path += ` C ${fromX} ${fromY + 24}, ${toX} ${toY - 24}, ${toX} ${toY}`;
      }
      return path;
    }
    const startX = 44;
    const endX = routeWidth - 44;
    const step = (endX - startX) / segments;
    let d = `M ${startX} 100`;
    for (let index = 1; index <= segments; index += 1) {
      const previousY = index === 1 ? 100 : (index - 1) % 2 ? 42 : 158;
      const nextY = index % 2 ? 42 : 158;
      const start = startX + step * (index - 1);
      const end = startX + step * index;
      d += ` C ${start + step * .42} ${previousY}, ${end - step * .42} ${nextY}, ${end} ${nextY}`;
    }
    return d;
  }, [mobile, phases.length, routeWidth, segments]);
  const safeProgress = Math.min(100, Math.max(0, progress)) / 100;

  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px)');
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useMotionValueEvent(phaseProgress, 'change', (value) => {
    const path = routeRef.current;
    if (!path || !routeLength.current) return;
    const point = path.getPointAtLength(Math.min(1, Math.max(0, value)) * routeLength.current);
    headX.set(point.x);
    headY.set(point.y);
  });

  useEffect(() => {
    const path = routeRef.current;
    if (!path) return;
    routeLength.current = path.getTotalLength();
    const count = phases.length;
    setNodes(phases.map((_, index) => {
      const fraction = count === 1 ? .5 : index / (count - 1);
      const point = path.getPointAtLength(routeLength.current * fraction);
      return { x: point.x, y: point.y };
    }));
    const point = path.getPointAtLength(phaseProgress.get() * routeLength.current);
    headX.set(point.x);
    headY.set(point.y);
  }, [phases, route, phaseProgress, headX, headY]);

  useEffect(() => {
    if (!animateOnMount) {
      phaseProgress.set(safeProgress);
      return;
    }
    phaseProgress.set(0);
    if (reduceMotion) {
      phaseProgress.set(1);
      return;
    }
    const controls = animate(phaseProgress, 1, { duration: Math.max(2, Math.min(4, phases.length * .48)), ease: 'easeInOut' });
    return () => controls.stop();
  }, [animateOnMount, phases.length, phaseProgress, reduceMotion, safeProgress]);

  return <div className={`roadmap-route-map ${mobile ? 'route-map-mobile' : ''} ${animateOnMount ? 'route-map-animating' : ''}`}>
    <div className="route-map-svg-scroll"><svg style={{ width: mobile ? '100%' : `${routeWidth}px` }} viewBox={mobile ? `0 0 340 ${mobileHeight}` : `0 0 ${routeWidth} 200`} role="img" aria-label={`Learning route with ${phases.length} phases`}>
      <path d={route} className="route-map-track" />
      <motion.path ref={routeRef} d={route} className="route-map-progress" style={{ pathLength: phaseProgress }} />
      {nodes.map((point, index) => {
        const phase = phases[index];
        const topics = phase.modules.flatMap((module) => module.topics);
        const done = topics.filter((topic) => completedTopicIds.includes(topic.id)).length;
        const isComplete = topics.length > 0 && done === topics.length;
        return <g className={`route-map-node ${isComplete ? 'route-node-complete' : ''}`} key={phase.id} transform={`translate(${point.x} ${point.y})`}>
          <circle r="13" />
          <text y="3.5">{isComplete ? '✓' : String(index + 1).padStart(2, '0')}</text>
        </g>;
      })}
      <motion.circle className="route-map-head" r="7" cx={headX} cy={headY} />
    </svg></div>
    <div className="route-phase-list" aria-label="Roadmap phases">
      {phases.map((phase, index) => {
        const topics = phase.modules.flatMap((module) => module.topics);
        const done = topics.filter((topic) => completedTopicIds.includes(topic.id)).length;
        const status = topics.length > 0 && done === topics.length ? 'Complete' : done ? 'In progress' : 'Not started';
        return <button type="button" className={`route-phase-chip ${done === topics.length && topics.length ? 'complete' : ''} ${activePhaseId === phase.id ? 'active' : ''}`} key={phase.id} onClick={() => onSelectPhase?.(phase)} disabled={!onSelectPhase}>
          <span>{String(index + 1).padStart(2, '0')}</span><b>{phase.name}</b><small>{phase.estimatedHours}h · {phase.modules.length} modules · {status} · {done}/{topics.length} topics</small>
        </button>;
      })}
    </div>
  </div>;
}

const ROADMAP_JOURNEY_INTRO_DELAY = 800;
const getJourneyAnimationDuration = (phaseCount: number) => phaseCount ? Math.max(1.6, Math.min(5, phaseCount * .55)) : 0;

function RoadmapJourney({ phases, completedTopicIds, progress, onSelectPhase, activePhaseId, collapsedPhases, onTogglePhase, animateOnMount = false, animationDelay = 0, onActivePhaseChange, onTopicSelect }: {
  phases: Phase[];
  completedTopicIds: string[];
  progress: number;
  activePhaseId: string;
  collapsedPhases: string[];
  onSelectPhase: (phase: Phase) => void;
  onTogglePhase: (phaseId: string) => void;
  animateOnMount?: boolean;
  animationDelay?: number;
  onActivePhaseChange?: (phaseIndex: number) => void;
  onTopicSelect?: (topicId: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const routeRef = useRef<SVGPathElement>(null);
  const segmentRefs = useRef(new Map<number, SVGPathElement>());
  const phaseRefs = useRef(new Map<string, HTMLElement>());
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const moduleRefs = useRef(new Map<string, HTMLElement>());
  const topicRefs = useRef(new Map<string, HTMLElement>());
  const routeLength = useRef(0);
  const [animationStarted, setAnimationStarted] = useState(!animateOnMount || animationDelay <= 0);
  const animationStartedRef = useRef(!animateOnMount || animationDelay <= 0);
  const phaseStopsRef = useRef<number[]>([]);
  const announcedPhaseRef = useRef(-1);
  const onActivePhaseChangeRef = useRef(onActivePhaseChange);
  onActivePhaseChangeRef.current = onActivePhaseChange;
  const [geometry, setGeometry] = useState<{ width: number; height: number; route: string; routeSegments: string[]; branches: Array<{ id: string; d: string; phaseIndex: number; topic: boolean; itemIndex: number; complete: boolean }> }>({ width: 0, height: 0, route: '', routeSegments: [], branches: [] });
  const [phaseStops, setPhaseStops] = useState<number[]>([]);
  const animateReveals = animateOnMount && !reduceMotion;
  const hideUntilStart = animateOnMount && !animationStarted;
  const phaseProgress = useMotionValue(animateOnMount ? (reduceMotion ? 1 : 0) : Math.min(1, Math.max(0, progress / 100)));
  const headX = useMotionValue(0);
  const headY = useMotionValue(0);
  const trailParticles = [
    { offset: 18, radius: 3.5, x: useMotionValue(0), y: useMotionValue(0), opacity: useMotionValue(0) },
    { offset: 36, radius: 2.8, x: useMotionValue(0), y: useMotionValue(0), opacity: useMotionValue(0) },
    { offset: 54, radius: 2.1, x: useMotionValue(0), y: useMotionValue(0), opacity: useMotionValue(0) }
  ];
  const phaseItemCounts = phases.map((phase) => phase.modules.reduce((count, module) => count + 1 + module.topics.length, 0));

  const announceActivePhase = (value: number) => {
    const stops = phaseStopsRef.current;
    if (!animationStartedRef.current || !phases.length || stops.length !== phases.length) return;
    let activeIndex = 0;
    for (let index = 1; index < stops.length; index += 1) {
      if (value < stops[index]) break;
      activeIndex = index;
    }
    if (announcedPhaseRef.current !== activeIndex) {
      announcedPhaseRef.current = activeIndex;
      onActivePhaseChangeRef.current?.(activeIndex);
    }
  };

  const getItemWindow = (phaseIndex: number, itemIndex: number) => {
    const start = phaseStops.length === phases.length ? phaseStops[phaseIndex] : 1;
    const end = phaseStops.length === phases.length ? phaseStops[phaseIndex + 1] ?? 1 : 1;
    const count = phaseItemCounts[phaseIndex] ?? 0;
    return count
      ? { start: start + (end - start) * itemIndex / count, end: start + (end - start) * (itemIndex + 1) / count }
      : { start, end };
  };

  const syncHead = (value: number) => {
    const path = routeRef.current;
    if (!path || !routeLength.current) return;
    const distance = Math.min(1, Math.max(0, value)) * routeLength.current;
    const point = path.getPointAtLength(distance);
    headX.set(point.x);
    headY.set(point.y);
    trailParticles.forEach((particle) => {
      const particleDistance = Math.max(0, distance - particle.offset);
      const particlePoint = path.getPointAtLength(particleDistance);
      particle.x.set(particlePoint.x);
      particle.y.set(particlePoint.y);
      particle.opacity.set(distance > particle.offset ? 1 : 0);
    });
  };

  useMotionValueEvent(phaseProgress, 'change', (value) => {
    syncHead(value);
    if (animateReveals && containerRef.current) updateJourneyReveal(containerRef.current, value);
    announceActivePhase(value);
  });

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const draw = () => {
      const bounds = container.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const pointAt = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2 - bounds.left,
          y: rect.top + rect.height / 2 - bounds.top
        };
      };
      const phasePoints = phases.map((phase) => {
        const node = phaseRefs.current.get(phase.id);
        return node ? pointAt(node) : null;
      });
      const points = phasePoints.filter((point): point is { x: number; y: number } => point !== null);
      if (!points.length) return;
      let route = `M ${points[0].x} ${points[0].y}`;
      const routeSegments: string[] = [];
      if (points.length === 1) {
        const tail = `M ${points[0].x} ${points[0].y} C ${points[0].x + 24} ${points[0].y + 10}, ${points[0].x + 24} ${points[0].y + 30}, ${points[0].x} ${points[0].y + 48}`;
        route += tail.slice(tail.indexOf(' C'));
        routeSegments.push(tail);
      }
      for (let index = 1; index < points.length; index += 1) {
        const from = points[index - 1];
        const to = points[index];
        const bend = Math.max(24, Math.min(96, Math.abs(to.y - from.y) * .28));
        const direction = index % 2 ? 1 : -1;
        const segment = `M ${from.x} ${from.y} C ${from.x + bend * direction} ${from.y + (to.y - from.y) * .35}, ${to.x - bend * direction} ${from.y + (to.y - from.y) * .65}, ${to.x} ${to.y}`;
        route += segment.slice(segment.indexOf(' C'));
        routeSegments.push(segment);
      }
      if (points.length > 1) {
        const last = points[points.length - 1];
        const tail = `M ${last.x} ${last.y} C ${last.x + 24} ${last.y + 12}, ${last.x + 24} ${last.y + 34}, ${last.x} ${last.y + 48}`;
        route += tail.slice(tail.indexOf(' C'));
        routeSegments.push(tail);
      }
      const branches: Array<{ id: string; d: string; phaseIndex: number; topic: boolean; itemIndex: number; complete: boolean }> = [];
      phases.forEach((phase, phaseIndex) => {
        const from = phasePoints[phaseIndex];
        if (!from) return;
        let itemIndex = 0;
        phase.modules.forEach((module) => {
          const moduleElement = moduleRefs.current.get(module.id);
          if (!moduleElement) return;
          const moduleRect = moduleElement.getBoundingClientRect();
          const to = { x: moduleRect.left - bounds.left, y: moduleRect.top + Math.min(26, moduleRect.height / 2) - bounds.top };
          const direction = to.x >= from.x ? 1 : -1;
          const bend = Math.max(22, Math.abs(to.x - from.x) * .38);
          branches.push({ id: `module-${module.id}`, d: `M ${from.x} ${from.y} C ${from.x + bend * direction} ${from.y}, ${to.x - bend * .35 * direction} ${to.y}, ${to.x} ${to.y}`, phaseIndex, topic: false, itemIndex: itemIndex++, complete: module.topics.length > 0 && module.topics.every((topic) => completedTopicIds.includes(topic.id)) });
          module.topics.forEach((topic) => {
            const topicElement = topicRefs.current.get(topic.id);
            if (!topicElement) return;
            const topicRect = topicElement.getBoundingClientRect();
            const topicPoint = { x: topicRect.left - bounds.left, y: topicRect.top + topicRect.height / 2 - bounds.top };
            const source = { x: moduleRect.left - bounds.left + Math.min(22, moduleRect.width * .1), y: moduleRect.bottom - bounds.top - 15 };
            branches.push({ id: `topic-${topic.id}`, d: `M ${source.x} ${source.y} C ${source.x + 14} ${source.y + 12}, ${topicPoint.x - 18} ${topicPoint.y}, ${topicPoint.x} ${topicPoint.y}`, phaseIndex, topic: true, itemIndex: itemIndex++, complete: completedTopicIds.includes(topic.id) });
          });
        });
      });
      setGeometry((current) => current.width === bounds.width && current.height === bounds.height && current.route === route && current.branches.length === branches.length && current.branches.every((branch, index) => branch.d === branches[index]?.d && branch.complete === branches[index]?.complete)
        ? current
        : { width: bounds.width, height: bounds.height, route, routeSegments, branches });
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [phases, collapsedPhases, completedTopicIds]);

  useLayoutEffect(() => {
    if (!geometry.route || !routeRef.current) return;
    routeLength.current = routeRef.current.getTotalLength();
    let distance = 0;
    const stops = [0];
    for (let index = 0; index < phases.length - 1; index += 1) {
      distance += segmentRefs.current.get(index)?.getTotalLength() ?? 0;
      stops.push(distance / routeLength.current);
    }
    phaseStopsRef.current = stops;
    setPhaseStops(stops);
    announceActivePhase(phaseProgress.get());
  }, [geometry.route, geometry.routeSegments, phases.length]);

  useLayoutEffect(() => {
    if (!geometry.route || !routeRef.current) return;
    routeLength.current = routeRef.current.getTotalLength();
    syncHead(phaseProgress.get());
    if (animateReveals && containerRef.current) updateJourneyReveal(containerRef.current, phaseProgress.get());
    announceActivePhase(phaseProgress.get());
  }, [animateReveals, geometry.route, phaseProgress, phaseStops]);

  useEffect(() => {
    if (!animateOnMount) {
      setAnimationStarted(true);
      animationStartedRef.current = true;
      phaseProgress.set(Math.min(1, Math.max(0, progress / 100)));
      return;
    }
    if (reduceMotion) {
      phaseProgress.set(1);
      const startStaticReveal = () => {
        setAnimationStarted(true);
        animationStartedRef.current = true;
        announceActivePhase(1);
      };
      const delay = Math.max(0, animationDelay);
      const timer = delay ? window.setTimeout(startStaticReveal, delay) : undefined;
      if (timer === undefined) startStaticReveal();
      return () => {
        if (timer !== undefined) window.clearTimeout(timer);
      };
    }
    setAnimationStarted(false);
    animationStartedRef.current = false;
    announcedPhaseRef.current = -1;
    phaseProgress.set(0);
    let stopAnimation: (() => void) | undefined;
    const startAnimation = () => {
      setAnimationStarted(true);
      animationStartedRef.current = true;
      announceActivePhase(phaseProgress.get());
      const controls = animate(phaseProgress, 1, { duration: getJourneyAnimationDuration(phases.length), ease: 'easeInOut' });
      stopAnimation = () => controls.stop();
    };
    const delay = Math.max(0, animationDelay);
    const timer = delay ? window.setTimeout(startAnimation, delay) : undefined;
    if (timer === undefined) startAnimation();
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      stopAnimation?.();
    };
  }, [animateOnMount, animationDelay, phases.length, phaseProgress, progress, reduceMotion]);

  return <div ref={containerRef} className={`roadmap-journey ${animateOnMount ? 'journey-revealing' : ''} ${animateOnMount && !animationStarted ? 'journey-starting' : ''}`} aria-label={`Roadmap containing ${phases.length} phases`}>
    <svg className="journey-route-layer" width={geometry.width} height={geometry.height} viewBox={`0 0 ${geometry.width} ${geometry.height}`} aria-hidden="true">
      {geometry.routeSegments.map((segment, index) => <path key={`measure-${index}`} ref={(node) => { if (node) segmentRefs.current.set(index, node); else segmentRefs.current.delete(index); }} d={segment} className="journey-route-measure" />)}
      {geometry.branches.map((branch) => {
        const reveal = getItemWindow(branch.phaseIndex, branch.itemIndex);
        return <path key={branch.id} d={branch.d} pathLength={1} className={`journey-branch ${branch.topic ? 'journey-topic-branch' : ''} ${branch.complete ? 'journey-branch-complete' : ''}`} data-route-reveal={animateOnMount ? 'branch' : undefined} data-reveal-start={reveal.start} data-reveal-end={reveal.end} style={{ opacity: hideUntilStart ? 0 : 1, visibility: hideUntilStart ? 'hidden' : 'visible', strokeDasharray: 1, strokeDashoffset: animateReveals ? 1 : 0 }} />;
      })}
      {geometry.route && <><path d={geometry.route} className="journey-route-track" /><path d={geometry.route} className="journey-route-lane" /><motion.path ref={routeRef} d={geometry.route} className="journey-route-progress" style={{ pathLength: phaseProgress }} />{trailParticles.map((particle, index) => <motion.circle key={index} className="journey-route-particle" r={particle.radius} cx={particle.x} cy={particle.y} style={{ opacity: particle.opacity }} />)}<motion.circle className="journey-route-head" r="8" cx={headX} cy={headY} /></>}
    </svg>
    {phases.map((phase, index) => {
      const topics = phase.modules.flatMap((module) => module.topics);
      const completed = topics.filter((topic) => completedTopicIds.includes(topic.id)).length;
      const complete = topics.length > 0 && completed === topics.length;
      const collapsed = collapsedPhases.includes(phase.id);
      const status = complete ? 'Complete' : completed ? 'In progress' : 'Not started';
      const phaseStop = phaseStops.length === phases.length ? phaseStops[index] : 1;
      return <section className={`journey-phase ${activePhaseId === phase.id ? 'journey-phase-active' : ''}`} key={phase.id} id={`phase-${phase.id}`} ref={(node) => { if (node) sectionRefs.current.set(phase.id, node); else sectionRefs.current.delete(phase.id); }} data-route-reveal={animateOnMount ? 'content' : undefined} data-reveal-at={phaseStop} style={{ opacity: hideUntilStart ? 0 : 1, visibility: hideUntilStart ? 'hidden' : 'visible' }}>
        <div className="journey-phase-copy">
          <button type="button" className={`journey-node ${complete ? 'journey-node-complete' : ''}`} ref={(node) => { if (node) phaseRefs.current.set(phase.id, node); else phaseRefs.current.delete(phase.id); }} onClick={() => { onSelectPhase(phase); window.requestAnimationFrame(() => sectionRefs.current.get(phase.id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })); }} aria-label={`Select phase ${index + 1}, ${phase.name}, ${phase.estimatedHours} hours, ${phase.modules.length} modules, ${status}`}>
            {complete ? <Check size={18} /> : String(index + 1).padStart(2, '0')}
          </button>
          <div className="journey-phase-heading"><span className="phase-kicker">PHASE {String(index + 1).padStart(2, '0')}</span><h3>{phase.name}</h3><p>{phase.purpose}</p></div>
          <div className="journey-phase-summary"><span>{phase.estimatedHours} hours</span><span>{phase.modules.length} modules</span><span>{status}</span><span>{completed}/{topics.length} topics</span></div>
          <div className="phase-milestone"><Target size={14} /> {phase.milestone}</div>
          <div className="phase-progress"><ProgressBar value={topics.length ? completed / topics.length * 100 : 0} /><span>{completed}/{topics.length} topics</span></div>
          <button type="button" className="phase-toggle" aria-expanded={!collapsed} onClick={() => onTogglePhase(phase.id)}>{collapsed ? 'Show modules' : 'Hide modules'} <ChevronDown size={13} /></button>
        </div>
        {!collapsed && <div className="journey-module-list">{phase.modules.map((module, moduleIndex) => {
          const moduleCompleted = module.topics.filter((topic) => completedTopicIds.includes(topic.id)).length;
          const moduleComplete = module.topics.length > 0 && moduleCompleted === module.topics.length;
          const itemIndex = phase.modules.slice(0, moduleIndex).reduce((count, item) => count + 1 + item.topics.length, 0);
          const moduleReveal = getItemWindow(index, itemIndex);
          return <article className={`module-strip journey-module ${moduleComplete ? 'module-complete' : ''}`} key={module.id} ref={(node) => { if (node) moduleRefs.current.set(module.id, node); else moduleRefs.current.delete(module.id); }} data-route-reveal={animateOnMount ? 'content' : undefined} data-reveal-at={moduleReveal.end} style={{ opacity: hideUntilStart ? 0 : 1, visibility: hideUntilStart ? 'hidden' : 'visible' }}>
            <div className="module-strip-index">{moduleComplete ? <Check size={13} /> : String(moduleIndex + 1).padStart(2, '0')}</div>
            <div className="module-strip-content"><span className="module-subtitle">{module.estimatedHours} HOURS · {moduleCompleted}/{module.topics.length} TOPICS COMPLETE</span><b>{module.name}</b><p>{module.description}</p><div className="module-completion"><ProgressBar value={module.topics.length ? moduleCompleted / module.topics.length * 100 : 0} /><small>{module.topics.length ? Math.round(moduleCompleted / module.topics.length * 100) : 0}%</small></div>
              <div className="topic-chips">{module.topics.map((topic) => {
                const done = completedTopicIds.includes(topic.id);
                const label = <>{done && <Check size={10} />}{topic.title}</>;
                const className = `topic-chip ${done ? 'completed' : ''}`;
                const topicReveal = getItemWindow(index, itemIndex + 1 + module.topics.indexOf(topic));
                return onTopicSelect
                  ? <button type="button" key={topic.id} ref={(node) => { if (node) topicRefs.current.set(topic.id, node); else topicRefs.current.delete(topic.id); }} className={className} data-route-reveal={animateOnMount ? 'content' : undefined} data-reveal-at={topicReveal.end} style={{ opacity: hideUntilStart ? 0 : 1, visibility: hideUntilStart ? 'hidden' : 'visible' }} onClick={() => onTopicSelect(topic.id)}>{label}</button>
                  : <span key={topic.id} ref={(node) => { if (node) topicRefs.current.set(topic.id, node); else topicRefs.current.delete(topic.id); }} className={className} data-route-reveal={animateOnMount ? 'content' : undefined} data-reveal-at={topicReveal.end} style={{ opacity: hideUntilStart ? 0 : 1, visibility: hideUntilStart ? 'hidden' : 'visible' }}>{label}</span>;
              })}</div>
            </div>
          </article>;
        })}</div>}
      </section>;
    })}
    <div className={`roadmap-finish ${progress >= 100 ? 'roadmap-finish-complete' : ''}`} style={{ opacity: hideUntilStart ? 0 : 1, visibility: hideUntilStart ? 'hidden' : 'visible' }}><Sparkles size={20} /><span>{progress >= 100 ? 'YOU COMPLETED THIS LEARNING PATH.' : 'THE WORK YOU PUT IN BECOMES PART OF YOUR STORY.'}</span></div>
  </div>;
}

function StatusPill({ children, color = 'lavender' }: { children: ReactNode; color?: string }) {
  return <span className={`status-pill pill-${color}`}><i />{children}</span>;
}

function MetricTile({ label, value, detail, icon: Icon, tone }: { label: string; value: string | number; detail: string; icon: typeof Target; tone: string }) {
  return <motion.div className={`metric-tile metric-${tone}`} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} whileHover={{ y: -3 }} transition={{ duration: 0.4, ease: pathlyEase }}><div className="metric-top"><span>{label}</span><i><Icon size={16} /></i></div><b><AnimatedCounter value={value} /></b><small>{detail}</small></motion.div>;
}

export function OverviewPage() {
  const user = useAppUser();
  const courses = useRemote<{ courses: Course[] }>('/courses');
  const roadmaps = useRemote<{ roadmaps: Roadmap[] }>('/roadmaps');
  const courseList = courses.data?.courses ?? [];
  const roadmapList = roadmaps.data?.roadmaps ?? [];
  const activeCourse = courseList.find((course) => (course.progress ?? 0) < 100);
  const firstRoadmap = roadmapList[0];
  const firstName = user?.name?.trim().split(' ')[0] || 'there';
  const completedCourses = courseList.filter((course) => (course.progress ?? 0) >= 100).length;
  const averageProgress = courseList.length
    ? Math.round(courseList.reduce((total, course) => total + Math.max(0, Math.min(100, course.progress ?? 0)), 0) / courseList.length)
    : 0;

  return <div className="page-content overview-page simple-overview dashboard-overview">
    <motion.section className="simple-welcome dashboard-welcome" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: pathlyEase }}>
      <div className="dashboard-welcome-copy">
        <span className="eyebrow">YOUR LEARNING SPACE</span>
        <h1>Welcome back, {firstName}.</h1>
        <p>Small steps add up. Pick up where you left off or plan your next move.</p>
        <Link to="/app/chat" className="button button-primary"><Sparkles size={16} /> Create a learning plan <ArrowRight size={15} /></Link>
      </div>
      <div className="welcome-orbit" aria-hidden="true">
        <span className="welcome-orbit-ring ring-one" />
        <span className="welcome-orbit-ring ring-two" />
        <span className="welcome-orbit-core"><Compass size={34} /></span>
        <span className="welcome-orbit-star star-one">✦</span>
        <span className="welcome-orbit-star star-two">✧</span>
      </div>
    </motion.section>

    {(courses.error || roadmaps.error) && <InlineError error="Some learning details couldn't be loaded." onRetry={() => { courses.reload(); roadmaps.reload(); }} />}

    <section className="dashboard-stats" aria-label="Learning summary">
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-violet"><BookOpen size={19} /></span>
        <div><small>Courses</small><strong>{courses.loading && !courses.data ? '—' : courseList.length}</strong><span>In your library</span></div>
      </article>
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-blue"><RouteIcon size={19} /></span>
        <div><small>Roadmaps</small><strong>{roadmaps.loading && !roadmaps.data ? '—' : roadmapList.length}</strong><span>Your learning plans</span></div>
      </article>
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-green"><CheckCircle2 size={19} /></span>
        <div><small>Completed courses</small><strong>{courses.loading && !courses.data ? '—' : completedCourses}</strong><span>Goals reached</span></div>
      </article>
      <article className="dashboard-stat-card">
        <span className="dashboard-stat-icon stat-amber"><ChartNoAxesCombined size={19} /></span>
        <div><small>Average progress</small><strong>{courses.loading && !courses.data ? '—' : `${averageProgress}%`}</strong><span>Across your courses</span></div>
      </article>
    </section>

    <section className="simple-next-step dashboard-next-step">
      <div className="simple-section-heading">
        <div><span className="eyebrow">KEEP YOUR MOMENTUM</span><h2>Your next step</h2></div>
        <Link to="/app/courses" className="dashboard-view-link">View all courses <ArrowRight size={14} /></Link>
      </div>
      {courses.loading && !courses.data ? <LoadingPanel text="Finding your next step…" /> : activeCourse ? <div className="simple-course-card dashboard-course-card">
        <span className="simple-course-icon"><BookOpen size={22} /></span>
        <div className="simple-course-copy">
          <span className="dashboard-card-kicker">CONTINUE LEARNING</span>
          <h3>{activeCourse.title}</h3>
          <p>{activeCourse.description || 'Continue learning at your own pace.'}</p>
          <div className="simple-progress-track"><span style={{ width: `${Math.max(0, Math.min(100, activeCourse.progress ?? 0))}%` }} /></div>
          <small>{activeCourse.progress ?? 0}% completed</small>
        </div>
        <Link to={`/app/courses/${activeCourse._id}`} className="button button-primary">Continue learning <ArrowRight size={15} /></Link>
      </div> : <div className="simple-empty-card dashboard-empty-card">
        <div><h3>{courseList.length ? 'You’ve completed your courses!' : 'Start with one clear goal'}</h3><p>{courseList.length ? 'Explore another course or create a new roadmap to keep building your skills.' : 'Tell PATHLY what career or skill you want to work towards. We’ll help turn it into a manageable plan.'}</p></div>
        <Link to="/app/chat" className="button button-primary">{courseList.length ? 'Create a new plan' : 'Create my plan'} <ArrowRight size={15} /></Link>
      </div>}
    </section>

    <section className="simple-choices dashboard-quick-actions">
      <div className="simple-section-heading"><div><span className="eyebrow">YOUR WORKSPACE</span><h2>Quick actions</h2></div></div>
      <div className="simple-choice-grid">
        <Link to="/app/chat" className="simple-choice-card"><span className="choice-icon choice-purple"><MessageCircle size={20} /></span><span><b>Ask PATHLY</b><small>Get guidance and explore your next career step.</small></span><ArrowRight size={17} /></Link>
        <Link to="/app/roadmaps" className="simple-choice-card"><span className="choice-icon choice-blue"><RouteIcon size={20} /></span><span><b>My roadmaps</b><small>Review your personalized learning plans.</small></span><ArrowRight size={17} /></Link>
        <Link to="/app/courses" className="simple-choice-card"><span className="choice-icon choice-green"><BookOpen size={20} /></span><span><b>My courses</b><small>Open lessons and build practical skills.</small></span><ArrowRight size={17} /></Link>
      </div>
    </section>

    {!roadmaps.loading && firstRoadmap && <div className="dashboard-goal-note"><span className="dashboard-goal-dot" /><span>Currently working towards</span><strong>{firstRoadmap.goal || firstRoadmap.title}</strong><Link to={`/app/roadmaps/${firstRoadmap._id}`}>Open roadmap <ArrowRight size={13} /></Link></div>}
  </div>;
}

export function RoadmapsPage() {
  const { data, loading, error, reload } = useRemote<{ roadmaps: Roadmap[] }>('/roadmaps');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [phaseCompletions, setPhaseCompletions] = useState<Record<string, string[] | null>>({});
  const [phaseCompletionLoading, setPhaseCompletionLoading] = useState(true);
  const filtered = useMemo(() => (data?.roadmaps ?? []).filter((roadmap) => `${roadmap.title} ${roadmap.goal}`.toLowerCase().includes(search.toLowerCase())), [data?.roadmaps, search]);
  useEffect(() => {
    const roadmaps = data?.roadmaps;
    if (!roadmaps) return;
    let active = true;
    setPhaseCompletions({});
    if (!roadmaps.length) {
      setPhaseCompletionLoading(false);
      return () => { active = false; };
    }
    setPhaseCompletionLoading(true);
    void Promise.all(roadmaps.map(async (roadmap) => {
      try {
        const detail = await api<{ completedTopicIds: string[] }>(`/roadmaps/${roadmap._id}`);
        return [roadmap._id, detail.completedTopicIds] as const;
      } catch {
        return [roadmap._id, null] as const;
      }
    })).then((entries) => {
      if (active) setPhaseCompletions(Object.fromEntries(entries));
    }).finally(() => {
      if (active) setPhaseCompletionLoading(false);
    });
    return () => { active = false; };
  }, [data?.roadmaps]);
  const rename = async (id: string) => {
    try { await put(`/roadmaps/${id}`, { title }); setEditing(null); setMessage('Roadmap title updated.'); reload(); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Could not update the title.'); }
  };
  const regenerate = async (id: string) => {
    if (!window.confirm('Regenerate this roadmap from the saved interview? A new version will be saved and old completion history will remain.')) return;
    setMessage('');
    try { await post(`/roadmaps/${id}/regenerate`, {}); setMessage('Your updated roadmap is ready.'); reload(); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Could not regenerate this roadmap.'); }
  };
  const archive = async (id: string) => {
    if (!window.confirm('Archive this roadmap and its linked course? Your completion and test history will be retained.')) return;
    try { await api(`/roadmaps/${id}`, { method: 'DELETE' }); setMessage('Roadmap archived. Your learning history is preserved.'); reload(); }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Could not archive this roadmap.'); }
  };
  return <div className="page-content">
    <PageHeader eyebrow="YOUR LEARNING MAPS" title="Roadmaps" description="Every path you've started, and the next step waiting inside each one." actions={<Link className="button button-primary" to="/app/chat"><Plus size={16} /> Create a roadmap</Link>} />
    <div className="roadmap-toolbar"><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a roadmap or career goal" /></label><span className="toolbar-count">{data?.roadmaps.length ?? 0} {data?.roadmaps.length === 1 ? 'path' : 'paths'}</span></div>
    {message && <div className="toast-message" role="status">{message}<button className="icon-button" onClick={() => setMessage('')} aria-label="Dismiss"><X size={15} /></button></div>}
    {loading && <LoadingPanel text="Gathering your roadmaps | " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && !filtered.length && <EmptyState icon={RouteIcon} title={search ? 'No matching paths.' : 'Your first roadmap begins with a conversation.'} description={search ? 'Try another search to find the learning path you had in mind.' : 'Tell PATHLY about your career goal and current experience. Your roadmap will live here once it is ready.'} action={!search && <Link className="button button-outline" to="/app/chat">Start a roadmap <ArrowRight size={15} /></Link>} />}
    {!loading && !error && filtered.length > 0 && <div className="roadmap-grid">{filtered.map((roadmap, index) => {
      const completedTopicIds = phaseCompletions[roadmap._id];
      const phaseStates = Array.isArray(completedTopicIds) ? roadmap.phases.map((phase) => getPhaseCompletion(phase, completedTopicIds)) : null;
      const nextPhaseIndex = phaseStates?.findIndex((phase) => !phase.complete) ?? -1;
      const phaseCaption = phaseStates
        ? nextPhaseIndex < 0 ? 'All phases complete' : roadmap.phases[nextPhaseIndex]?.name ?? 'Completion status unavailable'
        : phaseCompletionLoading ? 'Checking saved completions · ' : 'Open the roadmap to view saved completion';
      return <motion.article className={`roadmap-card roadmap-card-${index % 3}`} key={roadmap._id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} whileHover={{ y: -5 }} transition={{ delay: index * 0.05, duration: 0.45, ease: pathlyEase }}>
      <div className="roadmap-card-top"><span className="roadmap-kicker"><RouteIcon size={14} /> CAREER ROADMAP</span><span className="roadmap-menu-trigger"><MoreHorizontal size={18} /></span></div>
      {editing === roadmap._id ? <div className="rename-inline"><input value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Roadmap title" /><button className="icon-button" onClick={() => rename(roadmap._id)} aria-label="Save title"><Check size={16} /></button><button className="icon-button" onClick={() => setEditing(null)} aria-label="Cancel"><X size={15} /></button></div> : <Link to={`/app/roadmaps/${roadmap._id}`} className="roadmap-card-title"><h2>{roadmap.title}</h2><ArrowRight size={17} /></Link>}
      <p className="roadmap-career">{roadmap.goal}</p>
      <div className="roadmap-path-graphic"><svg viewBox="0 0 360 86" role="img" aria-label={`${roadmap.phaseCount} phase roadmap path`}><path d="M12 45 C70 45 68 17 115 17 S162 70 210 70 S264 17 310 17 S340 42 348 42" className="roadmap-svg-base" /><path d="M12 45 C70 45 68 17 115 17 S162 70 210 70 S264 17 310 17 S340 42 348 42" className="roadmap-svg-glow" /></svg><div className="roadmap-phase-dots">{roadmap.phases.slice(0, 5).map((phase, i) => {
        const phaseState = phaseStates?.[i];
        const status = phaseState?.complete ? 'Complete' : phaseState?.completed ? 'In progress' : phaseStates ? 'Not started' : 'Saved status pending';
        return <span className={`phase-dot ${phaseState?.complete ? 'phase-done' : phaseState?.completed ? 'phase-in-progress' : ''}`} key={phase.id} title={`${phase.name} · ${status}`}>{phaseState?.complete ? <Check size={10} /> : i + 1}</span>;
      })}</div><div className="roadmap-phase-caption"><span>{phaseStates ? nextPhaseIndex < 0 ? 'ROADMAP STATUS' : 'NEXT INCOMPLETE PHASE' : 'SAVED COMPLETION'}</span><b>{phaseCaption}</b></div></div>
      <div className="roadmap-card-stats"><span><small>LEVEL</small><b>{roadmap.level}</b></span><span><small>TIMEFRAME</small><b>{roadmap.targetWeeks} weeks</b></span><span><small>PHASES</small><b>{roadmap.phaseCount}</b></span><span><small>MODULES</small><b>{roadmap.moduleCount}</b></span></div>
      <div className="roadmap-card-progress"><span>Path progress</span><b>{roadmap.progress}%</b><ProgressBar value={roadmap.progress ?? 0} /><small>{roadmap.completedTopics} of {roadmap.topicCount} topics complete</small></div>
      <div className="roadmap-card-actions"><Link className="button button-outline" to={`/app/roadmaps/${roadmap._id}`}>Explore</Link>{roadmap.courseId ? <Link className="button button-primary" to={`/app/courses/${roadmap.courseId}`}>Continue <ArrowRight size={14} /></Link> : <button className="button button-primary" disabled>Course unavailable</button>}</div>
      <div className="roadmap-card-manage"><button onClick={() => { setEditing(roadmap._id); setTitle(roadmap.title); }}><Pencil size={13} /> Rename</button><button onClick={() => regenerate(roadmap._id)}><RefreshCw size={13} /> Regenerate</button><button onClick={() => archive(roadmap._id)}><Trash2 size={13} /> Archive</button></div>
    </motion.article>;
    })}</div>}
    <div className="page-footnote"><Sparkles size={14} /> Your roadmap is a guide, not a guarantee. Change it as you learn and grow.</div>
  </div>;
}

export function RoadmapDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const remote = useRemote<{ roadmap: Roadmap; courseId: string | null; completedTopicIds: string[]; progress: number }>(`/roadmaps/${id}`);
  const [activePhaseId, setActivePhaseId] = useState('');
  const [collapsedPhases, setCollapsedPhases] = useState<string[]>([]);
  const detail = remote.data;
  const roadmap = detail?.roadmap;
  if (remote.loading) return <div className="page-content"><LoadingPanel text="Opening your saved roadmap | " /></div>;
  if (remote.error) return <div className="page-content"><InlineError error={remote.error} onRetry={remote.reload} /></div>;
  if (!detail || !roadmap) return null;
  const topics = roadmap.phases.flatMap((phase) => phase.modules.flatMap((module) => module.topics));
  const completedIds = detail.completedTopicIds ?? [];
  const completedCount = topics.filter((topic) => completedIds.includes(topic.id)).length;
  const nextTopic = topics.find((topic) => !completedIds.includes(topic.id));
  const firstIncompletePhase = roadmap.phases.find((phase) => phase.modules.some((module) => module.topics.some((topic) => !completedIds.includes(topic.id))));
  const effectiveActivePhaseId = activePhaseId || firstIncompletePhase?.id || roadmap.phases[0]?.id || '';
  const selectPhase = (phase: Phase) => {
    setActivePhaseId(phase.id);
    setCollapsedPhases((items) => items.filter((item) => item !== phase.id));
  };
  return <div className="page-content roadmap-detail-page">
    <button className="back-link" onClick={() => navigate('/app/roadmaps')}><ArrowLeft size={15} /> All roadmaps</button>
    <div className="roadmap-detail-hero"><span className="eyebrow">A PATH MADE FOR YOUR NEXT CHAPTER</span><h1>{roadmap.title}</h1><p>{roadmap.targetOutcome}</p><div className="detail-meta"><StatusPill>{roadmap.level} level</StatusPill><span><Clock3 size={15} /> {roadmap.targetWeeks} weeks</span><span><RouteIcon size={15} /> {roadmap.phases.length} phases</span><span><BookOpen size={15} /> {topics.length} topics</span></div><div className="detail-progress"><span>{detail.progress}% explored</span><ProgressBar value={detail.progress} /></div>{detail.courseId && <Link className="button button-primary" to={`/app/courses/${detail.courseId}`}>Open learning workspace <ArrowRight size={16} /></Link>}</div>
    <div className="roadmap-strategy-panel"><span className="strategy-icon"><Lightbulb size={17} /></span><div><span className="panel-overline">YOUR LEARNING STRATEGY</span><p>{roadmap.learningStrategy}</p></div></div>
    {roadmap.assumptions.length > 0 && <details className="assumptions-panel"><summary>Assumptions to keep in mind <ChevronDown size={15} /></summary><ul>{roadmap.assumptions.map((item) => <li key={item}>{item}</li>)}</ul><small>AI-generated resources and suggested timelines should be reviewed for your needs.</small></details>}
    <div className="roadmap-detail-intro"><div><span className="eyebrow">YOUR LEARNING PATH</span><h2>Built to unfold, one milestone at a time.</h2></div><span>{roadmap.phases.length} phases · {roadmap.phases.reduce((count, phase) => count + phase.modules.length, 0)} modules</span></div>
    <div className="roadmap-journey-toolbar">
      <div className="journey-toolbar-status"><span className="journey-status-dot" /><span>{nextTopic ? 'Your next step is ready' : 'Learning path completed'}</span><small>{completedCount} of {topics.length} topics completed</small></div>
      <div className="journey-toolbar-actions">
        <button type="button" className="button button-outline" onClick={() => setCollapsedPhases([])} disabled={!collapsedPhases.length}>Expand all</button>
        <button type="button" className="button button-outline" onClick={() => setCollapsedPhases(roadmap.phases.map((phase) => phase.id))} disabled={collapsedPhases.length === roadmap.phases.length}>Collapse all</button>
        {nextTopic && detail.courseId && <button type="button" className="button button-primary" onClick={() => navigate(`/app/courses/${detail.courseId}?topic=${encodeURIComponent(nextTopic.id)}`)}>Continue learning <ArrowRight size={14} /></button>}
      </div>
    </div>
    <RoadmapJourney
      phases={roadmap.phases}
      completedTopicIds={detail.completedTopicIds}
      progress={detail.progress}
      activePhaseId={effectiveActivePhaseId}
      collapsedPhases={collapsedPhases}
      onSelectPhase={selectPhase}
      onTogglePhase={(phaseId) => setCollapsedPhases((items) => items.includes(phaseId) ? items.filter((item) => item !== phaseId) : [...items, phaseId])}
      onTopicSelect={(topicId) => detail.courseId && navigate(`/app/courses/${detail.courseId}?topic=${encodeURIComponent(topicId)}`)}
      animateOnMount
      animationDelay={250}
    />
  </div>;
}

export function CoursesPage() {
  const { data, loading, error, reload } = useRemote<{ courses: Course[] }>('/courses');
  const courseList = data?.courses ?? [];
  return <div className="page-content">
    <PageHeader eyebrow="THE WORK YOU'RE DOING" title="Courses" description="The learning spaces connected to your roadmaps. Each course has its own lessons, progress, and tutor." actions={<Link className="button button-primary" to="/app/chat"><Plus size={15} /> Create from a roadmap</Link>} />
    {loading && <LoadingPanel text="Opening your courses · " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && !courseList.length && <EmptyState icon={BookOpen} title="Your courses will find their place here." description="Once you create and save a roadmap, PATHLY creates its linked course automatically." action={<Link to="/app/chat" className="button button-outline">Create a roadmap <ArrowRight size={15} /></Link>} />}
    {!loading && !error && !!courseList.length && <div className="course-grid">{courseList.map((course, index) => <motion.article className={`course-card course-card-${index % 3}`} key={course._id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} whileHover={{ y: -5 }} transition={{ delay: index * 0.06, duration: 0.45, ease: pathlyEase }}><div className="course-card-art"><span className="course-art-chip"><BookOpen size={15} /> YOUR COURSE</span><div className="course-art-path"><i /><i /><i /><i /><span>?</span></div><span className="course-art-no">0{index + 1}</span></div><div className="course-card-body"><div className="course-card-tags"><StatusPill color={course.progress === 100 ? 'mint' : 'lavender'}>{course.progress === 100 ? 'Completed' : 'In progress'}</StatusPill><span><Clock3 size={13} /> {course.targetWeeks ?? ' | '} weeks</span></div><h2>{course.title}</h2><p>{course.description}</p><div className="course-counts"><span><b>{course.phases?.length ?? 0}</b> phases</span><span><b>{course.topicCount ?? 0}</b> topics</span><span><b>{course.completedTopics ?? 0}</b> complete</span></div><div className="course-progress-line"><ProgressBar value={course.progress ?? 0} /><b>{course.progress ?? 0}%</b></div><div className="course-card-actions"><Link to={`/app/courses/${course._id}`} className="button button-outline">Explore course</Link><Link to={`/app/courses/${course._id}`} className="button button-primary">Continue <ArrowRight size={14} /></Link></div></div></motion.article>)}</div>}
  </div>;
}

type TestQuestion = {
  question: string;
  type?: string;
  choices?: string[];
  explanation?: string;
  points?: number;
  answer?: unknown;
};
type TestAssessment = { id: string; title: string; difficulty: string; questions: TestQuestion[]; draftAnswers?: Array<number | string> };
type TestReviewItem = {
  type?: string;
  question: string;
  choices?: string[];
  selectedIndex?: number;
  correctIndex?: number;
  selectedAnswer?: string;
  correctAnswer?: string;
  correct?: boolean | null;
  score?: number | null;
  feedback?: string;
  explanation?: string;
  expectedAnswer?: string;
  suggestion?: string;
};
type TestResult = { attempt: { score: number; correctCount: number; totalQuestions: number; marks?: number }; review: TestReviewItem[] };
type TestHistoryAttempt = {
  _id: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  submittedAt: string;
  assessment?: { title?: string; difficulty?: string } | null;
};
type TestAttemptDetails = {
  attempt: { score: number; correctCount: number; totalQuestions: number; submittedAt: string };
  assessment: { title: string; difficulty: string };
  review: TestReviewItem[];
};

function questionKind(question: TestQuestion) {
  const kind = String(question.type ?? 'mcq').toLowerCase().replace(/[-_ ]/g, '');
  if (kind.includes('truefalse') || kind === 'boolean') return 'truefalse';
  if (kind.includes('short')) return 'short';
  if (kind.includes('code') || kind.includes('program') || kind.includes('math') || kind.includes('response') || kind.includes('open')) return 'written';
  return 'mcq';
}

function TopicTest({ courseId, topic, moduleId, initialAssessment, topicTitle, topicOnly = false, onPassed, onClose }: { courseId?: string; topic?: Topic; moduleId?: string; initialAssessment?: TestAssessment; topicTitle?: string; topicOnly?: boolean; onPassed?: () => Promise<void>; onClose: () => void }) {
  const [difficulty, setDifficulty] = useState('intermediate');
  const [questionCount, setQuestionCount] = useState(5);
  const [testTarget, setTestTarget] = useState('topic');
  const [assessment, setAssessment] = useState<TestAssessment | null>(null);
  const [answers, setAnswers] = useState<Array<number | string>>([]);
  const [result, setResult] = useState<TestResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [legacyNotice, setLegacyNotice] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const generate = async () => {
    if (!topic || !courseId) {
      setError('This test cannot be generated from the current course context.');
      return;
    }
    setLoading(true); setError(''); setLegacyNotice('');
    const [targetType, targetKey] = testTarget.split(':');
    const targetId = targetType === 'topic' ? topic.id
      : targetType === 'module' ? moduleId
      : (topic.subtopics[Number(targetKey)] as any)?.id ?? `${topic.id}:subtopic:${Number(targetKey)}`;
    if (!targetId) { setLoading(false); setError('This part of the course cannot be used as a test target yet.'); return; }
    try {
      let response: { assessment: TestAssessment };
      try {
        response = await post<{ assessment: TestAssessment }>('/tests/generate', {
          courseId, targetType, targetId, difficulty, questionCount
        });
      } catch (reason) {
        if (!(reason instanceof ApiError) || ![400, 404, 422].includes(reason.status)) throw reason;
        if (targetType !== 'topic') throw new Error(`This server cannot create a ${targetType} assessment yet. No test was created.`);
        response = await post<{ assessment: TestAssessment }>('/tests/generate', { courseId, topicId: topic.id, difficulty, questionCount });
        setLegacyNotice('This server is using the current topic-only question format. Mixed answer types will appear when supported.');
      }
      let generatedAssessment = response.assessment;
      try {
        const saved = await api<{ assessment: TestAssessment }>(`/tests/${generatedAssessment.id}`);
        generatedAssessment = saved.assessment;
      } catch {
        setLegacyNotice('The test was created, but saved answers could not be loaded. New answers will still be saved as you go.');
      }
      const questions = generatedAssessment?.questions ?? [];
      if (!generatedAssessment?.id || !questions.length) throw new Error('The server returned an empty assessment. Please try again.');
      setDraftReady(false);
      setAssessment(generatedAssessment);
      setAnswers(questions.map((question, index) => generatedAssessment.draftAnswers?.[index] ?? (questionKind(question) === 'mcq' ? -1 : '')));
      setCurrentQuestion(0);
      setResult(null);
      setDraftReady(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create the test.'); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    if (!initialAssessment) return;
    setAssessment(initialAssessment);
    setAnswers(initialAssessment.questions.map((question) => questionKind(question) === 'mcq' || questionKind(question) === 'truefalse' ? -1 : ''));
    setCurrentQuestion(0);
    setResult(null);
    setDraftReady(true);
    setError('');
  }, [initialAssessment]);
  useEffect(() => {
    if (!assessment || !draftReady || result) return;
    const savedAnswers: Array<number | string> = [];
    for (let index = 0; index < answers.length; index += 1) {
      const answer = answers[index];
      const kind = questionKind(assessment.questions[index]);
      if (answer === '' || ((kind === 'mcq' || kind === 'truefalse') && answer === -1)) break;
      savedAnswers.push(answer);
    }
    if (!savedAnswers.length) return;
    const timeout = window.setTimeout(() => {
      void put<{ saved: boolean }>(`/tests/${assessment.id}/draft`, { answers: savedAnswers })
        .then(() => setError(''))
        .catch((reason) => setError(reason instanceof Error ? `Your latest answer could not be saved: ${reason.message}` : 'Your latest answer could not be saved.'));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [assessment, answers, draftReady, result]);
  const submit = async () => {
    if (!assessment) return;
    const unanswered = answers.findIndex((answer, index) => answer === '' || (questionKind(assessment.questions[index]) === 'mcq' && answer === -1));
    if (unanswered >= 0) {
      setError('Answer each question before submitting. Your saved answers are still here.');
      setCurrentQuestion(unanswered);
      return;
    }
    setLoading(true); setError('');
    try {
      const submittedAnswers = answers.map((answer) => typeof answer === 'number' ? answer : answer.trim());
      const response = await post<TestResult>(`/tests/${assessment.id}/submit`, { answers: submittedAnswers });
      setResult(response);
      if (response.attempt.score >= 90) await onPassed?.();
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not submit the test.'); }
    finally { setLoading(false); }
  };
  const active = assessment?.questions[currentQuestion];
  const displayTitle = assessment?.title ?? topic?.title ?? topicTitle ?? 'Topic assessment';
  const updateAnswer = (value: number | string) => setAnswers((old) => old.map((answer, index) => index === currentQuestion ? value : answer));
  return <motion.div className="test-overlay" role="dialog" aria-modal="true" aria-label={`Test for ${displayTitle}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.div className="test-modal" initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.28, ease: pathlyEase }}>
    <div className="test-modal-top"><div><span className="eyebrow">A MOMENT TO CHECK YOUR UNDERSTANDING</span><h2>{displayTitle}</h2></div><button className="icon-button" aria-label="Close test" onClick={onClose}><X size={18} /></button></div>
    {!assessment && initialAssessment && <LoadingPanel text="Preparing your retake · " />}
    {!assessment && !initialAssessment && <div className="test-config"><p>A short, personalized test built from this part of your course. Correct answers stay hidden until you submit.</p><label>Test scope<select value={testTarget} onChange={(event) => setTestTarget(event.target.value)}><option value="topic">This topic</option>{!topicOnly && moduleId && <option value="module">Entire module</option>}{!topicOnly && topic?.subtopics.map((subtopic, index) => <option key={`${topic.id}-subtopic-${index}`} value={`subtopic:${index}`}>Subtopic: {subtopic.title}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label><label>Questions<select value={questionCount} onChange={(event) => setQuestionCount(Number(event.target.value))}>{[3, 5, 8, 10, 12].map((n) => <option key={n}>{n}</option>)}</select></label><button className="button button-primary" disabled={loading} onClick={generate}>{loading ? 'Preparing your test | ' : 'Generate topic test'} <ArrowRight size={15} /></button></div>}
    {assessment && !result && <div className="test-questions"><div className="test-instructions"><span>{assessment.difficulty} · {assessment.questions.length} questions</span><span>{answers.filter((answer) => answer !== '' && answer !== -1).length} saved</span></div>{legacyNotice && <p className="test-legacy-notice" role="status">{legacyNotice}</p>}
      {active && <><div className="test-question-progress"><span>QUESTION {String(currentQuestion + 1).padStart(2, '0')} / {String(assessment.questions.length).padStart(2, '0')}</span><ProgressBar value={(currentQuestion + 1) / assessment.questions.length * 100} /></div><motion.fieldset className="test-question" key={`${assessment.id}-${currentQuestion}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: pathlyEase }}><legend><b>{String(currentQuestion + 1).padStart(2, '0')}</b>{active.question}</legend>
        {questionKind(active) === 'mcq' && (active.choices ?? []).map((choice, ci) => <label className={answers[currentQuestion] === ci ? 'test-choice selected' : 'test-choice'} key={`${ci}-${choice}`}><input type="radio" name={`question-${currentQuestion}`} checked={answers[currentQuestion] === ci} onChange={() => updateAnswer(ci)} /><span>{String.fromCharCode(65 + ci)}</span>{choice}</label>)}
        {questionKind(active) === 'truefalse' && ['True', 'False'].map((choice, ci) => <label className={answers[currentQuestion] === ci ? 'test-choice selected' : 'test-choice'} key={choice}><input type="radio" name={`question-${currentQuestion}`} checked={answers[currentQuestion] === ci} onChange={() => updateAnswer(ci)} /><span>{ci ? 'F' : 'T'}</span>{choice}</label>)}
        {(questionKind(active) === 'short' || questionKind(active) === 'written') && <label className="test-written-answer"><span>{questionKind(active) === 'short' ? 'Your short answer' : 'Your response'}</span><textarea rows={questionKind(active) === 'short' ? 3 : 6} value={String(answers[currentQuestion] ?? '')} onChange={(event) => updateAnswer(event.target.value)} placeholder={questionKind(active) === 'written' ? 'Show your working or write your code here | ' : 'Write a concise answer | '} /></label>}
      </motion.fieldset><div className="test-question-nav"><button className="button button-outline" disabled={!currentQuestion} onClick={() => setCurrentQuestion((index) => index - 1)}><ArrowLeft size={14} /> Previous</button><span>{answers.filter((answer) => answer !== '' && answer !== -1).length} answered</span>{currentQuestion < assessment.questions.length - 1 ? <button className="button button-outline" onClick={() => setCurrentQuestion((index) => index + 1)}>Next <ArrowRight size={14} /></button> : <button className="button button-primary" onClick={() => void submit()} disabled={loading}>{loading ? 'Checking | ' : 'Submit test'} <Check size={15} /></button>}</div></>}
      <div className="test-question-index" aria-label="Question navigation">{assessment.questions.map((_, index) => <button key={index} className={index === currentQuestion ? 'active' : ''} aria-label={`Go to question ${index + 1}${answers[index] !== '' && answers[index] !== -1 ? ', answered' : ', unanswered'}`} onClick={() => setCurrentQuestion(index)}>{index + 1}</button>)}</div>
    </div>}
    {result && <motion.div className="test-results" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: pathlyEase }}><div className="test-score"><span>YOUR RESULT</span><b><AnimatedCounter value={result.attempt.score} /><small>%</small></b><p>{result.attempt.correctCount} of {result.attempt.totalQuestions} answers correct{result.attempt.marks !== undefined ? ` · ${result.attempt.marks} marks` : ''}</p></div><div className="result-review">{result.review.map((item, index) => <div className={`review-item ${item.correct === undefined ? '' : item.correct ? 'review-correct' : 'review-wrong'}`} key={index}><b>{item.correct === undefined ? <CircleHelp size={15} /> : item.correct ? <CheckCircle2 size={15} /> : <CircleHelp size={15} />} {item.question}</b>{item.choices && item.selectedIndex !== undefined && <p>Your answer: {item.choices[item.selectedIndex]}</p>}{item.expectedAnswer && <p>Expected answer: {item.expectedAnswer}</p>}{item.correct === false && item.choices && item.correctIndex !== undefined && <p>Correct answer: {item.choices[item.correctIndex]}</p>}{item.explanation && <small>{item.explanation}</small>}{item.suggestion && <p className="test-review-suggestion">{item.suggestion}</p>}</div>)}</div><button className="button button-primary" onClick={onClose}>Back to learning <ArrowRight size={15} /></button></motion.div>}
    {error && <InlineError error={error} />}
  </motion.div></motion.div>;
}

export function CoursePage() {
  const { id = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const remote = useRemote<any>(`/courses/${id}`);
  const notesRemote = useRemote<{ notes: Array<{ _id: string; title: string; content: string; moduleTitle: string; topicTitle: string; subtopicTitle?: string; topicId: string; subtopicId?: string }>}>(`/courses/${id}/notes`);
  const [selectedId, setSelectedId] = useState(searchParams.get('topic') ?? '');
  const [expanded, setExpanded] = useState<string[]>([]);
  const [tutorOpen, setTutorOpen] = useState(true);
  const [completeBusy, setCompleteBusy] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [noteTitle, setNoteTitle] = useState('My notes');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [completionTestRequired, setCompletionTestRequired] = useState(false);
  const [toast, setToast] = useState('');
  const [outlineSearch, setOutlineSearch] = useState('');
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [criteriaByTopic, setCriteriaByTopic] = useState<Record<string, string[]>>({});
  const [criteriaBusy, setCriteriaBusy] = useState(false);
  const [lessonContent, setLessonContent] = useState<Record<string, any>>({});
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState('');
  const [expandingOutline, setExpandingOutline] = useState(false);
  const [expandError, setExpandError] = useState('');
  const [expandMessage, setExpandMessage] = useState('');
  const [readingProgress, setReadingProgress] = useState(0);
  const roadmap: Roadmap | undefined = remote.data?.roadmap;
  const course: Course | undefined = remote.data?.course;
  const topics = useMemo(() => roadmap?.phases.flatMap((phase) => phase.modules.flatMap((module) => module.topics)) ?? [], [roadmap]);
  const selectedTopicBase = topics.find((topic) => topic.id === selectedId) ?? topics[0];
  const selectedTopic = selectedTopicBase ? { ...selectedTopicBase, ...(lessonContent[selectedTopicBase.id] ?? {}) } as Topic & Record<string, any> : undefined;
  const completed = remote.data?.completedTopicIds ?? [];
  const bookmarked = remote.data?.bookmarkedTopicIds ?? [];
  const topicTestScore = selectedTopic ? remote.data?.topicTestScores?.[selectedTopic.id] as number | undefined : undefined;
  const topicTestPassed = topicTestScore !== undefined && topicTestScore >= 90;
  useEffect(() => {
    if (remote.data?.topicCriteriaProgress) setCriteriaByTopic(remote.data.topicCriteriaProgress);
  }, [remote.data?.topicCriteriaProgress]);
  useEffect(() => {
    const topicId = searchParams.get('topic');
    if (topicId && topics.some((topic) => topic.id === topicId)) setSelectedId(topicId);
  }, [searchParams, topics]);
  useEffect(() => {
    const updateReadingProgress = () => {
      const root = document.documentElement;
      const scrollable = root.scrollHeight - window.innerHeight;
      const nextProgress = scrollable <= 0 ? 100 : Math.round((window.scrollY / scrollable) * 100);
      setReadingProgress(Math.max(0, Math.min(100, nextProgress)));
    };
    updateReadingProgress();
    window.addEventListener('scroll', updateReadingProgress, { passive: true });
    window.addEventListener('resize', updateReadingProgress);
    return () => {
      window.removeEventListener('scroll', updateReadingProgress);
      window.removeEventListener('resize', updateReadingProgress);
    };
  }, [selectedTopic?.id, contentLoading]);
  useEffect(() => {
    if (!selectedTopicBase || !course || lessonContent[selectedTopicBase.id]) return;
    const hasPersistedContent = ['concepts', 'steps', 'mathExamples', 'codeExamples', 'keyTakeaways', 'content']
      .some((key) => (selectedTopicBase as any)[key] !== undefined);
    if (hasPersistedContent) return;
    let active = true;
    setContentLoading(true);
    setContentError('');
    void post<any>(`/courses/${course._id}/topics/${selectedTopicBase.id}/content`, {})
      .then((response) => {
        if (!active) return;
        const content = response?.content ?? response?.topic ?? response;
        if (content && typeof content === 'object') setLessonContent((old) => ({ ...old, [selectedTopicBase.id]: content }));
        else setContentError('Saved lesson content is not available yet. Showing the course outline lesson instead.');
      })
      .catch((reason) => {
        if (active) setContentError(`${reason instanceof Error ? reason.message : 'Saved lesson content is unavailable.'} Showing the course outline lesson instead.`);
      })
      .finally(() => { if (active) setContentLoading(false); });
    return () => { active = false; };
  }, [course?._id, selectedTopicBase, lessonContent]);
  const previous = selectedTopic ? topics[topics.findIndex((topic) => topic.id === selectedTopic.id) - 1] : undefined;
  const next = selectedTopic ? topics[topics.findIndex((topic) => topic.id === selectedTopic.id) + 1] : undefined;
  const navigateTopic = (topic?: Topic) => {
    if (!topic) return;
    setReadingProgress(0);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setSelectedId(topic.id);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('topic', topic.id);
    setSearchParams(nextParams, { replace: true });
    setToast('');
  };
  const saveTopicCompletion = async () => {
    if (!course || !selectedTopic) return;
    setCompleteBusy(true);
    try {
      const result = await post<any>(`/lessons/${selectedTopic.id}/complete`, { courseId: course._id });
      setToast(result.alreadyCompleted ? 'This topic was already recorded.' : 'Topic complete. Your learning progress is up to date.');
      setTestOpen(false);
      setCompletionTestRequired(false);
      remote.reload();
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : 'Could not save completion.');
      throw reason;
    } finally { setCompleteBusy(false); }
  };
  const toggleComplete = async () => {
    if (!course || !selectedTopic || completed.includes(selectedTopic.id)) return;
    const criteria = selectedTopic.completionCriteria ?? [];
    const checked = criteriaByTopic[selectedTopic.id] ?? remote.data?.topicCriteriaProgress?.[selectedTopic.id] ?? [];
    if (criteria.some((criterion: string) => !checked.includes(criterion))) {
      setToast('Complete each learning check before marking this topic done.');
      return;
    }
    if (!topicTestPassed) {
      setToast(topicTestScore === undefined
        ? 'Take this topic test and score at least 90% to complete the topic.'
        : `Your best topic test score is ${topicTestScore}%. Score at least 90% to complete the topic.`);
      setCompletionTestRequired(true);
      setTestOpen(true);
      return;
    }
    try { await saveTopicCompletion(); }
    catch (reason) { setToast(reason instanceof Error ? reason.message : 'Could not save completion.'); }
  };
  const toggleBookmark = async () => {
    if (!course || !selectedTopic) return;
    setBookmarkBusy(true);
    try { const result = await put<{ bookmarked: boolean }>(`/courses/${course._id}/bookmarks/${selectedTopic.id}`, {}); setToast(result.bookmarked ? 'Topic bookmarked.' : 'Bookmark removed.'); remote.reload(); }
    catch (reason) { setToast(reason instanceof Error ? reason.message : 'Could not update bookmark.'); }
    finally { setBookmarkBusy(false); }
  };
  const updateCriteria = async (criterion: string, checked: boolean) => {
    if (!course || !selectedTopic || criteriaBusy) return;
    const current: string[] = criteriaByTopic[selectedTopic.id] ?? remote.data?.topicCriteriaProgress?.[selectedTopic.id] ?? [];
    const completedCriteria = checked ? [...new Set([...current, criterion])] : current.filter((item) => item !== criterion);
    setCriteriaBusy(true);
    setToast('');
    try {
      const result = await put<{ completedCriteria?: string[] }>(`/lessons/${selectedTopic.id}/progress`, { courseId: course._id, completedCriteria });
      setCriteriaByTopic((old) => ({ ...old, [selectedTopic.id]: result.completedCriteria ?? completedCriteria }));
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : 'Could not save this learning check.');
    } finally { setCriteriaBusy(false); }
  };
  const expandCourseOutline = async () => {
    if (!course || expandingOutline) return;
    setExpandingOutline(true);
    setExpandError('');
    setExpandMessage('');
    try {
      const result = await post<{ message?: string; addedModules?: number; addedTopics?: number }>(`/courses/${course._id}/expand`, {});
      setExpandMessage(result.message ?? `Your course outline was expanded${result.addedModules !== undefined || result.addedTopics !== undefined ? ` with ${result.addedModules ?? 0} modules and ${result.addedTopics ?? 0} topics` : ''}. The latest outline is loading.`);
      remote.reload();
      notesRemote.reload();
    } catch (reason) {
      setExpandError(reason instanceof Error ? reason.message : 'Could not expand this course. Your saved outline has not been changed.');
    } finally { setExpandingOutline(false); }
  };
  const activeModule = useMemo(() => {
    if (!roadmap || !selectedTopic) return undefined;
    return roadmap.phases.flatMap((phase) => phase.modules).find((module) => module.topics.some((topic) => topic.id === selectedTopic.id));
  }, [selectedTopic, roadmap]);
  const topicNotes = useMemo(() => {
    if (!selectedTopic) return [] as Array<{ _id: string; title: string; content: string; moduleTitle: string; topicTitle: string; subtopicTitle?: string; topicId: string; subtopicId?: string }>;
    return (notesRemote.data?.notes ?? []).filter((note) => note.topicId === selectedTopic.id);
  }, [notesRemote.data, selectedTopic]);
  const saveNote = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!course || !selectedTopic || !notesDraft.trim()) return;
    const payload = {
      title: noteTitle.trim() || 'My notes',
      content: notesDraft.trim(),
      moduleId: activeModule?.id ?? selectedTopic.id,
      moduleTitle: activeModule?.name ?? 'Course',
      topicId: selectedTopic.id,
      topicTitle: selectedTopic.title,
      subtopicId: '',
      subtopicTitle: ''
    };
    try {
      if (editingNoteId) {
        await put(`/courses/${course._id}/notes/${editingNoteId}`, { title: payload.title, content: payload.content, moduleTitle: payload.moduleTitle, topicTitle: payload.topicTitle, subtopicTitle: payload.subtopicTitle });
        setToast('Your note was updated.');
      } else {
        await post(`/courses/${course._id}/notes`, payload);
        setToast('Your note was saved.');
      }
      setNotesDraft('');
      setNoteTitle('My notes');
      setEditingNoteId(null);
      notesRemote.reload();
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : 'Could not save this note.');
    }
  };
  const beginEditingNote = (note: { _id: string; title: string; content: string }) => {
    setEditingNoteId(note._id);
    setNoteTitle(note.title);
    setNotesDraft(note.content);
  };
  const cancelNoteEdit = () => {
    setEditingNoteId(null);
    setNoteTitle('My notes');
    setNotesDraft('');
  };
  if (remote.loading) return <div className="page-content"><LoadingPanel text="Opening your learning workspace · " /></div>;
  if (remote.error || !course || !roadmap) return <div className="page-content"><InlineError error={remote.error || 'Course not found.'} onRetry={remote.reload} /></div>;
  return <div className={`page-content workspace-page ${tutorOpen ? '' : 'tutor-is-closed'}`}>
    <div className="lesson-reading-progress" role="progressbar" aria-label="Page reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={readingProgress}><span style={{ width: `${readingProgress}%` }} /></div>
    <div className="workspace-header"><div><Link to="/app/courses" className="back-link"><ArrowLeft size={14} /> Your courses</Link><span className="eyebrow">A COURSE FROM YOUR ROADMAP</span><h1>{course.title}</h1><p>{course.description}</p></div><div className="workspace-header-progress"><div><span>COURSE PROGRESS</span><b>{remote.data.progressDetails?.percent ?? remote.data.progress ?? 0}%</b></div><ProgressBar value={remote.data.progressDetails?.percent ?? remote.data.progress ?? 0} /><small>{remote.data.progressDetails?.completedTopics ?? completed.filter((topicId: string) => topics.some((topic) => topic.id === topicId)).length} of {remote.data.progressDetails?.totalTopics ?? topics.length} topics · {remote.data.progressDetails?.completedModules ?? ' | '} of {remote.data.progressDetails?.totalModules ?? roadmap.phases.flatMap((phase) => phase.modules).length} modules complete</small></div></div>
    {(remote.data.progressDetails?.totalModules ?? roadmap.phases.flatMap((phase) => phase.modules).length) < 4 || (remote.data.progressDetails?.totalTopics ?? topics.length) < 12 ? <section className="outline-recovery" aria-live="polite"><div><span className="eyebrow">COURSE OUTLINE NEEDS MORE DETAIL</span><p>This saved course has fewer than 4 modules or 12 topics. PATHLY can expand it around your learning goal while keeping matching topic IDs, saved progress, and future schedule entries.</p>{expandError && <p className="outline-recovery-error" role="alert">{expandError}</p>}{expandMessage && <p className="outline-recovery-success" role="status">{expandMessage}</p>}</div><button className="button button-outline" onClick={() => void expandCourseOutline()} disabled={expandingOutline}>{expandingOutline ? <><LoaderCircle size={14} className="spin" /> Expanding outline?</> : <><RefreshCw size={14} /> Expand course outline</>}</button></section> : null}
    {expandError && (remote.data.progressDetails?.totalModules ?? roadmap.phases.flatMap((phase) => phase.modules).length) >= 4 && (remote.data.progressDetails?.totalTopics ?? topics.length) >= 12 && <InlineError error={expandError} />}
    {expandMessage && (remote.data.progressDetails?.totalModules ?? roadmap.phases.flatMap((phase) => phase.modules).length) >= 4 && (remote.data.progressDetails?.totalTopics ?? topics.length) >= 12 && <div className="toast-message" role="status">{expandMessage}</div>}
    <div className="workspace-grid">
      <aside className="module-sidebar" aria-label="Course outline">
        <div className="module-sidebar-head"><span className="panel-overline">YOUR LEARNING PATH</span><span>{roadmap.phases.length} PHASES</span></div>
        <label className="outline-search"><Search size={14} /><input value={outlineSearch} onChange={(event) => setOutlineSearch(event.target.value)} placeholder="Search lessons" aria-label="Search course outline" />{outlineSearch && <button type="button" className="icon-button" onClick={() => setOutlineSearch('')} aria-label="Clear search"><X size={13} /></button>}</label>
        {roadmap.phases.map((phase, pIndex) => {
          const phaseMatches = phase.name.toLowerCase().includes(outlineSearch.toLowerCase());
          const matchingModules = phase.modules.map((module) => ({
            ...module,
            visibleTopics: module.topics.filter((topic) => !outlineSearch || phaseMatches || module.name.toLowerCase().includes(outlineSearch.toLowerCase()) ||
              `${topic.title} ${topic.subtopics.map((subtopic) => subtopic.title).join(' ')}`.toLowerCase().includes(outlineSearch.toLowerCase()))
          })).filter((module) => module.visibleTopics.length || !outlineSearch);
          if (outlineSearch && !phaseMatches && !matchingModules.length) return null;
          const isPhaseExpanded = !expanded.length || expanded.includes(phase.id) || !!outlineSearch;
          const phaseTopics = phase.modules.flatMap((module) => module.topics);
          const phaseDone = phaseTopics.filter((topic) => completed.includes(topic.id)).length;
          return <section className="module-phase" key={phase.id}>
            <button className="module-phase-title" onClick={() => setExpanded((old) => old.includes(phase.id) ? old.filter((item) => item !== phase.id) : [...old, phase.id])} aria-expanded={isPhaseExpanded}>
              <span className="module-phase-num">0{pIndex + 1}</span><span><small>PHASE {pIndex + 1} · {phaseDone}/{phaseTopics.length} COMPLETE</small><b>{phase.name}</b></span><ChevronDown size={14} />
            </button>
            {isPhaseExpanded && <div className="module-list">{matchingModules.map((module) => {
              const isModuleExpanded = !expandedModules.includes(module.id) || !!outlineSearch;
              const moduleDone = module.topics.filter((topic) => completed.includes(topic.id)).length;
              return <section className="module-group" key={module.id}>
                <button className="module-group-toggle" aria-expanded={isModuleExpanded} onClick={() => setExpandedModules((old) => old.includes(module.id) ? old.filter((item) => item !== module.id) : [...old, module.id])}><span className="module-group-title">{module.name}</span><small>{moduleDone}/{module.topics.length} · {module.estimatedHours}h</small></button>
                {isModuleExpanded && module.visibleTopics.map((topic, tIndex) => {
                  const status = completed.includes(topic.id) ? 'Complete' : (criteriaByTopic[topic.id] ?? remote.data?.topicCriteriaProgress?.[topic.id] ?? []).length ? 'In progress' : 'Not started';
                  const topicMatches = topic.title.toLowerCase().includes(outlineSearch.toLowerCase());
                  return <div key={topic.id} className="module-topic-wrap">
                    <button className={`module-topic ${selectedTopic?.id === topic.id ? 'selected' : ''} ${completed.includes(topic.id) ? 'topic-finished' : ''}`} onClick={() => navigateTopic(topic)} aria-current={selectedTopic?.id === topic.id ? 'page' : undefined}>
                      <span>{completed.includes(topic.id) ? <Check size={11} /> : <i>{String(tIndex + 1).padStart(2, '0')}</i>}</span><b>{topic.title}</b><small>{topic.estimatedMinutes}m</small>
                    </button>
                    <span className={`topic-status-label ${completed.includes(topic.id) ? 'is-complete' : status === 'In progress' ? 'is-progress' : ''}`}>{status}</span>
                    {!!topic.subtopics?.length && <details className="outline-subtopics" open={!!outlineSearch && !topicMatches}>
                      <summary>{topic.subtopics.length} subtopics</summary>{topic.subtopics.map((subtopic, subIndex) => <button type="button" key={`${topic.id}-${subtopic.title}`} onClick={() => navigateTopic(topic)}><span>{String(subIndex + 1).padStart(2, '0')}</span>{subtopic.title}<small>{subtopic.estimatedMinutes ? `${subtopic.estimatedMinutes}m` : ''}{subtopic.estimatedMinutes ? ' · ' : ''}{status}</small></button>)}
                    </details>}
                  </div>;
                })}
              </section>;
            })}</div>}
          </section>;
        })}
        {outlineSearch && !roadmap.phases.some((phase) => phase.name.toLowerCase().includes(outlineSearch.toLowerCase()) || phase.modules.some((module) => module.name.toLowerCase().includes(outlineSearch.toLowerCase()) || module.topics.some((topic) => `${topic.title} ${topic.subtopics.map((subtopic) => subtopic.title).join(' ')}`.toLowerCase().includes(outlineSearch.toLowerCase())))) && <p className="outline-empty">No topics match  · {outlineSearch} · .</p>}
      </aside>
      <main className="lesson-content">
        {selectedTopic && <FadeSwap id={selectedTopic.id} className="lesson-swap">
          <div className="lesson-breadcrumb"><span>{roadmap.goal}</span><ChevronRight size={13} /><span>{roadmap.phases.find((phase) => phase.modules.some((module) => module.topics.some((topic) => topic.id === selectedTopic.id)))?.name}</span></div>
          <div className="lesson-title-row"><div><span className="eyebrow">YOUR NEXT CONCEPT · {selectedTopic.estimatedMinutes} MIN</span><h2>{selectedTopic.title}</h2></div><button className={`icon-button bookmark-button ${bookmarked.includes(selectedTopic.id) ? 'bookmarked' : ''}`} onClick={toggleBookmark} disabled={bookmarkBusy} aria-label={bookmarked.includes(selectedTopic.id) ? 'Remove bookmark' : 'Bookmark topic'}>{bookmarked.includes(selectedTopic.id) ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}</button></div>
          {contentLoading && <div className="lesson-content-status" role="status"><LoaderCircle size={14} className="spin" /> Loading saved lesson details · </div>}
          {contentError && <div className="lesson-content-fallback" role="status">{contentError}</div>}
          <div className="lesson-intro">{selectedTopic.introduction}</div>
          {!completed.includes(selectedTopic.id) && <FocusTimer courseId={course._id} topic={selectedTopic} onSaved={remote.reload} />}
          <section className="lesson-section"><span className="lesson-section-index">01</span><div><h3>What you'll understand</h3><ul className="objective-list">{selectedTopic.objectives.map((objective) => <li key={objective}><Check size={14} />{objective}</li>)}</ul></div></section>
          <section className="lesson-section"><span className="lesson-section-index">02</span><div><h3>Let's unpack it</h3><p>{selectedTopic.explanation}</p>{selectedTopic.subtopics.map((subtopic, index) => <div className="lesson-subtopic" key={subtopic.title}><b><span>{String(index + 1).padStart(2, '0')}</span>{subtopic.title}</b><p>{subtopic.explanation}</p></div>)}</div></section>
          {!!selectedTopic.concepts?.length && <section className="lesson-section"><span className="lesson-section-index">03</span><div><h3>Core concepts</h3>{selectedTopic.concepts.map((concept: any, index: number) => <div className="lesson-subtopic" key={concept.title ?? concept.name ?? index}><b>{concept.title ?? concept.name ?? `Concept ${index + 1}`}</b><p>{typeof concept === 'string' ? concept : concept.explanation ?? concept.description}</p></div>)}</div></section>}
          {!!selectedTopic.steps?.length && <section className="lesson-section"><span className="lesson-section-index">04</span><div><h3>Work through it</h3><ol className="lesson-steps">{selectedTopic.steps.map((step: any, index: number) => <li key={index}><b>{typeof step === 'string' ? `Step ${index + 1}` : step.title ?? `Step ${index + 1}`}</b><span>{typeof step === 'string' ? step : step.description ?? step.content}</span></li>)}</ol></div></section>}
          {selectedTopic.examples.map((example, index) => <section className="example-panel" key={`${selectedTopic.id}-${index}`}><span className="example-tag"><Lightbulb size={13} /> EXAMPLE {index + 1}</span><p>{example}</p></section>)}
          {[...(selectedTopic.mathExamples ?? []), ...(selectedTopic.codeExamples ?? [])].map((example: any, index: number) => <section className="example-panel lesson-rich-example" key={`rich-example-${index}`}><span className="example-tag"><Lightbulb size={13} /> {example.type === 'math' ? 'MATH EXAMPLE' : example.type === 'code' ? 'CODE EXAMPLE' : 'WORKED EXAMPLE'}</span>{example.title && <b>{example.title}</b>}<pre>{typeof example === 'string' ? example : example.content ?? example.code ?? example.expression ?? example.explanation}</pre>{example.explanation && <p>{example.explanation}</p>}</section>)}
          {!!selectedTopic.applications?.length && <section className="lesson-section"><span className="lesson-section-index">03</span><div><h3>Where it shows up</h3><ul>{selectedTopic.applications.map((application) => <li key={application}>{application}</li>)}</ul></div></section>}
          <section className="exercise-panel"><span className="exercise-kicker"><Target size={14} /> PUT IT INTO PRACTICE</span><h3>Your turn</h3>{selectedTopic.exercises.map((exercise, index) => <p key={index}><span>{String(index + 1).padStart(2, '0')}</span>{exercise}</p>)}</section>
          {!!selectedTopic.keyTakeaways?.length && <section className="lesson-takeaways"><span className="exercise-kicker"><CheckCircle2 size={14} /> KEEP IN MIND</span><h3>Key takeaways</h3><ul>{selectedTopic.keyTakeaways.map((item: any, index: number) => <li key={index}>{typeof item === 'string' ? item : item.text ?? item.title}</li>)}</ul></section>}
          {!!selectedTopic.resources?.length && <section className="resource-list"><h3>Explore a little further</h3>{selectedTopic.resources.map((resource, index) => <a href={resource.url || '#'} onClick={(event) => { if (!resource.url) event.preventDefault(); }} target={resource.url ? '_blank' : undefined} rel="noreferrer" key={index} className={!resource.url ? 'resource-unverified' : ''}><span className="resource-icon"><BookOpen size={14} /></span><span><b>{resource.title}</b><small>{resource.note || `${resource.type} · Suggested resource`}</small></span>{resource.url ? <ArrowRight size={14} /> : <span className="not-verified">No verified link</span>}</a>)}</section>}
          <section className="notes-panel">
            <div className="notes-header">
              <div>
                <span className="eyebrow">YOUR NOTES</span>
                <h3>{activeModule?.name ?? 'Course'} · {selectedTopic.title}</h3>
              </div>
              <span className="notes-count">{topicNotes.length} saved</span>
            </div>
            <div className="note-list">
              {topicNotes.length ? topicNotes.map((note) => <article className="note-card" key={note._id}><div className="note-card-head"><b>{note.title}</b><div><button className="text-button" onClick={() => beginEditingNote(note)}>Edit</button><button className="text-button danger" onClick={async () => { if (!course) return; await api(`/courses/${course._id}/notes/${note._id}`, { method: 'DELETE' }); notesRemote.reload(); setToast('Your note was deleted.'); }}>Delete</button></div></div>{note.subtopicTitle && <small>{note.subtopicTitle}</small>}<p>{note.content}</p></article>) : <div className="note-empty"><p>No notes yet for this topic. Save a summary, formula, or example you want to revisit.</p></div>}
            </div>
            <form className="note-editor" onSubmit={(event) => void saveNote(event)}>
              <label>
                <span>Title</span>
                <input value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="My notes" aria-label="Note title" />
              </label>
              <label>
                <span>Notes</span>
                <textarea rows={5} value={notesDraft} onChange={(event) => setNotesDraft(event.target.value)} placeholder="Capture an idea, formula, example, or reminder for this topic · " aria-label="Topic notes" />
              </label>
              <div className="note-editor-actions">
                <button type="submit" className="button button-primary">{editingNoteId ? 'Update note' : 'Save note'} <Check size={15} /></button>
                {editingNoteId && <button type="button" className="button button-outline" onClick={cancelNoteEdit}>Cancel</button>}
              </div>
            </form>
          </section>
          {!!selectedTopic.completionCriteria?.length && <section className="criteria-checklist"><div><span className="eyebrow">LEARNING CHECKS</span><h3>What you can do now</h3><p>Save every check and pass this topic's test with at least 90% to finish the topic.</p></div>{selectedTopic.completionCriteria.map((criterion: string, index: number) => { const checked = (criteriaByTopic[selectedTopic.id] ?? remote.data?.topicCriteriaProgress?.[selectedTopic.id] ?? []).includes(criterion); return <label key={`${selectedTopic.id}-${criterion}`} className={checked ? 'criterion-checked' : ''}><input type="checkbox" checked={checked} disabled={criteriaBusy || completed.includes(selectedTopic.id)} onChange={(event) => void updateCriteria(criterion, event.target.checked)} /><span>{checked ? <Check size={13} /> : String(index + 1).padStart(2, '0')}</span>{criterion}</label>; })}</section>}
          <div className="lesson-completion">{completed.includes(selectedTopic.id) ? <div className="complete-state"><CheckCircle2 size={18} /><span>This topic is part of your learning history.</span></div> : <button className="button button-primary" onClick={toggleComplete} disabled={completeBusy || criteriaBusy}>{completeBusy ? 'Saving your progress | ' : 'Mark topic complete'} <Check size={16} /></button>}<div className="lesson-completion-requirements"><span>{(() => { const session = (remote.data?.upcomingSessions ?? []).find((item: ScheduleItem) => item.topicId === selectedTopic.id); return session ? `Scheduled ${new Date(session.startsAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}, ${new Date(session.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – ${new Date(session.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Not scheduled yet'; })()} · <Link to="/app/timetable">Edit time</Link></span><span>{selectedTopic.completionCriteria?.length ? `${(criteriaByTopic[selectedTopic.id] ?? remote.data?.topicCriteriaProgress?.[selectedTopic.id] ?? []).length} of ${selectedTopic.completionCriteria.length} learning checks saved.` : 'Your progress is saved to this course and roadmap.'}</span><span className={topicTestPassed ? 'topic-test-passed' : 'topic-test-required'}>{topicTestPassed ? `Topic test passed · ${topicTestScore}%` : topicTestScore === undefined ? 'Topic test required · pass with 90% or higher' : `Best test score ${topicTestScore}% · 90% required`}</span></div></div>
          {toast && <div className="toast-message" role="status">{toast}<button className="icon-button" onClick={() => setToast('')} aria-label="Dismiss"><X size={14} /></button></div>}
          <div className="lesson-nav"><button onClick={() => navigateTopic(previous)} disabled={!previous}><ArrowLeft size={15} /> Previous topic</button><button className="test-launch" onClick={() => { setCompletionTestRequired(false); setTestOpen(true); }}><CircleHelp size={15} /> Take a topic test</button><button onClick={() => navigateTopic(next)} disabled={!next}>Next topic <ArrowRight size={15} /></button></div>
        </FadeSwap>}
      </main>
      <TutorPanel course={course} topic={selectedTopic} moduleId={activeModule?.id} open={tutorOpen} onToggle={() => setTutorOpen(!tutorOpen)} />
    </div>
    <AnimatePresence>{testOpen && selectedTopic && <TopicTest courseId={course._id} topic={selectedTopic} moduleId={activeModule?.id} topicOnly={completionTestRequired} onPassed={completionTestRequired ? saveTopicCompletion : undefined} onClose={() => { setTestOpen(false); setCompletionTestRequired(false); remote.reload(); }} />}</AnimatePresence>
  </div>;
}

type FocusRecord = { _id: string; course: string; topicId: string; topicTitle: string; startedAt: string; endedAt: string | null; durationSeconds: number; status: string };

function FocusTimer({ courseId, topic, onSaved }: { courseId: string; topic: Topic; onSaved: () => void }) {
  const remote = useRemote<{ session: FocusRecord | null }>('/focus/active');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [, tick] = useState(0);
  const session = remote.data?.session;
  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => tick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [session?._id]);
  const elapsed = session?.status === 'running'
    ? Math.max(0, Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000))
    : session?.durationSeconds ?? 0;
  const time = `${String(Math.floor(elapsed / 3600)).padStart(2, '0')}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const start = async () => {
    setBusy(true); setError('');
    try { await post('/focus/start', { courseId, topicId: topic.id }); remote.reload(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start your focus timer.'); remote.reload(); }
    finally { setBusy(false); }
  };
  const finish = async () => {
    if (!session) return;
    setBusy(true); setError('');
    try {
      const result = await post<{ session: FocusRecord }>(`/focus/${session._id}/complete`, {});
      remote.setData({ session: null });
      setError(result.session.durationSeconds < 60 ? 'Focus session saved, but sessions shorter than one minute do not add study time.' : '');
      onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save your focus session.'); }
    finally { setBusy(false); }
  };
  const cancel = async () => {
    if (!session || !window.confirm('Cancel this focus session? It will not count toward your study time.')) return;
    setBusy(true); setError('');
    try { await post(`/focus/${session._id}/cancel`, {}); remote.setData({ session: null }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not cancel your focus session.'); }
    finally { setBusy(false); }
  };
  const currentTopic = session?.course === courseId && session.topicId === topic.id;
  if (remote.loading) return <div className="focus-timer focus-timer-loading"><LoaderCircle size={14} className="spin" /> Checking your focus session · </div>;
  return <section className={`focus-timer ${session ? 'focus-active' : ''}`}>
    <span className="focus-timer-icon"><Clock3 size={15} /></span>
    <div className="focus-timer-copy"><b>{session ? currentTopic ? 'Your focus session' : 'Another focus session is running' : 'Set aside a little focus time'}</b><small>{session ? `${session.topicTitle} · ${time}` : 'Only time from a completed timer is included in your study hours.'}</small></div>
    {session ? <><button className="button button-outline focus-action" disabled={busy} onClick={() => void finish()}>{busy ? 'Saving | ' : 'Finish session'} <Check size={13} /></button><button className="text-button focus-cancel" disabled={busy} onClick={() => void cancel()}>Cancel</button></> : <button className="button button-outline focus-action" disabled={busy} onClick={() => void start()}>{busy ? 'Starting | ' : 'Start focus'} <ArrowRight size={13} /></button>}
    {error && <span className="focus-error" role="alert">{error}</span>}
  </section>;
}

function splitSuggestions(text: string) {
  const match = text.match(/\n?\s*Suggestions:\s*(.+)\s*$/i);
  if (!match) return { body: text, suggestions: [] as string[] };
  return {
    body: text.slice(0, match.index).trimEnd(),
    suggestions: match[1]!.split('|').map((item) => item.trim()).filter(Boolean).slice(0, 3)
  };
}

function inlineMarkdown(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function TutorText({ text }: { text: string }) {
  return <>{text.split(/```/).map((chunk, index) => {
    if (index % 2 === 1) return <pre key={index}><code>{chunk.replace(/^[\w+#-]*\n/, '').trimEnd()}</code></pre>;
    return chunk.split(/\n{2,}/).filter((block) => block.trim()).map((block, blockIndex) => {
      const lines = block.split('\n');
      if (lines.every((line) => /^\s*([-*]|\d+\.)\s+/.test(line))) {
        return <ul key={`${index}-${blockIndex}`}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inlineMarkdown(line.replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>)}</ul>;
      }
      return <p key={`${index}-${blockIndex}`}>{inlineMarkdown(block.replace(/^#+\s*/gm, ''))}</p>;
    });
  })}</>;
}

function TutorPanel({ course, topic, moduleId, open, onToggle }: { course: Course; topic?: Topic; moduleId?: string; open: boolean; onToggle: () => void }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [listening, setListening] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const visibleConversations = conversations.filter((item) => {
    const query = historySearch.trim().toLowerCase();
    return !query || `${item.title} ${(item.messages ?? []).map((message) => message.text).join(' ')}`.toLowerCase().includes(query);
  });
  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const result = await api<{ conversations: Conversation[] }>(`/chat/history?kind=tutor&contextId=${course._id}`);
      setConversations(result.conversations);
      if (!conversationId && result.conversations[0]) {
        setConversationId(result.conversations[0]._id);
        setMessages(result.conversations[0].messages ?? []);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Tutor history is unavailable.'); }
    finally { setLoadingHistory(false); }
  }, [course._id, conversationId]);
  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);
  const beginNew = () => { setConversationId(''); setMessages([]); setHistoryOpen(false); setError(''); };
  const quickAsk = (text: string) => { void submit(undefined, text); };
  const submit = async (event?: FormEvent, override?: string) => {
    event?.preventDefault();
    const text = (override ?? draft).trim();
    if (!text || busy) return;
    const clientMessageId = crypto.randomUUID();
    setBusy(true); setError('');
    try {
      let result: { conversation: Conversation; reply: string };
      try {
        result = await post<{ conversation: Conversation; reply: string }>('/chat/tutor', {
          courseId: course._id, topicId: topic?.id, moduleId, conversationId: conversationId || undefined,
          clientMessageId, message: text, ...(attachment ? { attachmentText: attachment.text } : {})
        });
      } catch (reason) {
        if (!(reason instanceof ApiError) || ![400, 422].includes(reason.status)) throw reason;
        const legacyMessage = attachment ? `${text}\n\nAttached notes from ${attachment.name}:\n${attachment.text}` : text;
        result = await post<{ conversation: Conversation; reply: string }>('/chat/tutor', {
          courseId: course._id, topicId: topic?.id, conversationId: conversationId || undefined,
          clientMessageId, message: legacyMessage
        });
      }
      setConversationId(result.conversation._id);
      setMessages(result.conversation.messages);
      setConversations((old) => [result.conversation, ...old.filter((item) => item._id !== result.conversation._id)]);
      setDraft('');
      setAttachment(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The tutor could not respond. Your message is kept so you can retry.');
    } finally { setBusy(false); }
  };
  const openConversation = (item: Conversation) => {
    setConversationId(item._id); setMessages(item.messages ?? []); setHistoryOpen(false); setError('');
  };
  const startVoiceInput = () => {
    const speechWindow = window as Window & { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceNotice('Voice input is not supported in this browser. You can still type your question.');
      return;
    }
    setVoiceNotice('');
    const recognition = new Recognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript ?? '').trim();
      if (transcript) setDraft((current) => current ? `${current} ${transcript}` : transcript);
      setListening(false);
    };
    recognition.onerror = () => { setListening(false); setVoiceNotice('Voice input could not start or was interrupted. Check your microphone permission and try again.'); };
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };
  const readAttachment = async (file?: File) => {
    if (!file) return;
    if (file.size > 200_000) {
      setVoiceNotice('Text attachments must be 200 KB or smaller.');
      return;
    }
    try {
      const text = (await file.text()).trim();
      if (!text) { setVoiceNotice('That text file is empty.'); return; }
      setAttachment({ name: file.name, text: text.slice(0, 20_000) });
      setVoiceNotice(text.length > 20_000 ? 'Only the first 20,000 characters were attached.' : '');
    } catch { setVoiceNotice('Could not read that file. Choose a plain-text file and try again.'); }
  };
  return <aside className={`tutor-panel ${open ? '' : 'tutor-panel-collapsed'}`}>
    <div className="tutor-heading"><span className="tutor-avatar"><Sparkles size={16} /></span><div><span className="panel-overline">YOUR COURSE TUTOR</span><b>Learn together</b></div><button className="icon-button tutor-history-toggle" onClick={() => setHistoryOpen(!historyOpen)} aria-label="Tutor conversations"><MoreHorizontal size={17} /></button><button className="icon-button tutor-collapse" onClick={onToggle} aria-label={open ? 'Close tutor panel' : 'Open tutor panel'}>{open ? <X size={16} /> : <MessageCircle size={16} />}</button></div>
    {open && <>
      <div className="tutor-context"><span className="tutor-context-dot" /><span>Here for <b>{topic?.title ?? course.title}</b></span></div>
      {historyOpen && <div className="tutor-history"><div><b>Conversations for this course</b><button className="text-button" onClick={beginNew}>New conversation</button></div><label className="outline-search tutor-history-search"><Search size={14} /><input value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} placeholder="Search tutor history" aria-label="Search tutor conversations" />{historySearch && <button type="button" className="icon-button" onClick={() => setHistorySearch('')} aria-label="Clear tutor history search"><X size={13} /></button>}</label>{loadingHistory ? <small>Loading saved chats · </small> : visibleConversations.length ? visibleConversations.map((item) => <button className={item._id === conversationId ? 'selected' : ''} onClick={() => openConversation(item)} key={item._id}><MessageCircle size={13} />{item.title}<small>{new Date(item.updatedAt).toLocaleDateString()}</small></button>) : <small>{conversations.length ? 'No conversations match that search.' : 'No saved conversations yet.'}</small>}</div>}
      <div className="tutor-messages">
        {messages.length ? messages.map((message, index) => <motion.div key={`${message.createdAt}-${index}`} className={`tutor-message ${message.role === 'user' ? 'message-user' : 'message-ai'}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: pathlyEase }}><span className="message-author">{message.role === 'assistant' ? 'PATHLY TUTOR' : 'YOU'}</span><TutorText text={splitSuggestions(message.text).body} />{message.role === 'assistant' && !busy && index === messages.length - 1 && splitSuggestions(message.text).suggestions.length > 0 && <div className="quick-prompts">{splitSuggestions(message.text).suggestions.map((suggestion) => <button type="button" onClick={() => quickAsk(suggestion)} key={suggestion}>{suggestion} <ArrowRight size={12} /></button>)}</div>}</motion.div>) : <div className="tutor-welcome"><span className="tutor-welcome-icon"><Sparkles size={18} /></span><b>A question is a good place to start.</b><p>Ask me to explain this topic a different way, walk through an example, or help you practice.</p><div className="quick-prompts">{['Explain simply', 'Give an example', 'Step by step'].map((prompt) => <button onClick={() => quickAsk(`${prompt}: ${topic?.title ?? course.title}`)} key={prompt}>{prompt} <ArrowRight size={12} /></button>)}</div></div>}
        {busy && <div className="tutor-typing"><i /><i /><i /><span>Thinking through it · </span></div>}<div ref={bottom} />
      </div>
      {error && <div className="tutor-error" role="alert">{error}</div>}
      {attachment && <div className="tutor-attachment" role="status"><Paperclip size={13} /><span>{attachment.name} · text included in your tutor prompt</span><button type="button" className="text-button" onClick={() => setAttachment(null)}>Remove</button></div>}
      {voiceNotice && <div className="tutor-voice-notice" role="status">{voiceNotice}</div>}
      <form className="tutor-composer" onSubmit={(event) => void submit(event)}><textarea rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask your course tutor · " aria-label="Ask the course tutor" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submit(); } }} /><div className="tutor-composer-tools"><label className="tutor-tool" aria-label="Attach a text file"><Paperclip size={14} /><input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(event) => { void readAttachment(event.target.files?.[0]); event.currentTarget.value = ''; }} /></label><button type="button" className={`tutor-tool ${listening ? 'is-listening' : ''}`} onClick={startVoiceInput} aria-label={listening ? 'Listening for voice input' : 'Use voice input'}><Mic size={14} /></button><button className="tutor-send" type="submit" disabled={busy || !draft.trim()} aria-label="Send message"><Send size={15} /></button></div><small>Course-specific conversations · Enter to send</small></form>
    </>}
  </aside>;
}

function RoadmapTimetable({ courseId, weeks }: { courseId: string; weeks: number }) {
  const range = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return { start, end: new Date(start.getTime() + (Math.max(1, weeks) * 7 + 7) * 86_400_000) };
  }, [weeks]);
  const remote = useRemote<{ items: ScheduleItem[] }>(`/schedule?courseId=${encodeURIComponent(courseId)}&start=${encodeURIComponent(range.start.toISOString())}&end=${encodeURIComponent(range.end.toISOString())}`);
  const items = (remote.data?.items ?? []).filter((item) => item.status === 'scheduled');
  const days = new Map<string, ScheduleItem[]>();
  for (const item of items) {
    const key = new Date(item.startsAt).toDateString();
    days.set(key, [...(days.get(key) ?? []), item]);
  }
  const time = (value: string) => new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return <section className="roadmap-timetable">
    <div className="section-title-row"><div><span className="panel-overline">YOUR TIMETABLE</span><h3>{items.length ? `${new Date(items[0].startsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${new Date(items[items.length - 1].startsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : 'Study sessions'}</h3></div><Link to="/app/timetable" className="text-link">Edit times <ArrowRight size={14} /></Link></div>
    {remote.loading && !remote.data ? <p>Building your timetable | </p> : remote.error ? <p>{remote.error}</p> : items.length ? <div className="roadmap-timetable-list">{[...days.entries()].map(([key, list]) => <div className="roadmap-timetable-day" key={key}><b>{new Date(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</b><div>{list.map((item) => <span key={item._id}><i>{time(item.startsAt)} – {time(item.endsAt)}</i>{item.topicTitle}</span>)}</div></div>)}</div> : <p>No sessions were placed. Update your availability in settings or add sessions in the timetable.</p>}
  </section>;
}

export function ChatPage() {
  const reduceMotion = useReducedMotion();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState('');
  const [pendingMessage, setPendingMessage] = useState<{ text: string; createdAt: string; requestId: string } | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationTask, setGenerationTask] = useState('');
  const [error, setError] = useState('');
  const [savedRoadmap, setSavedRoadmap] = useState<Roadmap | null>(null);
  const [savedCourseId, setSavedCourseId] = useState('');
  const [savedRoadmapProgress, setSavedRoadmapProgress] = useState<{ roadmapId: string; completedTopicIds: string[]; progress: number } | null>(null);
  const [savedProgressError, setSavedProgressError] = useState('');
  const [savedProgressRetry, setSavedProgressRetry] = useState(0);
  const [confirmingDraft, setConfirmingDraft] = useState<{ conversationId: string; draft: NonNullable<Conversation['roadmapDraft']> } | null>(null);
  const [editAnswers, setEditAnswers] = useState(false);
  const [renameId, setRenameId] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const requestAttempt = useRef<{ text: string; requestId: string } | null>(null);
  const confirmInFlight = useRef<string | null>(null);
  const confirmedConversations = useRef(new Set<string>());
  const activeConversationId = useRef<string | null>(null);
  const hasChosenConversation = useRef(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await api<{ conversations: Conversation[] }>('/chat/history?kind=roadmap');
      setConversations(response.conversations);
      if (!hasChosenConversation.current && response.conversations[0]) {
        hasChosenConversation.current = true;
        activeConversationId.current = response.conversations[0]._id;
        setActive(response.conversations[0]);
      }
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load your conversations.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { activeConversationId.current = active?._id ?? null; }, [active?._id]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [active?.messages, pendingMessage, confirmingDraft]);
  useEffect(() => {
    const roadmapId = active?.contextId;
    if (!roadmapId) {
      setSavedRoadmap(null);
      setSavedCourseId('');
      setSavedRoadmapProgress(null);
      setSavedProgressError('');
      return;
    }
    if (savedRoadmapProgress?.roadmapId === roadmapId) return;
    let cancelled = false;
    setSavedProgressError('');
    void api<{ roadmap: Roadmap; courseId: string | null; completedTopicIds: string[]; progress: number }>(`/roadmaps/${roadmapId}`)
      .then((result) => {
        if (cancelled) return;
        setSavedRoadmap(result.roadmap);
        setSavedCourseId(result.courseId ?? '');
        setSavedRoadmapProgress({ roadmapId, completedTopicIds: result.completedTopicIds, progress: result.progress });
      })
      .catch((reason) => {
        if (!cancelled) {
          setSavedProgressError(reason instanceof Error ? reason.message : 'Could not load saved learning progress.');
          setError(reason instanceof Error ? reason.message : 'Could not load the saved roadmap.');
        }
      });
    return () => { cancelled = true; };
  }, [active?.contextId, savedRoadmapProgress?.roadmapId, savedProgressRetry]);
  const startNew = async () => {
    hasChosenConversation.current = true;
    activeConversationId.current = null;
    setActive(null); setDraft(''); setPendingMessage(null); requestAttempt.current = null; setError(''); setEditAnswers(false);
    setSavedRoadmap(null); setSavedCourseId(''); setSavedRoadmapProgress(null); setConfirmingDraft(null);
    setBusy(true);
    try {
      const response = await post<{ conversation: Conversation }>('/chat/roadmap-creator', {});
      if (activeConversationId.current === null) {
        activeConversationId.current = response.conversation._id;
        setActive(response.conversation);
      }
      setConversations((old) => [response.conversation, ...old.filter((item) => item._id !== response.conversation._id)]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start a conversation.'); }
    finally { setBusy(false); }
  };
  const openConversation = (conversation: Conversation) => {
    hasChosenConversation.current = true;
    activeConversationId.current = conversation._id;
    setActive(conversation); setPendingMessage(null); requestAttempt.current = null; setSavedRoadmap(null); setSavedCourseId(''); setSavedRoadmapProgress(null); setConfirmingDraft(null); setEditAnswers(false); setError('');
  };
  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!draft.trim() || busy) return;
    const text = draft.trim();
    const conversationId = active?._id;
    const attempt = requestAttempt.current?.text === text
      ? requestAttempt.current
      : { text, requestId: crypto.randomUUID() };
    requestAttempt.current = attempt;
    setPendingMessage({ ...attempt, createdAt: new Date().toISOString() });
    setBusy(true); setError('');
    try {
      const response = await post<{ conversation: Conversation }>('/chat/roadmap-creator', { conversationId, requestId: attempt.requestId, message: text });
      setActive((current) => current?._id === conversationId ? response.conversation : current);
      setConversations((old) => [response.conversation, ...old.filter((item) => item._id !== response.conversation._id)]);
      setDraft('');
      requestAttempt.current = null;
    } catch (reason) {
      setPendingMessage(null);
      if (activeConversationId.current === conversationId) {
        setError(reason instanceof Error ? reason.message : 'Could not save your answer. Your text remains here so you can retry.');
      }
    }
    finally { setPendingMessage(null); setBusy(false); }
  };
  const generate = async () => {
    if (!active) return;
    const conversationId = active._id;
    setGenerationTask('Building and validating a personalized roadmap from your answers | ');
    setGenerating(true); setError('');
    try {
      const result = await post<{ conversation: Conversation; roadmapDraft: NonNullable<Conversation['roadmapDraft']> }>('/roadmaps/generate', { conversationId });
      setActive((current) => current?._id === conversationId ? result.conversation : current);
      setConversations((old) => [result.conversation, ...old.filter((item) => item._id !== result.conversation._id)]);
      if (activeConversationId.current === conversationId) setEditAnswers(false);
    } catch (reason) {
      if (activeConversationId.current === conversationId) setError(reason instanceof Error ? reason.message : 'The roadmap preview could not be generated. Your answers are saved.');
    }
    finally { setGenerating(false); setGenerationTask(''); }
  };
  const confirmRoadmap = async () => {
    if (!active || !active.roadmapDraft || active.contextId || confirmInFlight.current || confirmedConversations.current.has(active._id)) return;
    const conversationId = active._id;
    const draftSnapshot = active.roadmapDraft;
    const revealStartedAt = Date.now();
    const revealDuration = reduceMotion
      ? ROADMAP_JOURNEY_INTRO_DELAY + 100
      : ROADMAP_JOURNEY_INTRO_DELAY + getJourneyAnimationDuration(draftSnapshot.phases.length) * 1000 + 150;
    confirmInFlight.current = conversationId;
    setConfirmingDraft({ conversationId, draft: draftSnapshot });
    setGenerationTask('Saving your confirmed roadmap and learning course | ');
    setGenerating(true); setError('');
    try {
      const result = await post<{ roadmap: Roadmap; courseId: string; conversation: Conversation }>('/roadmaps/confirm', { conversationId, confirm: true });
      const revealRemaining = revealDuration - (Date.now() - revealStartedAt);
      if (revealRemaining > 0) await new Promise((resolve) => window.setTimeout(resolve, revealRemaining));
      confirmedConversations.current.add(conversationId);
      if (activeConversationId.current === conversationId) {
        setSavedRoadmap(result.roadmap);
        setSavedCourseId(result.courseId);
        setSavedRoadmapProgress(null);
        setSavedProgressError('');
      }
      setActive((current) => current?._id === conversationId ? result.conversation : current);
      setConversations((old) => [result.conversation, ...old.filter((item) => item._id !== result.conversation._id)]);
    }     catch (reason) {
      if (activeConversationId.current === conversationId) setError(reason instanceof Error ? reason.message : 'The roadmap could not be saved. Your preview is still available.');
    }
    finally {
      if (confirmInFlight.current === conversationId) confirmInFlight.current = null;
      setConfirmingDraft((current) => current?.conversationId === conversationId ? null : current);
      setGenerating(false); setGenerationTask('');
    }
  };
  const cancelPreview = async () => {
    if (!active) return;
    const conversationId = active._id;
    setError('');
    try {
      const result = await api<{ conversation: Conversation }>(`/chat/roadmap-creator/${conversationId}/draft`, { method: 'DELETE' });
      setActive((current) => current?._id === conversationId ? result.conversation : current);
      setConversations((old) => old.map((item) => item._id === result.conversation._id ? result.conversation : item));
    } catch (reason) {
      if (activeConversationId.current === conversationId) setError(reason instanceof Error ? reason.message : 'Could not cancel this preview.');
    }
  };
  const saveAnswers = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!active) return;
    const conversationId = active._id;
    const form = new FormData(event.currentTarget);
    const days = form.getAll('availableDays').map(Number);
    try {
      const updated = await put<{ conversation: Conversation }>(`/chat/roadmap-creator/${conversationId}/answers`, {
        goal: String(form.get('goal') || ''),
        level: String(form.get('level') || 'beginner'),
        experience: String(form.get('experience') || ''),
        existingSkills: String(form.get('existingSkills') || '').split(/[,;\n]/).map((skill) => skill.trim()).filter(Boolean),
        dailyHours: Number(form.get('dailyHours')),
        availableDays: days.length ? days : [1, 2, 3, 4, 5],
        preferredStudyTime: String(form.get('preferredStudyTime') || 'Flexible'),
        targetWeeks: Number(form.get('targetWeeks')),
        ...(form.get('startDate') ? { startDate: String(form.get('startDate')) } : {}),
        ...(form.get('startTime') ? { startTime: String(form.get('startTime')) } : {}),
        learningStyle: String(form.get('learningStyle') || 'Mixed learning'),
        additionalRequirements: String(form.get('additionalRequirements') || 'None')
      });
      setActive((current) => current?._id === conversationId ? updated.conversation : current);
      setConversations((old) => [updated.conversation, ...old.filter((item) => item._id !== updated.conversation._id)]);
      if (activeConversationId.current === conversationId) {
        setEditAnswers(false); setError('');
      }
    } catch (reason) {
      if (activeConversationId.current === conversationId) setError(reason instanceof Error ? reason.message : 'Could not save your interview changes.');
    }
  };
  const remove = async (conversation: Conversation) => {
    if (!window.confirm(`Delete "${conversation.title}" from your conversation history?`)) return;
    try {
      await api(`/chat/history/${conversation._id}`, { method: 'DELETE' });
      setConversations((old) => old.filter((item) => item._id !== conversation._id));
      if (activeConversationId.current === conversation._id) {
        activeConversationId.current = null;
        setActive(null);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete this conversation.'); }
  };
  const rename = async (conversation: Conversation) => {
    const name = window.prompt('Name this conversation', conversation.title);
    if (!name?.trim()) return;
    try {
      const result = await post<{ conversation: Conversation }>('/chat/history', { conversationId: conversation._id, title: name.trim() });
      setConversations((old) => old.map((item) => item._id === conversation._id ? result.conversation : item));
      if (active?._id === conversation._id) setActive(result.conversation);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not rename this conversation.'); }
  };
  const answers = active?.answers ?? {};
  const summaryReady = Boolean(active && !active.contextId &&
    typeof answers.goal === 'string' && answers.goal.trim().length >= 2 &&
    ['beginner', 'intermediate', 'advanced'].includes(answers.level) &&
    typeof answers.experience === 'string' &&
    Array.isArray(answers.existingSkills) &&
    typeof answers.dailyHours === 'number' && answers.dailyHours >= 0.5 && answers.dailyHours <= 12 &&
    Array.isArray(answers.availableDays) && answers.availableDays.length > 0 &&
    answers.availableDays.every((day: number) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    typeof answers.preferredStudyTime === 'string' &&
    Number.isInteger(answers.targetWeeks) && answers.targetWeeks >= 1 && answers.targetWeeks <= 520 &&
    typeof answers.learningStyle === 'string' && answers.learningStyle.trim().length >= 2 &&
    typeof answers.additionalRequirements === 'string');
  const query = search.trim().toLowerCase();
  const filtered = conversations.filter((conversation) => !query ||
    conversation.title.toLowerCase().includes(query) ||
    conversation.messages.some((message) => message.text.toLowerCase().includes(query)));
  return <div className="page-content chat-page">
    <PageHeader eyebrow="A GOOD PLACE TO BEGIN" title="Roadmap creator" description="A focused conversation about where you're headed, and what your learning path could look like." actions={<button className="button button-primary" onClick={() => void startNew()} disabled={busy || generating}><Plus size={16} /> New conversation</button>} />
    <div className="chat-layout">
      <aside className="chat-history-panel"><div className="chat-history-top"><div><span className="panel-overline">YOUR CONVERSATIONS</span><b>Roadmap discovery</b></div><button className="icon-button" onClick={() => void startNew()} aria-label="Start new conversation" disabled={busy || generating}><Plus size={17} /></button></div><label className="search-field chat-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a conversation" /></label>{loading ? <LoadingPanel text="Loading your chats | " /> : filtered.length ? <div className="chat-history-list">{filtered.map((conversation) => <div key={conversation._id} className={`history-item ${active?._id === conversation._id ? 'active' : ''}`}><button className="history-item-open" onClick={() => openConversation(conversation)}><MessageCircle size={14} /><span><b>{conversation.title}</b><small>{new Date(conversation.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></span></button><button className="history-item-menu" aria-label={`Actions for ${conversation.title}`} onClick={() => setRenameId(renameId === conversation._id ? '' : conversation._id)}><MoreHorizontal size={15} /></button>{renameId === conversation._id && <div className="history-menu"><button onClick={() => { setRenameId(''); void rename(conversation); }}><Pencil size={12} /> Rename</button><button onClick={() => { setRenameId(''); void remove(conversation); }}><Trash2 size={12} /> Delete</button></div>}</div>)}</div> : <div className="history-empty">Your saved conversations will stay here.</div>}<div className="history-footnote"><LockKeyhole size={13} /> Your conversations are private to your account.</div></aside>
      <section className="roadmap-chat-panel">
        <div className="chat-conversation-head"><div className="ai-orb-mini"><Sparkles size={16} /></div><div><b>{active?.title ?? 'Your roadmap conversation'}</b><small>PATHLY GOAL DISCOVERY · ONE QUESTION AT A TIME</small></div><StatusPill color="mint">INTERVIEW</StatusPill></div>
        {!active ? <div className="chat-empty"><span className="chat-empty-orb"><Sparkles size={22} /></span><span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h2>Where would you<br />like to go?</h2><p>We'll talk through your goal, experience, study time, and preferred learning style. Then you'll review everything before PATHLY builds your roadmap.</p><button className="button button-primary" onClick={() => void startNew()} disabled={busy}>{busy ? 'Opening a conversation · ' : 'Start with one question'} <ArrowRight size={15} /></button><small>Nothing is generated before you review and confirm.</small></div> : <>
          <div className="chat-messages">
            {active.messages.map((message, index) => <motion.div className={`chat-message-row ${message.role === 'user' ? 'from-user' : ''}`} key={message.id ?? message.clientId ?? `${message.createdAt}-${index}`} initial={{ opacity: 0, y: 10, x: message.role === 'user' ? 12 : -12 }} animate={{ opacity: 1, y: 0, x: 0 }} transition={{ duration: 0.28, ease: pathlyEase }}><span className={`chat-message-avatar ${message.role === 'user' ? 'user-message-avatar' : ''}`}>{message.role === 'user' ? 'YOU' : <Sparkles size={14} />}</span><div className="chat-message"><span>{message.role === 'user' ? 'YOU' : 'PATHLY'}</span><p>{message.text}</p><small>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></div></motion.div>)}
            {pendingMessage && !active.messages.some((message) => message.requestId === pendingMessage.requestId) && <motion.div className="chat-message-row from-user" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><span className="chat-message-avatar user-message-avatar">YOU</span><div className="chat-message"><span>YOU</span><p>{pendingMessage.text}</p><small>{new Date(pendingMessage.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · sending</small></div></motion.div>}
            {busy && <div className="ai-typing" role="status" aria-live="polite"><span><i /><i /><i /></span>Sending your message · </div>}
            {generating && <div className="winding-generating-card" role="status" aria-live="polite">
              <div className="winding-generating-head">
                <span className="stage-pulse-beacon" />
                <div>
                  <b>Synthesizing Your Learning Roadmap</b>
                  <p>{generationTask || 'Gemini AI is structuring curriculum modules and milestones...'}</p>
                </div>
              </div>
              <div className="stage-mini-meter"><div className="stage-mini-fill is-indeterminate" /></div>
              <div className="generating-milestones-preview">
                <span><Sparkles size={12} /> Custom Modules</span>
                <span><Sparkles size={12} /> Topic Branches</span>
                <span><Sparkles size={12} /> Winding Path</span>
              </div>
            </div>}
            {error && !active.roadmapDraft && <div className="roadmap-inline-error" role="alert">
              <div className="inline-error-content">
                <AlertTriangle size={15} />
                <span>{error}</span>
              </div>
              <button className="button button-outline button-small" onClick={() => void generate()} disabled={generating}>
                <RefreshCw size={12} /> Try again
              </button>
            </div>}
            {summaryReady && <div className="answer-summary">
              <div className="summary-head"><span><CircleCheckBig size={16} /> YOUR ROADMAP BRIEF</span><button className="text-button" onClick={() => setEditAnswers(!editAnswers)}><Pencil size={13} /> {editAnswers ? 'Close editor' : 'Edit answers'}</button></div>
              {editAnswers ? <form className="answer-edit-form" onSubmit={(event) => void saveAnswers(event)}>
                <label>Career goal<input name="goal" defaultValue={answers.goal} required /></label>
                <div className="answer-edit-grid"><label>Current level<select name="level" defaultValue={answers.level}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label><label>Study hours per day<input name="dailyHours" type="number" min=".5" max="12" step=".5" defaultValue={answers.dailyHours} required /></label></div>
                <label>Experience so far<textarea name="experience" rows={2} defaultValue={answers.experience} required /></label>
                <label>Existing skills<textarea name="existingSkills" rows={2} defaultValue={Array.isArray(answers.existingSkills) ? answers.existingSkills.join(', ') : ''} placeholder="Separate skills with commas; leave blank if none" /></label>
                <div className="answer-edit-grid"><label>Preferred study time<select name="preferredStudyTime" defaultValue={answers.preferredStudyTime}><option>Early morning</option><option>Morning</option><option>Afternoon</option><option>Evening</option><option>Night</option><option>Flexible</option></select></label><label>Target duration (weeks)<input name="targetWeeks" type="number" min="1" max="520" defaultValue={answers.targetWeeks} required /></label></div>
                <div className="answer-edit-grid"><label>Start date<input name="startDate" type="date" min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} defaultValue={answers.startDate ?? ''} /></label><label>Start time<input name="startTime" type="time" defaultValue={answers.startTime ?? ''} /></label></div>
                <label>Learning preference<input name="learningStyle" defaultValue={answers.learningStyle} required /></label>
                <label>Additional requirements<textarea name="additionalRequirements" rows={2} defaultValue={answers.additionalRequirements} /></label>
                <fieldset><legend>Study days</legend><div className="day-picks">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) => <label className="day-pick" key={day}><input type="checkbox" name="availableDays" value={i} defaultChecked={answers.availableDays?.includes(i)} />{day}</label>)}</div></fieldset>
                <button className="button button-outline" type="submit">Save changes <Check size={14} /></button>
              </form> : <>
                <div className="answer-summary-grid"><span><small>CAREER GOAL</small><b>{answers.goal}</b></span><span><small>STARTING LEVEL</small><b>{answers.level}</b></span><span><small>EXPERIENCE</small><b>{answers.experience}</b></span><span><small>EXISTING SKILLS</small><b>{answers.existingSkills.length ? answers.existingSkills.join(', ') : 'None yet'}</b></span><span><small>STUDY TIME</small><b>{answers.dailyHours} hrs/day · {answers.availableDays.map((day: number) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ')} · {answers.preferredStudyTime}</b></span><span><small>TARGET DURATION</small><b>{answers.targetWeeks} weeks</b></span><span><small>STARTS</small><b>{(() => { const [y, mo, d] = String(answers.startDate ?? '').split('-').map(Number); return (answers.startDate ? new Date(y, mo - 1, d) : new Date()).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); })()}</b></span><span><small>ENDS</small><b>{(() => { const [y, mo, d] = String(answers.startDate ?? '').split('-').map(Number); const start = answers.startDate ? new Date(y, mo - 1, d) : new Date(); return new Date(start.getTime() + (Math.round(Number(answers.targetWeeks) || 1) * 7 - 1) * 86400000).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); })()}</b></span><span><small>DAILY TIMING</small><b>{(() => { const map: Record<string, [number, number]> = { 'early morning': [6, 0], morning: [9, 0], afternoon: [14, 0], evening: [18, 0], night: [20, 0] }; const [h, m] = answers.startTime ? String(answers.startTime).split(':').map(Number) as [number, number] : map[String(answers.preferredStudyTime).toLowerCase()] ?? [18, 0]; const s = new Date(); s.setHours(h, m, 0, 0); const e = new Date(s.getTime() + (Number(answers.dailyHours) || 1) * 3600000); const f = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return `${f(s)} – ${f(e)}`; })()}</b></span><span><small>LEARNING PREFERENCE</small><b>{answers.learningStyle}</b></span><span><small>ADDITIONAL REQUIREMENTS</small><b>{answers.additionalRequirements}</b></span></div>
                {!active.roadmapDraft && <button className="button button-primary summary-generate" onClick={() => void generate()} disabled={generating}><Sparkles size={15} /> {generating ? 'Building your roadmap preview · ' : 'Build my roadmap preview'} <ArrowRight size={15} /></button>}
                <small className="summary-privacy">Review the generated roadmap and confirm it before it is saved.</small>
              </>}
            </div>}
            {confirmingDraft?.conversationId === active._id && <section className="roadmap-confirming" aria-live="polite">
              <WindingRoadmap
                roadmap={{
                  title: confirmingDraft.draft.title ?? 'Your Roadmap',
                  goal: confirmingDraft.draft.goal,
                  phases: confirmingDraft.draft.phases,
                  targetWeeks: confirmingDraft.draft.targetWeeks,
                }}
                animateOnMount
                mode="confirming"
              />
            </section>}
            {active.roadmapDraft && !active.contextId && <section className="roadmap-preview">
              <WindingRoadmap
                roadmap={{
                  title: active.roadmapDraft.title,
                  goal: active.roadmapDraft.goal,
                  targetWeeks: active.roadmapDraft.targetWeeks,
                  targetOutcome: active.roadmapDraft.targetOutcome,
                  phases: active.roadmapDraft.phases,
                }}
                animateOnMount
                mode="preview"
                onConfirm={() => void confirmRoadmap()}
                confirmDisabled={generating}
                isSaving={generating}
                onExplainTopic={(topic, module) => {
                  setDraft(`Explain the topic "${topic.title}" from module "${module.name}"`);
                }}
              />
              {!editAnswers ? <div className="roadmap-preview-actions">
                <button className="button button-outline" onClick={() => void cancelPreview()} disabled={generating}>Cancel preview</button>
                <button className="button button-outline" onClick={() => setEditAnswers(true)} disabled={generating}><Pencil size={14} /> Change requirements</button>
                <button className="button button-outline" onClick={() => void generate()} disabled={generating}><RefreshCw size={14} /> {generating ? 'Updating preview · ' : 'Regenerate preview'}</button>
              </div> : <p className="roadmap-preview-edit-note">Save your requirement changes to replace this preview before confirming.</p>}
            </section>}
            {active.contextId && savedRoadmap && <section className="roadmap-ready">
              <span className="panel-overline"><CheckCircle2 size={13} /> YOUR PERSONALIZED ROADMAP IS READY</span>
              <h2>{savedRoadmap.title}</h2>
              <p>{savedRoadmap.goal}</p>
              <WindingRoadmap
                roadmap={{
                  title: savedRoadmap.title,
                  goal: savedRoadmap.goal,
                  targetWeeks: savedRoadmap.targetWeeks,
                  phases: savedRoadmap.phases,
                }}
                completedTopicIds={savedRoadmapProgress?.roadmapId === savedRoadmap._id ? savedRoadmapProgress.completedTopicIds : []}
                progress={savedRoadmapProgress?.roadmapId === savedRoadmap._id ? savedRoadmapProgress.progress : 0}
                animateOnMount={false}
                mode="ready"
                onExplainTopic={(topic, module) => {
                  setDraft(`Explain the topic "${topic.title}" from module "${module.name}"`);
                }}
              />
              <p className="roadmap-ready-progress" role="status">
                {savedProgressError ? <>Saved progress is unavailable. <button type="button" onClick={() => setSavedProgressRetry((count) => count + 1)}>Retry</button></> : savedRoadmapProgress?.roadmapId === savedRoadmap._id ? `${savedRoadmapProgress.progress}% complete · synced from your saved learning activity` : 'Syncing your saved learning progress · '}
              </p>
              <div className="roadmap-ready-stats">
                <span><small>DURATION</small><b>{savedRoadmap.targetWeeks} weeks</b></span>
                <span><small>PHASES</small><b>{savedRoadmap.phases.length}</b></span>
                <span><small>MODULES</small><b>{savedRoadmap.phases.reduce((count, phase) => count + phase.modules.length, 0)}</b></span>
                <span><small>TOPICS</small><b>{savedRoadmap.phases.reduce((count, phase) => count + phase.modules.reduce((total, module) => total + module.topics.length, 0), 0)}</b></span>
                <span><small>STUDY HOURS</small><b>{savedRoadmap.phases.reduce((total, phase) => total + phase.estimatedHours, 0)}</b></span>
              </div>
              {savedCourseId && <RoadmapTimetable courseId={savedCourseId} weeks={savedRoadmap.targetWeeks} />}
              <div className="roadmap-preview-actions">
                <Link className="button button-primary" to={`/app/roadmaps/${savedRoadmap._id}`}>Explore roadmap <ArrowRight size={14} /></Link>
                {savedCourseId && <Link className="button button-outline" to={`/app/courses/${savedCourseId}`}>Go to my courses <BookOpen size={14} /></Link>}
                <Link className="button button-outline" to="/app">View dashboard <ChartNoAxesCombined size={14} /></Link>
              </div>
            </section>}
            <div ref={bottom} />
          </div>
          <form className="roadmap-composer" onSubmit={(event) => void send(event)}><textarea rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={summaryReady ? 'Ask PATHLY a question or say  · change my timeline to 12 weeks ·  · ' : 'Answer the question or ask PATHLY to explain it · '} aria-label="Your answer" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} /><button type="submit" className="composer-send" disabled={busy || !draft.trim()} aria-label="Send answer"><Send size={16} /></button><small>Press Enter to send · Shift + Enter for a new line</small></form>
        </>}
        {error && <div className="chat-error" role="alert"><span>{error}</span><button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}><X size={14} /></button></div>}
      </section>
    </div>
  </div>;
}

export function SchedulePage() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(new Date());
  const today = useMemo(() => { const date = new Date(); date.setHours(0, 0, 0, 0); return date; }, []);
  const upcomingEnd = useMemo(() => new Date(today.getTime() + 31 * 86400000), [today]);
  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');
  const [courseId, setCourseId] = useState('');
  const [proposed, setProposed] = useState<any[]>([]);
  const [generateBusy, setGenerateBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [changeItem, setChangeItem] = useState<ScheduleItem | null>(null);
  const [savingItem, setSavingItem] = useState('');
  const { data: courseData, loading: coursesLoading } = useRemote<{ courses: Course[] }>('/courses');
  const weekStart = new Date(selectedDate);
  weekStart.setDate(selectedDate.getDate() - selectedDate.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const rangeStart = calendarView === 'month' ? new Date(month.getFullYear(), month.getMonth(), 1) : calendarView === 'week' ? weekStart : new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
  const rangeEnd = calendarView === 'month' ? new Date(month.getFullYear(), month.getMonth() + 1, 1) : calendarView === 'week' ? new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7) : new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + 1);
  const start = rangeStart.toISOString();
  const end = rangeEnd.toISOString();
  const schedule = useRemote<{ items: ScheduleItem[] }>(`/schedule?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}${courseId ? `&courseId=${encodeURIComponent(courseId)}` : ''}`);
  const upcomingSchedule = useRemote<{ items: ScheduleItem[] }>(`/schedule?start=${encodeURIComponent(today.toISOString())}&end=${encodeURIComponent(upcomingEnd.toISOString())}${courseId ? `&courseId=${encodeURIComponent(courseId)}` : ''}`);
  const courses = courseData?.courses ?? [];
  const selectedKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const sameDay = (a: Date, b: Date) => selectedKey(a) === selectedKey(b);
  const allItems = [...(schedule.data?.items ?? []), ...(upcomingSchedule.data?.items ?? [])];
  const items = Array.from(new Map(allItems.map((item) => [item._id, item])).values())
    .filter((item) => !courseId || item.course === courseId)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const forDate = items.filter((item) => sameDay(new Date(item.startsAt), selectedDate));
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const upcoming = items.filter((item) => new Date(item.startsAt) >= new Date(today.getFullYear(), today.getMonth(), today.getDate())).slice(0, 5);
  const buildMonthDays = () => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const days: Array<Date | null> = Array(first.getDay()).fill(null);
    for (let day = 1; day <= last.getDate(); day += 1) days.push(new Date(month.getFullYear(), month.getMonth(), day));
    while (days.length % 7) days.push(null);
    return days;
  };
  const buildWeekDays = () => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  });
  const weekHours = items.filter((item) => {
    const date = new Date(item.startsAt);
    return date >= weekStart && date < new Date(weekStart.getTime() + 7 * 86400000);
  }).reduce((sum, item) => sum + Math.max(0, new Date(item.endsAt).getTime() - new Date(item.startsAt).getTime()), 0) / 3600000;
  const moveCalendar = (direction: number) => {
    if (calendarView === 'month') {
      const nextMonth = new Date(month.getFullYear(), month.getMonth() + direction, 1);
      setMonth(nextMonth);
      setSelectedDate(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1));
    } else {
      const moved = new Date(selectedDate);
      moved.setDate(moved.getDate() + direction * (calendarView === 'week' ? 7 : 1));
      setSelectedDate(moved);
      setMonth(new Date(moved.getFullYear(), moved.getMonth(), 1));
    }
  };
  const goToday = () => {
    const now = new Date();
    setSelectedDate(now);
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };
  const sessionsOn = (day: Date) => items.filter((item) => sameDay(new Date(item.startsAt), day));
  const generate = async () => {
    if (!courseId) { setError('Choose a course before building a study plan.'); return; }
    setGenerateBusy(true); setError(''); setSuccess('');
    try {
      const result = await post<{ proposed: any[]; conflicts: string[] }>('/schedule/generate', { courseId, startDate: new Date().toISOString() });
      setProposed(result.proposed);
      if (result.conflicts.length) setError(result.conflicts.join(' '));
      else if (!result.proposed.length) setError('There are no unfinished topics to schedule in this course.');
      else setSuccess(`${result.proposed.length} study sessions suggested. Review each time before adding it to your calendar.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create a schedule proposal.'); }
    finally { setGenerateBusy(false); }
  };
  const saveProposal = async (item: any) => {
    setSavingItem(item.topicId); setError('');
    try {
      await post('/schedule', { courseId: item.courseId, topicId: item.topicId, startsAt: item.startsAt, endsAt: item.endsAt });
      setProposed((old) => old.filter((proposal) => proposal.topicId !== item.topicId));
      setSuccess(`Added  · ${item.topicTitle} ·  to your calendar.`);
      schedule.reload();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) {
        const conflicts = (reason.payload as any)?.conflicts as ScheduleItem[] | undefined;
        setError(`${reason.message}${conflicts?.length ? ` Conflicts with ${conflicts.map((conflict) => `${conflict.topicTitle} (${new Date(conflict.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })})`).join(', ')}.` : ''}`);
      } else setError(reason instanceof Error ? reason.message : 'Could not add that session.');
    } finally { setSavingItem(''); }
  };
  const updateSchedule = async (item: ScheduleItem, updates: any) => {
    setError(''); setSuccess('');
    try {
      await put(`/schedule/${item._id}`, updates);
      setSuccess(updates.status === 'missed' ? 'Session marked missed. Choose another available time or skip it.' : 'Your schedule is updated.');
      schedule.reload();
    } catch (reason) {
      const conflicts = reason instanceof ApiError ? (reason.payload as any)?.conflicts as ScheduleItem[] | undefined : undefined;
      setError(`${reason instanceof Error ? reason.message : 'Could not update this session.'}${conflicts?.length ? ` Conflicts with ${conflicts.map((entry) => entry.topicTitle).join(', ')}.` : ''}`);
    }
  };
  const saveChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changeItem) return;
    const form = new FormData(event.currentTarget);
    const mode = String(form.get('mode'));
    const date = String(form.get('date'));
    const startTime = String(form.get('startTime'));
    const endTime = String(form.get('endTime'));
    const startAt = new Date(`${date}T${startTime}`);
    const endAt = new Date(`${date}T${endTime}`);
    if (!date || !startTime || !endTime || !Number.isFinite(startAt.getTime()) || endAt <= startAt) {
      setError('Choose a valid date and an end time after the start time.');
      return;
    }
    const startDate = String(form.get('startDate') ?? '');
    const endDate = String(form.get('endDate') ?? '');
    const dates = String(form.get('dates') ?? '').split(',').map((value) => value.trim()).filter(Boolean);
    const payload = {
      mode,
      startTime,
      endTime,
      ...(mode === 'one-day' ? { date } : {}),
      ...(mode === 'custom' ? { dates: dates.length ? dates : undefined, startDate: startDate || undefined, endDate: endDate || undefined } : {})
    };
    setSavingItem(changeItem._id);
    setError('');
    setSuccess('');
    try {
      await post(`/schedule/${changeItem._id}/change`, payload);
      setSuccess(mode === 'permanent' ? 'This session and future occurrences were updated.' : mode === 'one-day' ? 'This date was updated.' : 'Your selected dates were updated.');
      setChangeItem(null);
      schedule.reload();
    } catch (reason) {
      if (mode === 'one-day' && reason instanceof ApiError && reason.status === 404) {
        try {
          await put(`/schedule/${changeItem._id}`, { startsAt: startAt.toISOString(), endsAt: endAt.toISOString() });
          setSuccess('This session occurrence was updated.');
          setChangeItem(null);
          schedule.reload();
        } catch (fallbackReason) {
          setError(fallbackReason instanceof Error ? fallbackReason.message : 'Could not change this session.');
        }
      } else if (reason instanceof ApiError && reason.status === 404) {
        setError('This schedule-change option is not available on the current server. Nothing was changed; choose one-day editing or try again after the schedule update is enabled.');
      } else setError(reason instanceof Error ? reason.message : 'Could not apply this schedule change. Nothing was changed.');
    } finally { setSavingItem(''); }
  };
  const saveManual = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selectedCourse = courses.find((course) => course._id === String(form.get('courseId')));
    const selectedTopicId = String(form.get('topicId'));
    const from = String(form.get('startsAt')), to = String(form.get('endsAt'));
    if (!selectedCourse || !from || !to) return;
    try {
      await post('/schedule', { courseId: selectedCourse._id, topicId: selectedTopicId, startsAt: new Date(from).toISOString(), endsAt: new Date(to).toISOString() });
      setFormOpen(false); setSuccess('Your session is on the calendar.'); schedule.reload();
    } catch (reason) {
      const conflicts = reason instanceof ApiError ? (reason.payload as any)?.conflicts as ScheduleItem[] | undefined : undefined;
      setError(`${reason instanceof Error ? reason.message : 'Could not save this session.'}${conflicts?.length ? ` Conflict: ${conflicts.map((entry) => `${entry.courseTitle} · ${entry.topicTitle}`).join(', ')}.` : ''}`);
    }
  };
  const todaySessions = items.filter((item) => sameDay(new Date(item.startsAt), today));
  const tomorrowSessions = items.filter((item) => sameDay(new Date(item.startsAt), tomorrow));
  return <div className="page-content schedule-page" data-calendar-view={calendarView}>
    <PageHeader eyebrow="MAKE ROOM FOR LEARNING" title="Timetable" description="Plan a little space for your next topic. PATHLY checks your existing sessions before anything is added." actions={<button className="button button-primary" onClick={() => setFormOpen(true)}><Plus size={15} /> Add a session</button>} />
    {(error || success) && <div className={error ? 'inline-error' : 'toast-message'} role={error ? 'alert' : 'status'}>{error || success}<button className="icon-button" onClick={() => { setError(''); setSuccess(''); }} aria-label="Dismiss"><X size={14} /></button></div>}
    <div className="schedule-tools"><label className="select-with-icon"><BookOpen size={15} /><select value={courseId} onChange={(event) => setCourseId(event.target.value)} aria-label="Filter timetable by course"><option value="">All courses</option>{courses.map((course) => <option value={course._id} key={course._id}>{course.title}</option>)}</select><ChevronDown size={14} /></label><button className="button button-outline" onClick={() => void generate()} disabled={generateBusy || coursesLoading || !courses.length}>{generateBusy ? <><LoaderCircle size={14} className="spin" /> Finding available time · </> : <><Sparkles size={15} /> Suggest study sessions</>}</button></div>
    {schedule.loading && <LoadingPanel text="Loading your calendar | " />}
    {schedule.error && <InlineError error={schedule.error} onRetry={schedule.reload} />}
    {upcomingSchedule.error && <InlineError error={`Upcoming sessions could not be loaded: ${upcomingSchedule.error}`} onRetry={upcomingSchedule.reload} />}
    {!schedule.loading && !schedule.error && <div className="schedule-layout">
      <section className={`calendar-panel calendar-view-${calendarView}`}><div className="calendar-heading"><div><span className="panel-overline">{calendarView === 'month' ? 'YOUR MONTH AT A GLANCE' : calendarView === 'week' ? 'YOUR WEEK AT A GLANCE' : 'YOUR DAY AT A GLANCE'}</span><h2>{calendarView === 'month' ? month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : calendarView === 'week' ? `${weekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${new Date(weekStart.getTime() + 6 * 86400000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h2></div><div className="calendar-controls"><button className="icon-button" onClick={() => moveCalendar(-1)} aria-label={`Previous ${calendarView}`}><ChevronLeft size={17} /></button><button className="calendar-today-button" onClick={goToday}>Today</button><button className="icon-button" onClick={() => moveCalendar(1)} aria-label={`Next ${calendarView}`}><ChevronRight size={17} /></button></div></div><div className="calendar-view-switch" role="group" aria-label="Calendar view">{(['month', 'week', 'day'] as const).map((view) => <button key={view} className={calendarView === view ? 'active' : ''} onClick={() => setCalendarView(view)} aria-pressed={calendarView === view}>{view[0].toUpperCase() + view.slice(1)}</button>)}</div><div className="calendar-grid"><div className="calendar-weekdays">{['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => <span key={day}>{day}</span>)}</div><motion.div className="calendar-days" key={month.toISOString()} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: pathlyEase }}>{buildMonthDays().map((day, index) => day ? <button className={`calendar-day ${sameDay(day, today) ? 'is-today' : ''} ${sameDay(day, selectedDate) ? 'is-selected' : ''} ${sessionsOn(day).length ? 'has-sessions' : ''}`} onClick={() => setSelectedDate(day)} key={index} aria-label={`${day.toLocaleDateString()}, ${sessionsOn(day).length} sessions`}><span>{day.getDate()}</span>{sessionsOn(day).length > 0 && <i>{sessionsOn(day).length}</i>}</button> : <span className="calendar-empty-day" key={index} />)}</motion.div></div>{calendarView === 'week' && <div className="calendar-week-view">{buildWeekDays().map((day) => <button key={day.toISOString()} className={`week-day ${sameDay(day, today) ? 'is-today' : ''} ${sameDay(day, selectedDate) ? 'is-selected' : ''}`} onClick={() => { setSelectedDate(day); setCalendarView('day'); }}><span>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span><b>{day.getDate()}</b><small>{sessionsOn(day).length ? `${sessionsOn(day).length} sessions` : 'Open'}</small>{sessionsOn(day).slice(0, 3).map((item) => <em key={item._id}>{new Date(item.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {item.topicTitle}</em>)}</button>)}</div>}{calendarView === 'day' && <div className="calendar-day-view">{forDate.length ? forDate.map((item) => <button className={`calendar-day-event schedule-${item.status}`} key={item._id} onClick={() => setChangeItem(item)}><span>{new Date(item.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – {new Date(item.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span><b>{item.topicTitle}</b><small>{item.courseTitle} · {item.status}</small></button>) : <div className="calendar-day-empty"><CalendarDays size={21} /><b>A little open space.</b><p>No sessions are scheduled for this day.</p><button className="text-button" onClick={() => setFormOpen(true)}>Add a session <ArrowRight size={13} /></button></div>}</div>}<div className="calendar-legend"><span><i className="legend-today" /> Today</span><span><i className="legend-session" /> Planned learning</span><span className="week-hours">{weekHours.toFixed(1)}h scheduled this week</span></div></section>
      <section className="day-schedule-panel"><div className="day-schedule-title"><div><span className="panel-overline">YOUR SELECTED DAY</span><h2>{selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h2></div><button className="icon-button" onClick={() => setFormOpen(true)} aria-label="Add session on this day"><Plus size={17} /></button></div>{forDate.length ? <div className="day-schedule-list">{forDate.map((item) => <article className={`schedule-item schedule-${item.status}`} key={item._id}><div className="schedule-time"><b>{new Date(item.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b><span>{Math.round((new Date(item.endsAt).getTime() - new Date(item.startsAt).getTime()) / 60000)} min</span></div><div className="schedule-item-line" /><div className="schedule-item-copy"><StatusPill color={item.status === 'completed' ? 'mint' : item.status === 'missed' ? 'pink' : 'lavender'}>{item.status}</StatusPill><b>{item.topicTitle}</b><small>{item.courseTitle}</small><Link className="schedule-start-link" to={`/app/courses/${item.course}?topic=${encodeURIComponent(item.topicId)}`}>Start learning <ArrowRight size={12} /></Link>{item.status === 'scheduled' && <div className="schedule-item-actions"><button onClick={() => void updateSchedule(item, { status: 'missed' })}>Missed</button><button onClick={() => setChangeItem(item)}>Edit time</button><button onClick={() => window.confirm('Remove this session from the calendar?') && void api(`/schedule/${item._id}`, { method: 'DELETE' }).then(schedule.reload).catch((reason) => setError(reason.message))}>Remove</button></div>}{item.status === 'missed' && <button className="text-button" onClick={() => { setSelectedDate(new Date()); setFormOpen(true); }}>Choose another time</button>}</div></article>)}</div> : <div className="calendar-day-empty"><CalendarDays size={21} /><b>A little open space.</b><p>No sessions are scheduled for this day. Add one or let PATHLY suggest times around your existing commitments.</p><button className="text-button" onClick={() => setFormOpen(true)}>Add a session <ArrowRight size={13} /></button></div>}</section>
    </div>}
    {proposed.length > 0 && <section className="proposal-panel"><div className="proposal-heading"><span className="proposal-icon"><Sparkles size={17} /></span><div><span className="panel-overline">A DRAFT PLAN, FOR YOU TO REVIEW</span><h2>Suggested study sessions</h2><p>These are proposals, not saved events. Add only the times that work for you.</p></div><button className="icon-button" onClick={() => setProposed([])} aria-label="Dismiss study plan"><X size={16} /></button></div><div className="proposal-list">{proposed.map((item) => <div className="proposal-item" key={item.topicId}><span className="proposal-date">{new Date(item.startsAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}<b>{new Date(item.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b></span><span className="proposal-copy"><b>{item.topicTitle}</b><small>{new Date(item.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {courses.find((course) => course._id === item.courseId)?.title}</small></span><button className="button button-outline" onClick={() => void saveProposal(item)} disabled={savingItem === item.topicId}>{savingItem === item.topicId ? 'Adding · ' : 'Add to calendar'} <Plus size={13} /></button></div>)}</div></section>}
    <div className="schedule-day-groups"><section className="day-group"><div><span className="panel-overline">A LOOK AHEAD</span><h3>Today <small>{todaySessions.length}</small></h3></div>{todaySessions.length ? todaySessions.map((item) => <Link to={`/app/courses/${item.course}?topic=${encodeURIComponent(item.topicId)}`} key={item._id}><span>{new Date(item.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span><b>{item.topicTitle}</b><small>{item.courseTitle}</small></Link>) : <p>No sessions planned for today.</p>}</section><section className="day-group"><div><span className="panel-overline">KEEP IT GENTLE</span><h3>Tomorrow <small>{tomorrowSessions.length}</small></h3></div>{tomorrowSessions.length ? tomorrowSessions.map((item) => <Link to={`/app/courses/${item.course}?topic=${encodeURIComponent(item.topicId)}`} key={item._id}><span>{new Date(item.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span><b>{item.topicTitle}</b><small>{item.courseTitle}</small></Link>) : <p>Tomorrow is yours to shape.</p>}</section><section className="day-group"><div><span className="panel-overline">A LITTLE FURTHER OUT</span><h3>Upcoming days <small>{upcoming.length}</small></h3></div>{upcoming.length ? upcoming.map((item) => <Link to={`/app/courses/${item.course}?topic=${encodeURIComponent(item.topicId)}`} key={item._id}><span>{new Date(item.startsAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><b>{item.topicTitle}</b><small>{item.courseTitle}</small></Link>) : <p>Your next planned session will meet you when you're ready.</p>}</section></div>
    <AnimatePresence>{formOpen && <ScheduleForm courses={courses} selectedDate={selectedDate} onClose={() => setFormOpen(false)} onSave={saveManual} />}</AnimatePresence>
    <AnimatePresence>{changeItem && <ScheduleChangeDialog item={changeItem} saving={savingItem === changeItem._id} onClose={() => setChangeItem(null)} onSave={saveChange} />}</AnimatePresence>
  </div>;
}

function ScheduleForm({ courses, selectedDate, onClose, onSave }: { courses: Course[]; selectedDate: Date; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  const [courseId, setCourseId] = useState(courses[0]?._id ?? '');
  const course = courses.find((item) => item._id === courseId);
  const topics = course?.phases?.flatMap((phase) => phase.modules.flatMap((module) => module.topics)) ?? [];
  const start = new Date(selectedDate);
  start.setHours(18, 0, 0, 0);
  const end = new Date(start.getTime() + 45 * 60_000);
  const localInput = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return <motion.div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add a study session" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.form className="schedule-form-modal" onSubmit={onSave} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.28, ease: pathlyEase }}><div className="modal-heading"><div><span className="eyebrow">MAKE A LITTLE ROOM</span><h2>Add a study session</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={17} /></button></div><label>Course<select name="courseId" value={courseId} onChange={(event) => setCourseId(event.target.value)} required>{courses.map((item) => <option key={item._id} value={item._id}>{item.title}</option>)}</select></label><label>Topic<select name="topicId" required>{topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></label><label>Start time<input name="startsAt" type="datetime-local" defaultValue={localInput(start)} required /></label><label>End time<input name="endsAt" type="datetime-local" defaultValue={localInput(end)} required /></label><div className="schedule-conflict-note"><LockKeyhole size={14} /> Your other sessions are checked before this is saved.</div><div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary">Save session <Check size={15} /></button></div></motion.form></motion.div>;
}

function ScheduleChangeDialog({ item, saving, onClose, onSave }: { item: ScheduleItem; saving: boolean; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  const startsAt = new Date(item.startsAt);
  const endsAt = new Date(item.endsAt);
  const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const timeValue = (date: Date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return <motion.div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Edit ${item.topicTitle} schedule`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.form className="schedule-form-modal schedule-change-modal" onSubmit={onSave} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.28, ease: pathlyEase }}>
    <div className="modal-heading"><div><span className="eyebrow">ADJUST YOUR ROUTINE</span><h2>{item.topicTitle}</h2><p>{item.courseTitle}</p></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={17} /></button></div>
    <label>Apply this change<select name="mode" defaultValue="one-day"><option value="one-day">This scheduled day only</option><option value="permanent">This and future sessions</option><option value="custom">Selected date or date range</option></select></label>
    <label>Session date<input type="date" name="date" defaultValue={dateValue(startsAt)} required /></label>
    <div className="schedule-change-times"><label>Start time<input type="time" name="startTime" defaultValue={timeValue(startsAt)} required /></label><label>End time<input type="time" name="endTime" defaultValue={timeValue(endsAt)} required /></label></div>
    <details className="schedule-custom-range"><summary>Choose custom dates (optional)</summary><label>Specific dates, comma separated<input name="dates" placeholder="2026-11-05, 2026-11-12" /></label><div className="schedule-change-times"><label>From<input type="date" name="startDate" /></label><label>Through<input type="date" name="endDate" /></label></div></details>
    <div className="schedule-conflict-note"><LockKeyhole size={14} /> PATHLY checks other sessions before applying a change. If this option is unavailable, no dates will be changed.</div>
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving · ' : 'Apply change'} <Check size={15} /></button></div>
  </motion.form></motion.div>;
}

export function ProgressPage() {
  const reduceMotion = useReducedMotion();
  const { data, loading, error, reload } = useRemote<any>('/progress');
  const navigate = useNavigate();
  const activityLast7 = useMemo(() => {
    if (!data?.activity) return [];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 6);
    const cutoffKey = cutoff.toISOString().slice(0, 10);
    return data.activity.filter((item: any) => item._id >= cutoffKey);
  }, [data?.activity]);
  const weeklyTopics = activityLast7.reduce((sum: number, item: any) => sum + (Number(item.topics) || 0), 0);
  const recentAttempts = (data?.attempts ?? []).slice(0, 5);
  const reviewAttempts = recentAttempts.filter((attempt: any) => Number(attempt.score) < 70);
  const strongestCourse = [...(data?.courseProgress ?? [])].sort((a: any, b: any) => b.progress - a.progress)[0];
  const navigateToCourse = (courseId: string) => navigate(`/app/progress/courses/${courseId}`);
  return <div className="page-content progress-page">
    <PageHeader eyebrow="THE GROWTH YOU CAN SEE" title="Progress" description="A picture of what you've actually practiced, completed, and learned along the way." />
    {loading && <LoadingPanel text="Gathering your learning history · " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && <>
      <div className="progress-summary"><MetricTile label="Completed topics" value={data.summary.completedTopics} detail={`of ${data.summary.totalTopics} topics across your courses`} icon={CheckCircle2} tone="mint" /><MetricTile label="Study time" value={`${data.summary.studyHours}h`} detail="counted from completed learning" icon={Clock3} tone="violet" /><MetricTile label="Learning streak" value={`${data.summary.streakDays} days`} detail="consecutive active days" icon={Flame} tone="gold" /><MetricTile label="Average test score" value={data.summary.averageTestScore === null ? '—' : `${data.summary.averageTestScore}%`} detail={`${data.attempts.length} saved attempts`} icon={Target} tone="pink" /></div>
      <section className="gamification-panel" aria-label="Your learning rewards">
        <div className="gamification-top"><div><span className="panel-overline">YOUR LEARNING JOURNEY</span><h2>Level up with every step</h2><p>Earn experience through completed topics, assessments and focused study.</p></div><div className="xp-total"><span>YOUR XP</span><strong>{data.gamification?.xp ?? 0} <small>XP</small></strong></div></div>
        <div className="level-track"><div className="level-labels"><b>Level {data.gamification?.level ?? 1}</b><span>{data.gamification?.xpToNextLevel ?? 250} XP to next level</span></div><div className="level-progress"><span style={{ width: `${data.gamification?.levelProgress ?? 0}%` }} /></div></div>
        <div className="challenge-card"><span className="challenge-icon">⚡</span><div className="challenge-copy"><span className="panel-overline">DAILY CHALLENGE</span><b>{data.gamification?.dailyChallenge?.title ?? 'Make progress today'}</b><small>{data.gamification?.dailyChallenge?.description ?? 'Complete one learning topic today.'}</small></div><span className={`challenge-status ${data.gamification?.dailyChallenge?.completed ? 'is-done' : ''}`}>{data.gamification?.dailyChallenge?.completed ? 'Completed ✓' : `${data.gamification?.dailyChallenge?.progress ?? 0}/1 done`}</span></div>
        <div className="badge-heading"><div><span className="panel-overline">MILESTONES</span><h3>Achievement badges</h3></div><span>{data.gamification?.unlockedBadges ?? 0}/{data.gamification?.badges?.length ?? 6} unlocked</span></div>
        <div className="badge-grid">{(data.gamification?.badges ?? []).map((badge: any) => <article className={`reward-badge ${badge.unlocked ? 'badge-unlocked' : 'badge-locked'}`} key={badge.id}><span className="reward-badge-icon">{badge.unlocked ? badge.icon : '🔒'}</span><div><b>{badge.title}</b><small>{badge.description}</small></div><span className="badge-state">{badge.unlocked ? 'Unlocked' : 'Locked'}</span></article>)}</div>
      </section>
      <section className="learning-insights" aria-label="Learning insights"><div className="insights-heading"><div><span className="panel-overline">YOUR LAST 7 DAYS</span><h2>Learning insights</h2><p>Small signals that help you decide what to do next.</p></div><span className="insights-badge"><Sparkles size={13} /> PERSONAL SUMMARY</span></div><div className="insights-grid"><article className="insight-card insight-violet"><span className="insight-icon"><ChartNoAxesCombined size={17} /></span><small>Topics completed</small><strong>{weeklyTopics}</strong><p>{weeklyTopics ? 'You made measurable progress this week.' : 'Complete a lesson to start building your weekly trend.'}</p></article><article className="insight-card insight-mint"><span className="insight-icon"><Award size={17} /></span><small>Most advanced course</small><strong className="insight-course-name">{strongestCourse?.title ?? 'Not available yet'}</strong><p>{strongestCourse ? `${strongestCourse.progress}% complete · ${strongestCourse.completedTopics} topics finished` : 'Save a roadmap to see course-level progress.'}</p>{strongestCourse && <button type="button" className="insight-action" onClick={() => navigateToCourse(strongestCourse.courseId)}>View course report <ArrowRight size={13} /></button>}</article><article className="insight-card insight-gold"><span className="insight-icon"><Lightbulb size={17} /></span><small>Suggested review</small><strong>{reviewAttempts.length ? `${reviewAttempts.length} test${reviewAttempts.length === 1 ? '' : 's'} to revisit` : 'Keep it up'}</strong><p>{reviewAttempts.length ? 'Recent scores below 70% may benefit from another lesson and practice attempt.' : recentAttempts.length ? 'Your recent attempts show no urgent review flags.' : 'Your first assessment will help identify topics to strengthen.'}</p>{reviewAttempts.length > 0 && <span className="insight-review-list">{reviewAttempts.slice(0, 2).map((attempt: any) => <span key={attempt._id}>{attempt.assessment?.title ?? 'Assessment'} · {attempt.score}%</span>)}</span>}</article></div></section>
      <div className="progress-main-grid"><section className="progress-chart-panel"><div className="panel-heading"><div><span className="panel-overline">THE HABIT OF SHOWING UP</span><h2>Your learning activity</h2></div><span className="chart-period">LAST 30 DAYS</span></div>{data.activity.length ? <div className="progress-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.activity} margin={{ top: 12, right: 10, left: -20, bottom: 0 }}><CartesianGrid vertical={false} stroke="rgba(210,197,245,.09)" /><XAxis dataKey="_id" tickFormatter={(value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} stroke="#8f849f" tickLine={false} axisLine={false} fontSize={10} interval="preserveStartEnd" /><YAxis allowDecimals={false} stroke="#8f849f" tickLine={false} axisLine={false} fontSize={10} /><Tooltip contentStyle={{ background: '#252039', border: '1px solid rgba(200,177,255,.18)', borderRadius: 12, color: '#f5f1fa', fontSize: 12 }} formatter={(value) => [`${value} topics`, 'Completed']} /><Bar dataKey="topics" fill="#9b7bff" radius={[5, 5, 0, 0]} maxBarSize={28} isAnimationActive={!reduceMotion} animationDuration={1000} /></BarChart></ResponsiveContainer></div> : <EmptyState icon={ChartNoAxesCombined} title="Your story starts with a completed topic." description="When you complete a lesson, your real learning activity will appear here." />}</section><section className="streak-panel"><span className="streak-sun"><Flame size={21} /></span><span className="panel-overline">KEEP YOUR OWN PACE</span><strong>{data.summary.streakDays}</strong><b>{data.summary.streakDays === 1 ? 'active day' : 'active days'}</b><p>Your streak is calculated from recorded topic completions · not just opening the app.</p><Link to="/app/courses" className="text-link">Find your next step <ArrowRight size={14} /></Link></section></div>
      <section className="course-progress-section"><div className="section-title-row"><div><span className="panel-overline">ALL OF YOUR LEARNING PATHS</span><h2>Course progress</h2></div><Link to="/app/courses" className="text-link">Open courses <ArrowRight size={14} /></Link></div>{data.courseProgress.length ? <div className="progress-course-list">{data.courseProgress.map((course: any, index: number) => <button className="progress-course-row" key={course.courseId} onClick={() => navigate(`/app/progress/courses/${course.courseId}`)}><span className={`progress-course-index idx-${index % 3}`}>0{index + 1}</span><span className="progress-course-info"><b>{course.title}</b><small>{course.completedTopics} of {course.totalTopics} topics completed</small></span><ProgressBar value={course.progress} /><b className="progress-course-percent">{course.progress}%</b><ArrowRight size={15} /></button>)}</div> : <EmptyState icon={BookOpen} title="Your first course is waiting for a roadmap." description="A saved roadmap automatically creates a connected course." action={<Link to="/app/chat" className="button button-outline">Create a roadmap</Link>} />}</section>
      <section className="recent-learning-section"><div className="section-title-row"><div><span className="panel-overline">A RECORD OF THE LITTLE WINS</span><h2>Recent completions</h2></div></div>{data.recentCompletions.length ? <div className="completion-timeline">{data.recentCompletions.map((item: any) => <div className="completion-row" key={item._id}><span className="completion-tick"><Check size={13} /></span><div><b>Topic completed</b><small>{new Date(item.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}{item.minutesSpent ? ` · ${item.minutesSpent} minutes` : ''}</small></div><span className="completion-duration">{item.minutesSpent ? `${item.minutesSpent} min` : ''}</span></div>)}</div> : <p className="muted-copy">There is no completed learning activity yet. That's okay | everyone starts somewhere.</p>}</section>
      <section className="assessment-progress-section"><div className="section-title-row"><div><span className="panel-overline">PRACTICE, WITH ROOM TO GROW</span><h2>Assessment history</h2></div><Link to="/app/tests" className="text-link">All test attempts <ArrowRight size={14} /></Link></div>{data.attempts.length ? <div className="attempt-table">{data.attempts.slice(0, 5).map((attempt: any) => <div className="attempt-row" key={attempt._id}><span className={`attempt-score ${attempt.score >= 70 ? 'score-good' : 'score-review'}`}>{attempt.score}%</span><span><b>{attempt.assessment?.title ?? 'Topic test'}</b><small>{new Date(attempt.submittedAt).toLocaleDateString()}</small></span><span>{attempt.correctCount}/{attempt.totalQuestions} correct</span></div>)}</div> : <EmptyState icon={Target} title="A test is a chance to notice what stuck." description="Topic tests are saved here after you complete one in a course workspace." />}</section>
      <div className="achievement-strip"><span className="achievement-medal"><Award size={18} /></span><div><span className="panel-overline">MILESTONES YOU'VE EARNED</span><b>{data.achievements.length ? `${data.achievements.length} recorded learning milestone${data.achievements.length === 1 ? '' : 's'}` : 'The first milestone is yours to make.'}</b><small>{data.achievements.slice(0, 3).map((achievement: any) => achievement.title).join(' · ') || 'Each achievement comes from real learning activity.'}</small></div></div>
    </>}
  </div>;
}

export function CourseProgressPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useRemote<{ course: { id: string; title: string }; topics: Array<Topic & { status: string }> }>(`/progress/courses/${id}`);
  return <div className="page-content course-progress-page">
    <button className="back-link" onClick={() => navigate('/app/progress')}><ArrowLeft size={14} /> All progress</button>
    {loading && <LoadingPanel text="Opening your course report · " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && data && <>
      <PageHeader eyebrow="A CLOSER LOOK AT YOUR LEARNING" title={data.course.title} description="Your course topics, with completion based on saved learning events." />
      <div className="course-report-list">{data.topics.map((topic, index) => <div className={`course-report-row ${topic.status === 'completed' ? 'report-complete' : ''}`} key={topic.id}><span className="report-index">{topic.status === 'completed' ? <Check size={14} /> : String(index + 1).padStart(2, '0')}</span><span className="report-topic"><b>{topic.title}</b><small>{topic.estimatedMinutes} min · {topic.status === 'completed' ? 'Completed' : 'Not completed yet'}</small></span><StatusPill color={topic.status === 'completed' ? 'mint' : 'lavender'}>{topic.status}</StatusPill></div>)}</div>
      <Link to={`/app/courses/${data.course.id}`} className="button button-primary">Return to course <ArrowRight size={15} /></Link>
    </>}
  </div>;
}

export function TestsPage() {
  const { data, loading, error, reload } = useRemote<{ attempts: TestHistoryAttempt[] }>('/tests/history');
  const attempts = data?.attempts ?? [];
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [details, setDetails] = useState<TestAttemptDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [detailsReload, setDetailsReload] = useState(0);
  const [retakeAssessment, setRetakeAssessment] = useState<TestAssessment | null>(null);
  const [retakeLoading, setRetakeLoading] = useState(false);
  const [retakeError, setRetakeError] = useState('');
  useEffect(() => {
    if (!selectedAttemptId) {
      setDetails(null);
      setDetailsError('');
      setDetailsLoading(false);
      return;
    }
    let active = true;
    setDetails(null);
    setDetailsError('');
    setDetailsLoading(true);
    api<TestAttemptDetails>(`/tests/attempts/${selectedAttemptId}`)
      .then((response) => { if (active) setDetails(response); })
      .catch((reason) => { if (active) setDetailsError(reason instanceof Error ? reason.message : 'Could not load this test review.'); })
      .finally(() => { if (active) setDetailsLoading(false); });
    return () => { active = false; };
  }, [selectedAttemptId, detailsReload]);
  const startRetake = async () => {
    if (!selectedAttemptId) return;
    setRetakeLoading(true);
    setRetakeError('');
    setRetakeAssessment(null);
    try {
      const response = await post<{ assessment: TestAssessment }>(`/tests/attempts/${selectedAttemptId}/retake`, {});
      setRetakeAssessment(response.assessment);
    } catch (reason) {
      setRetakeError(reason instanceof Error ? reason.message : 'Could not prepare your retake.');
    } finally {
      setRetakeLoading(false);
    }
  };

  return <div className="page-content">
    <PageHeader eyebrow="PRACTICE MAKES IT CLEARER" title="Tests" description="A history of your topic assessments and what you learned from each one." actions={<Link className="button button-outline" to="/app/courses"><BookOpen size={15} /> Find a topic test</Link>} />
    {loading && <LoadingPanel text="Finding your test history · " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && !attempts.length && <EmptyState icon={CircleHelp} title="A first test is a good next step." description="Open one of your courses, choose a topic, and ask PATHLY to create a test from what you studied." action={<Link className="button button-outline" to="/app/courses">Explore a course <ArrowRight size={15} /></Link>} />}
    {!loading && !error && !!attempts.length && <div className="tests-history">
      <div className="tests-history-head"><span>RESULT</span><span>ASSESSMENT</span><span>DATE</span><span>ANSWERS</span></div>
      {attempts.map((attempt) => {
        const isSelected = selectedAttemptId === attempt._id;
        const detailId = `test-review-${attempt._id}`;
        return <article className="test-history-item" key={attempt._id}>
          <button type="button" className="test-history-row" aria-expanded={isSelected} aria-controls={detailId} onClick={() => setSelectedAttemptId(isSelected ? null : attempt._id)}>
            <span className={`test-history-score ${attempt.score >= 70 ? 'score-good' : 'score-review'}`}>{attempt.score}<small>%</small></span>
            <span className="test-history-name"><b>{attempt.assessment?.title ?? 'Topic assessment'}</b><small>{attempt.assessment?.difficulty ?? 'Saved test'} · {attempt.totalQuestions} questions</small></span>
            <span className="test-history-date">{new Date(attempt.submittedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            <span className="test-history-correct">{attempt.correctCount} / {attempt.totalQuestions} correct <ChevronDown size={14} className={isSelected ? 'test-history-chevron is-open' : 'test-history-chevron'} /></span>
          </button>
          {isSelected && <div className="test-review-panel" id={detailId}>
            {detailsLoading && <LoadingPanel text="Opening your test review · " />}
            {detailsError && <InlineError error={detailsError} onRetry={() => setDetailsReload((value) => value + 1)} />}
            {details && <div className="test-review-content">
              <div className="test-review-heading"><div><span className="panel-overline">YOUR ANSWERS</span><h2>{details.assessment.title}</h2></div><span>{details.attempt.correctCount} / {details.attempt.totalQuestions} correct</span><button type="button" className="button button-outline test-retake-button" onClick={() => void startRetake()} disabled={retakeLoading}>{retakeLoading ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />}{retakeLoading ? 'Preparing retake' : 'Retake test'}</button></div>
              {retakeError && <InlineError error={retakeError} />}
              {details.review.map((item, index) => <article className={`test-review-question ${item.correct === true ? 'review-answer-correct' : item.correct === false ? 'review-answer-wrong' : 'review-answer-unknown'}`} key={`${index}-${item.question}`}>
                <div className="test-review-question-title"><span>{String(index + 1).padStart(2, '0')}</span><h3>{item.question}</h3><b>{item.correct === true ? 'Correct' : item.correct === false ? 'Review' : 'Grading unavailable'}</b></div>
                <div className="test-review-answers">
                  <div><small>Your answer</small><p>{item.selectedAnswer || 'No answer submitted'}</p></div>
                  {item.correct !== true && item.correctAnswer && <div className="test-review-correct-answer"><small>{item.correct === false ? 'Correct answer' : 'Expected answer'}</small><p>{item.correctAnswer}</p></div>}
                </div>
                {(item.feedback || item.explanation) && <p className="test-review-explanation">{item.feedback || item.explanation}</p>}
                {item.correct === null && <small className="test-review-note">This older written response was saved, but its original grading details are unavailable.</small>}
              </article>)}
            </div>}
          </div>}
        </article>;
      })}
    </div>}
    <div className="page-footnote"><LockKeyhole size={14} /> Your answers are scored and saved by the PATHLY server. Test results never automatically complete a topic.</div>
    <AnimatePresence>{retakeAssessment && <TopicTest initialAssessment={retakeAssessment} topicTitle={retakeAssessment.title} onClose={() => { setRetakeAssessment(null); reload(); }} />}</AnimatePresence>
  </div>;
}

export function SettingsPage() {
  const { data, loading, error, reload } = useRemote<{ settings: any }>('/settings');
  const settings = data?.settings ?? {};
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  useEffect(() => { if (data?.settings?.theme) applyTheme(data.settings.theme); }, [data]);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const days = form.getAll('days').map(Number);
    const settings = {
      level: String(form.get('level')),
      dailyHours: Number(form.get('dailyHours')),
      availableDays: days,
      preferredTime: String(form.get('preferredTime')),
      targetWeeks: Number(form.get('targetWeeks')),
      learningStyle: String(form.get('learningStyle')),
      language: String(form.get('language')),
      theme: String(form.get('theme')),
      notifications: {
        reminders: form.get('reminders') === 'on',
        milestones: form.get('milestones') === 'on',
        testResults: form.get('testResults') === 'on'
      },
      onboardingComplete: true
    };
    if (!days.length) { setSaveError('Choose at least one study day.'); return; }
    setSaving(true); setSaveError(''); setMessage('');
    try {
      await put('/settings', settings);
      applyTheme(settings.theme);
      setMessage('Your preferences are saved and will shape future learning plans.');
      reload();
    } catch (reason) { setSaveError(reason instanceof Error ? reason.message : 'Could not save your settings.'); }
    finally { setSaving(false); }
  };
  return <div className="page-content settings-page">
    <PageHeader eyebrow="MAKE IT WORK FOR YOU" title="Settings" description="A few thoughtful preferences can make your learning plan fit your actual week." />
    {loading && <LoadingPanel text="Loading your preferences · " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && <form className="settings-form" onSubmit={save}>
      {message && <div className="success-banner" role="status"><CheckCircle2 size={17} />{message}</div>}{saveError && <InlineError error={saveError} />}
      <section className="settings-section"><div className="settings-section-intro"><span className="settings-icon"><Target size={17} /></span><div><h2>Your learning rhythm</h2><p>How you like to learn and how much time you can make.</p></div></div><div className="settings-fields"><label>Current learning level<select name="level" defaultValue={settings.level ?? 'beginner'}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label><label>Hours on each study day<select name="dailyHours" defaultValue={settings.dailyHours ?? 1}>{[.5, 1, 1.5, 2, 3, 4, 5, 6].map((hour) => <option key={hour} value={hour}>{hour} hours</option>)}</select></label><label>Preferred learning style<select name="learningStyle" defaultValue={settings.learningStyle ?? 'mixed'}><option value="mixed">A little of everything</option><option value="hands-on">Hands-on practice</option><option value="videos">Video lessons</option><option value="documentation">Reading and documentation</option><option value="projects">Projects first</option></select></label><label>Learning language<input name="language" defaultValue={settings.language ?? 'English'} /></label><label>Target timeline (weeks)<input name="targetWeeks" type="number" min="1" max="520" defaultValue={settings.targetWeeks ?? 24} /></label></div><fieldset className="settings-day-field"><legend>Days you can usually study</legend><div className="day-picks">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) => <label className="day-pick" key={day}><input type="checkbox" name="days" value={i} defaultChecked={(settings.availableDays ?? [1, 2, 3, 4, 5]).includes(i)} />{day}</label>)}</div></fieldset><label className="settings-time">Preferred study start time<input type="time" name="preferredTime" defaultValue={settings.preferredTime ?? '18:00'} /></label></section>
      <section className="settings-section"><div className="settings-section-intro"><span className="settings-icon settings-icon-pink"><Bell size={17} /></span><div><h2>Gentle reminders</h2><p>Choose which in-app updates feel useful. External emails and push alerts are not enabled.</p></div></div><div className="settings-toggles">{[['reminders', 'Upcoming learning sessions', 'A nudge when a study time is approaching.'], ['milestones', 'Learning milestones', 'A note when you complete a topic or reach a milestone.'], ['testResults', 'Test results', 'A heads-up when your assessment is ready to review.']].map(([key, title, description]) => <label className="setting-toggle-row" key={key}><span><b>{title}</b><small>{description}</small></span><input type="checkbox" name={key} defaultChecked={settings.notifications?.[key] ?? true} /><i /></label>)}</div></section>
      <section className="settings-section"><div className="settings-section-intro"><span className="settings-icon settings-icon-blue"><Sparkles size={17} /></span><div><h2>Appearance</h2><p>Make your learning space feel comfortable to return to.</p></div></div><div className="settings-fields"><label>Theme preference<select name="theme" defaultValue={settings.theme ?? 'light'}><option value="dark">PATHLY lavender dark</option><option value="light">PATHLY clean light</option><option value="system">Match my device</option></select></label></div></section>
      <div className="settings-footer"><span><LockKeyhole size={14} /> Your preferences are private to your PATHLY account.</span><button className="button button-primary" disabled={saving}>{saving ? 'Saving preferences | ' : 'Save preferences'} <Check size={15} /></button></div>
    </form>}
    <section className="data-controls"><div><span className="settings-icon"><LockKeyhole size={16} /></span><div><h3>Your data stays yours.</h3><p>PATHLY stores your learning records in your account. Export and account deletion are not available in this baseline; ask your PATHLY administrator about data removal.</p></div></div></section>
  </div>;
}

export function ProfilePage() {
  const { data, loading, error, reload } = useRemote<any>('/profile');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const saveName = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setSaveError(''); setMessage('');
    try { await put('/profile', { name }); setEditing(false); setMessage('Your profile name was updated. Sign in again to refresh the navigation label.'); reload(); }
    catch (reason) { setSaveError(reason instanceof Error ? reason.message : 'Could not update your profile.'); }
    finally { setSaving(false); }
  };
  return <div className="page-content profile-page">
    <PageHeader eyebrow="THE PERSON BEHIND THE PROGRESS" title="Profile" description="Your learning story so far, gathered from saved milestones and activity." />
    {loading && <LoadingPanel text="Opening your profile · " />}
    {error && <InlineError error={error} onRetry={reload} />}
    {!loading && !error && data && <>
      {message && <div className="toast-message" role="status">{message}<button className="icon-button" onClick={() => setMessage('')} aria-label="Dismiss"><X size={14} /></button></div>}{saveError && <InlineError error={saveError} />}
      <section className="profile-hero"><div className="profile-avatar">{data.user.picture ? <img src={data.user.picture} alt="" /> : data.user.name?.charAt(0) || 'L'}<span><Check size={12} /></span></div><div className="profile-identity"><span className="eyebrow">YOUR PATHLY PROFILE</span>{editing ? <form className="profile-name-form" onSubmit={(event) => void saveName(event)}><input value={name} onChange={(event) => setName(event.target.value)} aria-label="Name" minLength={2} required /><button className="icon-button" aria-label="Save name" disabled={saving}><Check size={16} /></button><button className="icon-button" type="button" onClick={() => setEditing(false)} aria-label="Cancel"><X size={15} /></button></form> : <h1>{data.user.name}</h1>}<p>{data.user.email}</p><span className="profile-joined">Learning with PATHLY since {new Date(data.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span></div>{!editing && <button className="button button-outline profile-edit" onClick={() => { setName(data.user.name); setEditing(true); }}><Pencil size={14} /> Edit profile</button>}</section>
      <div className="profile-stats"><MetricTile label="Learning paths" value={data.activeRoadmaps} detail="active roadmaps" icon={RouteIcon} tone="violet" /><MetricTile label="Course spaces" value={data.courses} detail="linked to your roadmaps" icon={BookOpen} tone="mint" /><MetricTile label="Topics completed" value={data.completedTopics} detail="recorded milestones" icon={CheckCircle2} tone="pink" /><MetricTile label="Study time" value={`${data.studyHours}h`} detail="from completed learning" icon={Clock3} tone="gold" /></div>
      <div className="profile-detail-grid"><section className="profile-detail-panel"><div className="panel-heading"><div><span className="panel-overline">WHAT YOU'VE BEEN PRACTICING</span><h2>Your learning profile</h2></div><Link to="/app/settings" className="text-link">Preferences <ArrowRight size={13} /></Link></div><div className="profile-preferences"><span><small>CAREER GOALS</small><b>{data.user.preferences.careerGoals?.length ? data.user.preferences.careerGoals.join(' · ') : 'Not set yet'}</b></span><span><small>STARTING LEVEL</small><b>{data.user.preferences.level ?? 'Not set'}</b></span><span><small>LEARNING STYLE</small><b>{data.user.preferences.learningStyle ?? 'Not set'}</b></span><span><small>AVAILABLE DAYS</small><b>{(data.user.preferences.availableDays ?? []).map((day: number) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ') || 'Not set'}</b></span></div></section><section className="profile-detail-panel performance-panel"><span className="panel-overline">PRACTICE HISTORY</span><h2>A measure of what you've explored.</h2><div className="performance-score"><b>{data.averageTestScore === null ? ' | ' : `${data.averageTestScore}%`}</b><span>average test score</span></div><p>{data.testCount ? `Based on ${data.testCount} saved assessment${data.testCount === 1 ? '' : 's'}.` : 'Your test results will appear after you complete a topic assessment.'}</p><Link to="/app/tests" className="text-link">Open your test history <ArrowRight size={13} /></Link></section></div>
      <section className="profile-achievements"><div className="section-title-row"><div><span className="panel-overline">THE MILESTONES THAT ARE YOURS</span><h2>Achievements</h2></div><span className="achievement-count">{data.achievements.length} saved</span></div>{data.achievements.length ? <div className="achievement-grid">{data.achievements.map((achievement: any) => <div className="achievement-card" key={achievement._id}><span><Award size={18} /></span><b>{achievement.title}</b><small>{new Date(achievement.createdAt).toLocaleDateString()}</small></div>)}</div> : <div className="achievement-empty"><span><Award size={20} /></span><b>Your first milestone will come from your learning.</b><p>Complete a topic in a course workspace and it will be recorded here.</p></div>}</section>
    </>}
  </div>;
}

export function NotificationCenter({ onClose }: { onClose: () => void }) {
  const { data, loading, error, reload } = useRemote<{ notifications: any[]; unreadCount: number }>('/notifications');
  const [notice, setNotice] = useState('');
  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const markRead = async (id: string) => {
    try { await put(`/notifications/${id}/read`, {}); reload(); }
    catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Could not update this notification.'); }
  };
  const readAll = async () => {
    try { await put('/notifications/read-all', {}); reload(); }
    catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Could not update your notifications.'); }
  };
  return <div className="notification-popover"><div className="notification-popover-head"><div><span className="panel-overline">YOUR LEARNING NOTICES</span><b>Notifications {unreadCount ? <i>{unreadCount}</i> : ''}</b></div><div>{!!unreadCount && <button className="text-button" onClick={() => void readAll()}>Mark all read</button>}<button className="icon-button" onClick={onClose} aria-label="Close notifications"><X size={16} /></button></div></div>{notice && <InlineError error={notice} />}{loading && <LoadingPanel text="Checking for updates · " />}{error && <InlineError error={error} onRetry={reload} />}{!loading && !error && !notifications.length && <div className="notification-empty"><Bell size={20} /><b>All quiet for now.</b><span>Learning milestones and test results will appear here.</span></div>}{!loading && !!notifications.length && <div className="notification-list">{notifications.map((notification) => <button className={`notification-item ${notification.readAt ? 'read' : ''}`} onClick={() => !notification.readAt && void markRead(notification._id)} key={notification._id}><span className={`notification-type type-${notification.kind}`}><Sparkles size={14} /></span><span><b>{notification.title}</b><small>{notification.body}</small><time>{new Date(notification.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></span>{!notification.readAt && <i />}</button>)}</div>}</div>;
}


export function CareerMentorPage() {
  const [targetRole, setTargetRole] = useState('');
  const [education, setEducation] = useState('');
  const [experience, setExperience] = useState('');
  const [currentLevel, setCurrentLevel] = useState<'beginner'|'intermediate'|'advanced'>('beginner');
  const [skillsText, setSkillsText] = useState('');
  const [interests, setInterests] = useState('');
  const [assessment, setAssessment] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setAssessment(null);
    try {
      const response = await post<{ assessment: any }>('/career/mentor', {
        targetRole, education, experience, currentLevel,
        skills: skillsText.split(',').map((item) => item.trim()).filter(Boolean), interests
      });
      setAssessment(response.assessment);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create your career assessment.'); }
    finally { setBusy(false); }
  };
  return <div className="page-content career-mentor-page">
    <CareerRoleSuggestions />
    <PageHeader eyebrow="YOUR NEXT CAREER MOVE" title="AI Career Mentor" description="Understand your current strengths, identify the skills to build, and turn your career goal into practical next steps." />
    <div className="mentor-layout">
      <form className="mentor-form" onSubmit={(event) => void submit(event)}>
        <div className="mentor-form-heading"><span className="mentor-icon"><Sparkles size={20}/></span><div><h2>Build your career profile</h2><p>Share what you know today. PATHLY will create a focused assessment.</p></div></div>
        <label>Target job role<input required minLength={2} maxLength={120} value={targetRole} onChange={(e) => setTargetRole(e.target.value)} list="pathly-it-role-suggestions" placeholder="e.g. Data Analyst" /></label>
        <div className="mentor-fields-two"><label>Education<input value={education} onChange={(e) => setEducation(e.target.value)} maxLength={160} placeholder="e.g. BTech, Computer Science" /></label><label>Current level<select value={currentLevel} onChange={(e) => setCurrentLevel(e.target.value as any)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label></div>
        <label>Skills you already have<input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Python, Excel, SQL (comma separated)" /></label>
        <label>Experience or projects<textarea rows={3} value={experience} onChange={(e) => setExperience(e.target.value)} maxLength={500} placeholder="Mention internships, coursework, projects or work experience." /></label>
        <label>Career interests<textarea rows={2} value={interests} onChange={(e) => setInterests(e.target.value)} maxLength={500} placeholder="What kind of work do you enjoy?" /></label>
        {error && <InlineError error={error} />}
        <button className="button button-primary mentor-submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={16}/> Analysing your profile…</> : <><Sparkles size={16}/> Generate career assessment</>}</button>
        <p className="mentor-privacy">Your profile is sent to PATHLY's AI service to generate this assessment. It is not a hiring prediction.</p>
      </form>
      <section className="mentor-results">
        {!assessment ? <div className="mentor-empty"><span><Target size={25}/></span><h2>Your career insights will appear here</h2><p>Complete your profile and generate an assessment to see your readiness overview, skill priorities, project ideas and interview practice.</p><div className="mentor-empty-points"><span><CheckCircle2 size={15}/> Strengths and skill gaps</span><span><CheckCircle2 size={15}/> Portfolio project ideas</span><span><CheckCircle2 size={15}/> Interview preparation</span></div></div> : <>
          <div className="mentor-score-card"><div><span className="panel-overline">INDICATIVE CAREER READINESS</span><h2>{targetRole}</h2><p>{assessment.summary}</p></div><div className="mentor-score"><strong>{assessment.readinessScore}</strong><span>/ 100</span></div></div>
          <section className="mentor-result-section"><div className="section-title-row"><div><span className="panel-overline">WHAT YOU CAN BUILD ON</span><h2>Your strengths</h2></div></div><div className="mentor-chip-list">{assessment.strengths.map((item: string, i: number) => <span key={i}><CheckCircle2 size={15}/>{item}</span>)}</div></section>
          <section className="mentor-result-section"><span className="panel-overline">PRIORITY DEVELOPMENT AREAS</span><h2>Skill-gap analysis</h2><div className="mentor-gap-list">{assessment.skillGaps.map((gap: any, i: number) => <article className="mentor-gap" key={i}><div><b>{gap.skill}</b><span className={`mentor-priority priority-${gap.priority}`}>{gap.priority} priority</span></div><p>{gap.reason}</p><small><strong>Next action:</strong> {gap.action}</small></article>)}</div></section>
          <section className="mentor-result-section"><span className="panel-overline">SHOW WHAT YOU CAN DO</span><h2>Recommended portfolio projects</h2><div className="mentor-project-grid">{assessment.projects.map((project: any, i: number) => <article className="mentor-project" key={i}><span>{project.difficulty}</span><h3>{project.title}</h3><p>{project.outcome}</p><small>{project.skills.join(' · ')}</small></article>)}</div></section>
          <section className="mentor-result-section"><span className="panel-overline">PRACTICE BEFORE THE INTERVIEW</span><h2>Interview preparation</h2>{assessment.interviewQuestions.map((item: any, i: number) => <article className="mentor-interview" key={i}><b>{i+1}. {item.question}</b><p>{item.whatToCover}</p></article>)}</section>
          <section className="mentor-result-section mentor-next-steps"><span className="panel-overline">YOUR ACTION PLAN</span><h2>Start with these steps</h2><ol>{assessment.nextSteps.map((step: string, i: number) => <li key={i}>{step}</li>)}</ol></section>
          <p className="mentor-disclaimer">This is an AI-generated learning guide based on the information you provided. The readiness score is indicative, not a validated hiring assessment or guarantee of employment. Verify role requirements against current job descriptions.</p>
        </>}
      </section>
    </div>
  </div>;
}


export function MockInterviewPage() {
  const [targetRole, setTargetRole] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<'student'|'entry'|'junior'|'mid'>('student');
  const [interviewType, setInterviewType] = useState<'technical'|'behavioral'|'mixed'>('mixed');
  const [focusSkills, setFocusSkills] = useState('');
  const [interview, setInterview] = useState<any>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const start = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setInterview(null); setResults([]); setFeedback(null); setIndex(0); setAnswer('');
    try {
      const response = await post<{ interview: any }>('/career/interview/start', { targetRole, experienceLevel, interviewType, focusSkills: focusSkills.split(',').map((v) => v.trim()).filter(Boolean) });
      setInterview(response.interview);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start the interview.'); }
    finally { setBusy(false); }
  };
  const current = interview?.questions?.[index];
  const submitAnswer = async (event: FormEvent) => {
    event.preventDefault(); if (!current || !answer.trim()) return;
    setBusy(true); setError('');
    try {
      const response = await post<{ feedback: any }>('/career/interview/evaluate', { targetRole, question: current.question, answer, evaluationFocus: current.evaluationFocus });
      setFeedback(response.feedback); setResults((previous) => [...previous, { question: current.question, answer, feedback: response.feedback }]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not evaluate this answer.'); }
    finally { setBusy(false); }
  };
  const next = () => { setIndex((value) => value + 1); setAnswer(''); setFeedback(null); };
  const restart = () => { setInterview(null); setResults([]); setFeedback(null); setIndex(0); setAnswer(''); };
  const average = results.length ? Math.round(results.reduce((sum, item) => sum + item.feedback.score, 0) / results.length) : 0;
  return <div className="page-content mock-interview-page">
    <CareerRoleSuggestions />
    <PageHeader eyebrow="PRACTICE WITH PURPOSE" title="AI Mock Interview" description="Build interview confidence with role-specific questions, thoughtful feedback and practical answer improvements." />
    {!interview ? <form className="mock-setup" onSubmit={(event) => void start(event)}>
      <div className="mock-setup-intro"><span className="mock-icon"><ClipboardCheck size={22}/></span><div><h2>Set up your practice session</h2><p>Choose a role and interview style. PATHLY will prepare a focused practice round.</p></div></div>
      <div className="mock-form-grid"><label>Target job role<input required minLength={2} maxLength={120} value={targetRole} onChange={(e) => setTargetRole(e.target.value)} list="pathly-it-role-suggestions" placeholder="e.g. Data Analyst"/></label><label>Your experience<select value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value as any)}><option value="student">Student / fresher</option><option value="entry">Entry level</option><option value="junior">Junior (1–2 years)</option><option value="mid">Mid-level (3–5 years)</option></select></label><label>Interview style<select value={interviewType} onChange={(e) => setInterviewType(e.target.value as any)}><option value="mixed">Mixed interview</option><option value="technical">Technical</option><option value="behavioral">Behavioral / HR</option></select></label><label>Focus skills <span className="mock-optional">(optional)</span><input value={focusSkills} onChange={(e) => setFocusSkills(e.target.value)} placeholder="SQL, Excel, communication"/></label></div>
      {error && <InlineError error={error}/>}<button className="button button-primary" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={16}/> Preparing questions…</> : <><Sparkles size={16}/> Start mock interview</>}</button><p className="mock-note">AI feedback is a practice aid, not a formal hiring evaluation. Avoid entering confidential personal or employer information.</p>
    </form> : <div className="mock-session">
      <div className="mock-session-top"><div><span className="panel-overline">{interview.title}</span><h2>{targetRole}</h2><p>{interview.guidance}</p></div><div className="mock-progress"><strong>{Math.min(index + (feedback ? 1 : 0), interview.questions.length)}<small> / {interview.questions.length}</small></strong><span>Questions reviewed</span></div></div>
      {index >= interview.questions.length ? <section className="mock-complete"><span className="mock-icon"><Award size={25}/></span><h2>Practice round complete</h2><div className="mock-final-score">{average}<small>/100 average</small></div><p>You reviewed {results.length} answers. Use the feedback to refine your examples and practise again.</p><button className="button button-primary" onClick={restart}>Start another session</button></section> : <>
        <div className="mock-question-meta"><span>QUESTION {index + 1} OF {interview.questions.length}</span><span>{current.category}</span><span>{current.difficulty}</span></div><article className="mock-question"><h2>{current.question}</h2><p><b>What this tests:</b> {current.evaluationFocus}</p></article>
        {!feedback ? <form className="mock-answer-form" onSubmit={(event) => void submitAnswer(event)}><label htmlFor="mock-answer">Your answer</label><textarea id="mock-answer" rows={8} minLength={20} maxLength={5000} required value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Structure your response clearly. For experience-based questions, explain the situation, your action and the result…"/><div className="mock-answer-footer"><span>{answer.trim().length} characters · Minimum 20</span><button className="button button-primary" disabled={busy || answer.trim().length < 20}>{busy ? <><LoaderCircle className="spin" size={16}/> Reviewing answer…</> : 'Submit for feedback'}</button></div></form> : <section className="mock-feedback"><div className="mock-feedback-score"><strong>{feedback.score}</strong><span>/100</span><b>{feedback.verdict}</b></div><div><span className="panel-overline">AI FEEDBACK</span><p>{feedback.summary}</p></div><div className="mock-feedback-columns"><article><h3>What worked</h3><ul>{feedback.strengths.map((v: string, i: number) => <li key={i}>{v}</li>)}</ul></article><article><h3>Improve next time</h3><ul>{feedback.improvements.map((v: string, i: number) => <li key={i}>{v}</li>)}</ul></article></div><article className="mock-model-answer"><b>Example of a stronger answer</b><p>{feedback.improvedAnswer}</p></article><p className="mock-followup"><b>Possible follow-up:</b> {feedback.followUpQuestion}</p><button className="button button-primary" onClick={next}>{index + 1 === interview.questions.length ? 'View session summary' : 'Next question'} <ArrowRight size={16}/></button></section>}
      </>}
      {error && <InlineError error={error}/>}<button className="text-button mock-exit" onClick={restart}>End session and start over</button>
    </div>}
  </div>;
}


export function ResumeAnalyzerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);
  const [dragging, setDragging] = useState(false);
  const chooseFile = (candidate?: File) => {
    setError(''); setAnalysis(null);
    if (!candidate) return;
    if (candidate.type !== 'application/pdf' || !candidate.name.toLowerCase().endsWith('.pdf')) { setFile(null); setError('Please select a PDF resume.'); return; }
    if (candidate.size > 5 * 1024 * 1024) { setFile(null); setError('Your PDF must be 5 MB or smaller.'); return; }
    setFile(candidate);
  };
  const analyze = async (event: FormEvent) => {
    event.preventDefault(); if (!file || targetRole.trim().length < 2) return;
    setBusy(true); setError(''); setAnalysis(null);
    try {
      const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1] ?? ''); reader.onerror = () => reject(new Error('Could not read this PDF.')); reader.readAsDataURL(file); });
      const response = await post<{ analysis: any }>('/career/resume/analyze', { fileName: file.name, mimeType: 'application/pdf', fileData: data, targetRole: targetRole.trim(), jobDescription: jobDescription.trim() });
      setAnalysis(response.analysis);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not analyse this resume.'); }
    finally { setBusy(false); }
  };
  return <div className="page-content resume-analyzer-page">
    <CareerRoleSuggestions />
    <PageHeader eyebrow="CAREER DOCUMENT INTELLIGENCE" title="AI Resume Analyzer" description="Get evidence-based feedback on your resume, tailored to the role you want." />
    <form className="resume-analyzer-layout" onSubmit={(event) => void analyze(event)}>
      <section className="resume-upload-card">
        <div className="resume-card-heading"><span className="resume-icon"><FileText size={21}/></span><div><h2>Review your resume</h2><p>Upload a PDF and tell PATHLY what role you are targeting.</p></div></div>
        <label className={`resume-dropzone${dragging ? ' is-dragging' : ''}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files[0]); }}>
          <input type="file" accept="application/pdf,.pdf" onChange={(e) => chooseFile(e.target.files?.[0])}/>
          <UploadCloud size={30}/><strong>{file ? file.name : 'Drop your PDF resume here'}</strong><span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Ready to review` : 'or click to browse · PDF only · Maximum 5 MB'}</span>
          {file && <button type="button" className="text-button resume-remove" onClick={(e) => { e.preventDefault(); setFile(null); setAnalysis(null); }}>Remove file</button>}
        </label>
        <label className="resume-field">Target job role<input required minLength={2} maxLength={120} value={targetRole} onChange={(e) => setTargetRole(e.target.value)} list="pathly-it-role-suggestions" placeholder="e.g. Data Analyst, Frontend Developer"/></label>
        <label className="resume-field">Job description <span>(optional)</span><textarea rows={5} maxLength={5000} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Paste a job description to compare your resume against its requirements…"/></label>
        {error && <InlineError error={error}/>}<button className="button button-primary resume-submit" disabled={busy || !file || targetRole.trim().length < 2}>{busy ? <><LoaderCircle className="spin" size={16}/> Reviewing resume…</> : <><Sparkles size={16}/> Analyse my resume</>}</button>
        <p className="resume-privacy">Your PDF is sent to PATHLY's secured backend for AI review. Do not upload documents containing information you do not want processed. Review the feedback before making changes.</p>
      </section>
      <section className="resume-results-card">
        {!analysis ? <div className="resume-empty"><span className="resume-empty-icon"><FileText size={26}/></span><h2>Your resume insights will appear here</h2><p>PATHLY will review role alignment, evidence, skills, clarity and structure, then suggest practical improvements.</p><div className="resume-empty-list"><span>✓ Role-specific review</span><span>✓ Strengths and improvement priorities</span><span>✓ Suggested keywords and action plan</span></div></div> : <div className="resume-results">
          <div className="resume-score-banner"><div><span className="panel-overline">RESUME REVIEW · {analysis.targetRole}</span><h2>{analysis.candidateSummary}</h2></div><div className="resume-score"><strong>{analysis.overallScore}</strong><span>/100</span></div></div>
          <section><h3>Score breakdown</h3><div className="resume-score-grid">{analysis.scoreBreakdown.map((item: any, i: number) => <article key={i}><div><b>{item.category}</b><strong>{item.score}/100</strong></div><p>{item.explanation}</p><div className="resume-meter"><i style={{width:`${item.score}%`}}/></div></article>)}</div></section>
          <section><h3>Skills detected</h3><div className="resume-skill-chips">{analysis.detectedSkills.length ? analysis.detectedSkills.map((skill: string) => <span key={skill}>{skill}</span>) : <p>No clear skills could be extracted. Check PDF readability.</p>}</div></section>
          <section><h3>What is already working</h3><ul className="resume-bullet-list">{analysis.strengths.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul></section>
          <section><h3>Priority improvements</h3><div className="resume-improvements">{analysis.improvements.map((item: any, i: number) => <article key={i}><div><b>{item.issue}</b><span className={`resume-priority ${item.priority}`}>{item.priority} priority</span></div><p>{item.recommendation}</p></article>)}</div></section>
          <section><h3>Keywords to verify</h3><p className="resume-muted">Only include these when they accurately describe your experience.</p><div className="resume-skill-chips">{analysis.missingKeywords.map((item: string) => <span key={item}>{item}</span>)}</div></section>
          {analysis.rewriteExamples.length > 0 && <section><h3>Example rewrites</h3>{analysis.rewriteExamples.map((item: any, i: number) => <article className="resume-rewrite" key={i}><b>{item.section}</b><p>{item.originalConcern}</p><blockquote>{item.improvedExample}</blockquote></article>)}</section>}
          <section><h3>Project ideas</h3><ul className="resume-bullet-list">{analysis.projectSuggestions.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul></section>
          <section><h3>Your action plan</h3><ol className="resume-action-list">{analysis.actionPlan.map((item: string, i: number) => <li key={i}>{item}</li>)}</ol></section>
          {analysis.caveats?.length > 0 && <section className="resume-caveats"><h3>Review notes</h3><ul>{analysis.caveats.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul></section>}
          <p className="resume-disclaimer">This AI review is guidance, not an official ATS score or a prediction of hiring outcomes. Verify every suggestion and never add skills or achievements you cannot support.</p>
        </div>}
      </section>
    </form>
  </div>;
}
