import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  Check,
  CheckCircle2,
  Clock3,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  FastForward,
  ArrowRight,
  Compass,
  Trophy,
  ListChecks,
  X
} from 'lucide-react';

export interface WindingTopic {
  id: string;
  title: string;
  estimatedMinutes?: number;
  introduction?: string;
  explanation?: string;
  objectives?: string[];
  subtopics?: Array<{ id?: string; title: string; explanation?: string; estimatedMinutes?: number }>;
  completionCriteria?: string[];
  exercises?: string[];
}

export interface WindingModule {
  id: string;
  name: string;
  description?: string;
  objectives?: string[];
  estimatedHours?: number;
  topics: WindingTopic[];
  phaseId?: string;
  phaseName?: string;
}

export interface WindingPhase {
  id: string;
  name: string;
  purpose?: string;
  milestone?: string;
  estimatedHours?: number;
  modules: WindingModule[];
}

export interface WindingRoadmapData {
  _id?: string;
  title: string;
  goal?: string;
  targetWeeks?: number;
  targetOutcome?: string;
  learningStrategy?: string;
  phases: WindingPhase[];
}

interface WindingRoadmapProps {
  roadmap: WindingRoadmapData;
  completedTopicIds?: string[];
  progress?: number;
  animateOnMount?: boolean;
  onExplainTopic?: (topic: WindingTopic, module: WindingModule) => void;
  onSelectTopic?: (topicId: string) => void;
  onConfirm?: () => void;
  confirmDisabled?: boolean;
  isSaving?: boolean;
  mode?: 'preview' | 'ready' | 'confirming';
}

interface ModuleNodePosition {
  module: WindingModule;
  index: number;
  displayNumber: string;
  x: number;
  y: number;
  height: number;
  topicPositions: Array<{
    topic: WindingTopic;
    index: number;
    anchorX: number;
    anchorY: number;
    cardY: number;
    isComplete: boolean;
  }>;
}

export function WindingRoadmap({
  roadmap,
  completedTopicIds = [],
  progress = 0,
  animateOnMount = true,
  onSelectTopic,
  onConfirm,
  confirmDisabled = false,
  isSaving = false,
  mode = 'ready'
}: WindingRoadmapProps) {
  const reduceMotion = useReducedMotion();

  // Flatten modules across all phases with guaranteed unique IDs
  const flatModules = useMemo(() => {
    let counter = 0;
    return (roadmap.phases || []).flatMap((phase, pIdx) =>
      (phase.modules || []).map((module, mIdx) => {
        const idx = counter;
        counter += 1;
        const modId = module.id || `mod-${pIdx}-${mIdx}`;
        return {
          ...module,
          id: modId,
          phaseId: phase.id || `phase-${pIdx}`,
          phaseName: phase.name,
          moduleGlobalIndex: idx,
          topics: (module.topics || []).map((t, tIdx) => ({
            ...t,
            id: t.id || `${modId}-t-${tIdx}`
          }))
        };
      })
    );
  }, [roadmap.phases]);

  // All topic IDs set
  const allTopicIds = useMemo(
    () => new Set(flatModules.flatMap((m) => m.topics.map((t) => t.id))),
    [flatModules]
  );

  // Collapsed modules state
  const [collapsedModuleIds, setCollapsedModuleIds] = useState<Set<string>>(new Set());
  // Selected module and topic for detail inspection
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<{ topic: WindingTopic; module: WindingModule } | null>(null);

  // Animation states
  // Stage: 0 = start, 1..N = modules, N+1 = completed
  const totalModules = flatModules.length;
  const [currentStage, setCurrentStage] = useState<number>(() =>
    !animateOnMount || reduceMotion ? totalModules + 1 : 0
  );
  const [isAnimating, setIsAnimating] = useState<boolean>(() =>
    Boolean(animateOnMount && !reduceMotion)
  );
  const [revealedModulesCount, setRevealedModulesCount] = useState<number>(() =>
    !animateOnMount || reduceMotion ? totalModules : 0
  );
  const [revealedTopics, setRevealedTopics] = useState<Set<string>>(() =>
    !animateOnMount || reduceMotion ? allTopicIds : new Set()
  );

  // Head light particle position
  const [headPos, setHeadPos] = useState<{ x: number; y: number }>({ x: 90, y: 50 });

  // Calculate coordinates for all modules, topics, and paths
  const layout = useMemo(() => {
    const START_X = 90;
    const START_Y = 50;
    const TOPIC_ROW_HEIGHT = 56;
    const MODULE_HEAD_HEIGHT = 52;

    const modulePositions: ModuleNodePosition[] = [];
    let currentY = 150;

    flatModules.forEach((module, i) => {
      // Organic serpentine sway for X position
      const x = 90 + Math.round(22 * Math.sin(i * 1.45));
      const isCollapsed = collapsedModuleIds.has(module.id);
      const visibleTopics = isCollapsed ? [] : module.topics;

      const topicsHeight = visibleTopics.length * TOPIC_ROW_HEIGHT;
      const moduleHeight = Math.max(140, MODULE_HEAD_HEIGHT + topicsHeight + 36);

      const topicPositions = visibleTopics.map((topic, tIdx) => {
        const cardY = currentY + MODULE_HEAD_HEIGHT + tIdx * TOPIC_ROW_HEIGHT;
        return {
          topic,
          index: tIdx,
          anchorX: x + 64,
          anchorY: cardY + 20,
          cardY,
          isComplete: completedTopicIds.includes(topic.id)
        };
      });

      modulePositions.push({
        module,
        index: i,
        displayNumber: String(i + 1).padStart(2, '0'),
        x,
        y: currentY,
        height: moduleHeight,
        topicPositions
      });

      currentY += moduleHeight;
    });

    const FINISH_X = 90;
    const FINISH_Y = currentY + 36;
    const totalHeight = FINISH_Y + 90;

    // Build the SVG path segments
    // Main path: Start -> Module 0 -> Module 1 -> ... -> Module N-1 -> Finish
    let mainPath = `M ${START_X} ${START_Y}`;
    const segments: Array<{ from: { x: number; y: number }; to: { x: number; y: number }; d: string }> = [];

    if (modulePositions.length > 0) {
      // Start to first module
      const first = modulePositions[0];
      const startToFirst = `C ${START_X} ${START_Y + (first.y - START_Y) * 0.5}, ${first.x} ${first.y - (first.y - START_Y) * 0.5}, ${first.x} ${first.y}`;
      mainPath += ` ${startToFirst}`;
      segments.push({
        from: { x: START_X, y: START_Y },
        to: { x: first.x, y: first.y },
        d: `M ${START_X} ${START_Y} ${startToFirst}`
      });

      // Between modules
      for (let i = 0; i < modulePositions.length - 1; i += 1) {
        const curr = modulePositions[i];
        const next = modulePositions[i + 1];
        const deltaY = next.y - curr.y;
        // Winding curve bowing outward to the left to let topics branch to the right
        const seg = `C ${curr.x - 38} ${curr.y + deltaY * 0.38}, ${next.x - 38} ${curr.y + deltaY * 0.62}, ${next.x} ${next.y}`;
        mainPath += ` ${seg}`;
        segments.push({
          from: { x: curr.x, y: curr.y },
          to: { x: next.x, y: next.y },
          d: `M ${curr.x} ${curr.y} ${seg}`
        });
      }

      // Last module to finish
      const last = modulePositions[modulePositions.length - 1];
      const deltaLast = FINISH_Y - last.y;
      const lastToFinish = `C ${last.x - 32} ${last.y + deltaLast * 0.4}, ${FINISH_X - 32} ${FINISH_Y - deltaLast * 0.4}, ${FINISH_X} ${FINISH_Y}`;
      mainPath += ` ${lastToFinish}`;
      segments.push({
        from: { x: last.x, y: last.y },
        to: { x: FINISH_X, y: FINISH_Y },
        d: `M ${last.x} ${last.y} ${lastToFinish}`
      });
    }

    return {
      startX: START_X,
      startY: START_Y,
      finishX: FINISH_X,
      finishY: FINISH_Y,
      totalHeight,
      modulePositions,
      mainPath,
      segments
    };
  }, [flatModules, collapsedModuleIds, completedTopicIds]);

  // Execute the progressive animated roadmap creation
  const skipAnimation = useCallback(() => {
    setIsAnimating(false);
    setCurrentStage(totalModules + 1);
    setRevealedModulesCount(totalModules);
    setRevealedTopics(allTopicIds);
    setHeadPos({ x: layout.finishX, y: layout.finishY });
  }, [totalModules, allTopicIds, layout.finishX, layout.finishY]);

  const replayAnimation = useCallback(() => {
    setCurrentStage(0);
    setIsAnimating(true);
    setRevealedModulesCount(0);
    setRevealedTopics(new Set());
    setHeadPos({ x: layout.startX, y: layout.startY });
  }, [layout.startX, layout.startY]);

  useEffect(() => {
    if (!animateOnMount || reduceMotion || !isAnimating) {
      setIsAnimating(false);
      setRevealedModulesCount(totalModules);
      setRevealedTopics(allTopicIds);
      setCurrentStage(totalModules + 1);
      return;
    }

    let isMounted = true;

    const runSequence = async () => {
      // Stage 1: Starting point pulse
      setCurrentStage(0);
      setHeadPos({ x: layout.startX, y: layout.startY });
      await new Promise((r) => setTimeout(r, 450));
      if (!isMounted) return;

      // Stage 2 & 3: Iterate through modules progressively
      for (let mIdx = 0; mIdx < layout.modulePositions.length; mIdx += 1) {
        if (!isMounted) return;
        const modPos = layout.modulePositions[mIdx];
        setCurrentStage(mIdx + 1);

        // Move head along segment to the module node
        setHeadPos({ x: modPos.x, y: modPos.y });
        setRevealedModulesCount((c) => Math.max(c, mIdx + 1));
        await new Promise((r) => setTimeout(r, 350));
        if (!isMounted) return;

        // Reveal topics branch-by-branch
        for (const tPos of modPos.topicPositions) {
          if (!isMounted) return;
          setRevealedTopics((prev) => new Set([...prev, tPos.topic.id]));
          await new Promise((r) => setTimeout(r, 120));
        }

        await new Promise((r) => setTimeout(r, 200));
      }

      // Stage 4: Move to finish node
      if (!isMounted) return;
      setCurrentStage(totalModules + 1);
      setHeadPos({ x: layout.finishX, y: layout.finishY });
      setRevealedModulesCount(totalModules);
      setRevealedTopics(allTopicIds);
      setIsAnimating(false);
    };

    void runSequence();

    // Safety timeout: ensure animation completes and never leaves topics hidden
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setIsAnimating(false);
        setRevealedModulesCount(totalModules);
        setRevealedTopics(allTopicIds);
        setCurrentStage(totalModules + 1);
      }
    }, (totalModules + 2) * 750 + 1000);

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
    };
  }, [animateOnMount, reduceMotion, totalModules, allTopicIds]);

  const toggleModuleCollapse = (moduleId: string) => {
    setCollapsedModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  };

  const handleTopicClick = (topic: WindingTopic, module: WindingModule) => {
    setSelectedTopic({ topic, module });
    onSelectTopic?.(topic.id);
  };


  // Status message for currently animating stage
  const stageBannerText = useMemo(() => {
    if (isAnimating) {
      if (currentStage === 0) return 'Stage 1: Establishing learning origin & pulse...';
      if (currentStage <= totalModules) {
        const currentMod = flatModules[currentStage - 1];
        return `Stage ${currentStage > 1 ? '3' : '2'}: Unfolding Module ${String(currentStage).padStart(2, '0')}: "${currentMod?.name ?? 'Learning unit'}"...`;
      }
    }
    return 'Stage 4: Your learning journey is ready!';
  }, [isAnimating, currentStage, totalModules, flatModules]);

  return (
    <div className="winding-roadmap-wrapper">
      {/* Interactive Top Banner & Animation Control */}
      <div className="winding-header">
        <div className="winding-header-info">
          <span className="panel-overline">
            <Sparkles size={13} className="sparkle-tint" />
            {mode === 'preview' ? 'GENERATED ROADMAP PREVIEW' : 'YOUR PERSONALIZED LEARNING ROUTE'}
          </span>
          <h3>{roadmap.title}</h3>
          {roadmap.goal && (
            <p className="winding-goal-caption">
              Target outcome: <strong>{roadmap.goal}</strong> · {totalModules} modules ·{' '}
              {roadmap.phases.length} phases · {roadmap.targetWeeks ?? 12} weeks
              {progress > 0 && ` · ${progress}% completed`}
            </p>
          )}
        </div>

        <div className="winding-header-controls">
          {isAnimating ? (
            <button
              type="button"
              className="button button-quiet winding-ctrl-btn"
              onClick={skipAnimation}
              title="Skip animation and display full roadmap"
            >
              <FastForward size={14} /> Skip
            </button>
          ) : (
            <button
              type="button"
              className="button button-quiet winding-ctrl-btn"
              onClick={replayAnimation}
              title="Replay journey generation sequence"
            >
              <RotateCcw size={14} /> Replay animation
            </button>
          )}
        </div>
      </div>

      {/* Animation Stage Status Strip */}
      <div className={`winding-stage-strip ${isAnimating ? 'is-animating' : 'is-ready'}`}>
        <span className="stage-pulse-beacon" />
        <span className="stage-text">{stageBannerText}</span>
        {isAnimating && (
          <div className="stage-mini-meter">
            <div
              className="stage-mini-fill"
              style={{ width: `${Math.min(100, Math.round((currentStage / (totalModules + 1)) * 100))}%` }}
            />
          </div>
        )}
      </div>

      {/* Main Roadmap Visualizer */}
      <div className="winding-canvas-scroll">
        <div
          className="winding-canvas"
          style={{
            height: `${layout.totalHeight}px`,
            minWidth: '660px',
            position: 'relative'
          }}
        >
          {/* SVG Connecting Paths Layer */}
          <svg
            className="winding-svg-layer"
            viewBox={`0 0 760 ${layout.totalHeight}`}
            style={{ width: '100%', height: `${layout.totalHeight}px` }}
          >
            <defs>
              <linearGradient id="winding-path-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#c4a7ff" />
                <stop offset="50%" stopColor="#9b7bff" />
                <stop offset="100%" stopColor="#80dccb" />
              </linearGradient>
              <filter id="winding-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Base Dotted Main Spine */}
            <path d={layout.mainPath} className="winding-main-track" />

            {/* Animated Progressive Drawn Spine */}
            <motion.path
              d={layout.mainPath}
              className="winding-main-fill"
              filter="url(#winding-glow)"
              initial={animateOnMount && !reduceMotion ? { pathLength: 0 } : { pathLength: 1 }}
              animate={{
                pathLength:
                  !isAnimating || reduceMotion
                    ? 1
                    : Math.min(1, Math.max(0, currentStage / (totalModules + 1)))
              }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />

            {/* Branch Lines from Node to Topic Cards */}
            {layout.modulePositions.map((modPos) => {
              if (collapsedModuleIds.has(modPos.module.id)) return null;

              return (
                <g key={`branch-group-${modPos.module.id}`}>
                  {modPos.topicPositions.map((topPos) => {
                    const isTopicRevealed = !isAnimating || revealedTopics.has(topPos.topic.id);

                    // Branch curve from node right edge (x+21) to topic anchor
                    const branchD = `M ${modPos.x + 21} ${modPos.y} C ${modPos.x + 48} ${modPos.y}, ${modPos.x + 48} ${topPos.anchorY}, ${topPos.anchorX} ${topPos.anchorY}`;

                    return (
                      <g key={`branch-${topPos.topic.id}`}>
                        <motion.path
                          d={branchD}
                          className={`winding-branch-path ${topPos.isComplete ? 'branch-done' : ''}`}
                          initial={animateOnMount && !reduceMotion ? { pathLength: 0, opacity: 0 } : false}
                          animate={{
                            pathLength: isTopicRevealed ? 1 : 0,
                            opacity: isTopicRevealed ? 1 : 0
                          }}
                          transition={{ duration: 0.35, ease: 'easeOut' }}
                        />
                        {/* Branch connector node dot */}
                        <circle
                          cx={topPos.anchorX}
                          cy={topPos.anchorY}
                          r="4"
                          className={`winding-branch-dot ${topPos.isComplete ? 'dot-done' : ''}`}
                          style={{ opacity: isTopicRevealed ? 1 : 0 }}
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Traveling Light Point (Active Animation Head) */}
            {isAnimating && (
              <motion.circle
                className="winding-travel-head"
                r="6.5"
                animate={{ cx: headPos.x, cy: headPos.y }}
                transition={{ duration: 0.4, ease: 'easeInOut' }}
              />
            )}
          </svg>

          {/* START Point (Stage 1) */}
          <div
            className="winding-node-wrapper start-node"
            style={{ left: `${layout.startX}px`, top: `${layout.startY}px` }}
          >
            <div className="winding-node-circle node-start">
              <Compass size={17} />
            </div>
            <div className="winding-start-label">
              <span className="node-kicker">START HERE</span>
              <b>Your starting point</b>
            </div>
          </div>

          {/* Module Nodes & Topic Trees (Stage 2 & 3) */}
          {layout.modulePositions.map((modPos) => {
            const isRevealed = !isAnimating || modPos.index < revealedModulesCount;
            const isSelected = selectedModuleId === modPos.module.id;
            const allTopicsDone =
              modPos.module.topics.length > 0 &&
              modPos.module.topics.every((t) => completedTopicIds.includes(t.id));

            return (
              <div
                key={modPos.module.id}
                className={`winding-module-row ${isRevealed ? 'is-revealed' : 'is-pending'}`}
                style={{ top: `${modPos.y}px` }}
              >
                {/* Numbered Milestone Node (Handwritten reference: circled 1, 2, 3...) */}
                <motion.button
                  type="button"
                  className={`winding-node-circle milestone-node ${allTopicsDone ? 'is-complete' : ''} ${isSelected ? 'is-selected' : ''}`}
                  style={{ left: `${modPos.x}px` }}
                  onClick={() => setSelectedModuleId(isSelected ? null : modPos.module.id)}
                  aria-label={`Module ${modPos.displayNumber}: ${modPos.module.name}`}
                  initial={animateOnMount && !reduceMotion ? { scale: 0, opacity: 0 } : false}
                  animate={{ scale: isRevealed ? 1 : 0, opacity: isRevealed ? 1 : 0 }}
                  transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                >
                  {allTopicsDone ? (
                    <Check size={16} className="milestone-check" />
                  ) : (
                    <span className="milestone-number">{modPos.displayNumber}</span>
                  )}
                </motion.button>

                {/* Module Header Details */}
                <div
                  className="winding-module-header"
                  style={{ left: `${modPos.x + 38}px` }}
                >
                  <div className="module-title-line">
                    <span className="module-phase-tag">{modPos.module.phaseName ?? 'Core Module'}</span>
                    <button
                      type="button"
                      className="module-toggle-pill"
                      onClick={() => toggleModuleCollapse(modPos.module.id)}
                      title={collapsedModuleIds.has(modPos.module.id) ? 'Expand topics' : 'Collapse topics'}
                    >
                      {collapsedModuleIds.has(modPos.module.id) ? (
                        <>
                          <ChevronDown size={12} /> {modPos.module.topics.length} topics
                        </>
                      ) : (
                        <>
                          <ChevronUp size={12} /> collapse
                        </>
                      )}
                    </button>
                  </div>
                  <h4
                    className="module-name-heading"
                    onClick={() => setSelectedModuleId(isSelected ? null : modPos.module.id)}
                  >
                    {modPos.module.name}
                  </h4>
                  <div className="module-meta-row">
                    <span>
                      <Clock3 size={11} /> {modPos.module.estimatedHours ?? 4}h
                    </span>
                    <span>
                      <ListChecks size={11} /> {modPos.module.topics.length} topics
                    </span>
                    {allTopicsDone && <span className="module-done-badge">Module completed</span>}
                  </div>
                </div>

                {/* Expanded Module Details Card */}
                {isSelected && (
                  <motion.div
                    className="winding-module-detail-card"
                    style={{ left: `${modPos.x + 38}px`, top: '48px' }}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                  >
                    <div className="module-detail-head">
                      <b>Module Summary</b>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => setSelectedModuleId(null)}
                        aria-label="Close module details"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    {modPos.module.description && <p>{modPos.module.description}</p>}
                    {modPos.module.objectives && modPos.module.objectives.length > 0 && (
                      <div className="module-objectives">
                        <small>KEY OBJECTIVES:</small>
                        <ul>
                          {modPos.module.objectives.map((obj, oi) => (
                            <li key={oi}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* Branching Topic Cards (Handwritten reference: branch tree) */}
                <div className="winding-topics-column">
                  {modPos.topicPositions.map((topPos) => {
                    const isTopicRevealed = !isAnimating || revealedTopics.has(topPos.topic.id);
                    const isTopicSelected = selectedTopic?.topic.id === topPos.topic.id;

                    return (
                      <motion.div
                        key={topPos.topic.id}
                        className={`winding-topic-card ${topPos.isComplete ? 'is-complete' : ''} ${isTopicSelected ? 'is-selected' : ''}`}
                        style={{
                          left: `${topPos.anchorX + 10}px`,
                          top: `${topPos.cardY - modPos.y}px`
                        }}
                        initial={animateOnMount && !reduceMotion ? { opacity: 0, x: -14 } : false}
                        animate={{
                          opacity: isTopicRevealed ? 1 : 0,
                          x: isTopicRevealed ? 0 : -14
                        }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                        onClick={() => handleTopicClick(topPos.topic, modPos.module)}
                      >
                        <div className="topic-card-indicator">
                          {topPos.isComplete ? (
                            <CheckCircle2 size={14} className="topic-check-icon" />
                          ) : (
                            <span className="topic-branch-tick">
                              {topPos.index === modPos.topicPositions.length - 1 ? '└' : '├'}
                            </span>
                          )}
                        </div>

                        <div className="topic-card-body">
                          <b className="topic-title">{topPos.topic.title}</b>
                          <span className="topic-meta">
                            <Clock3 size={10} /> {topPos.topic.estimatedMinutes ?? 25} min
                            {topPos.topic.subtopics && topPos.topic.subtopics.length > 0 && (
                              <span> · {topPos.topic.subtopics.length} concepts</span>
                            )}
                          </span>
                        </div>

                      </motion.div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* FINISH Point (Stage 4) */}
          <div
            className={`winding-node-wrapper finish-node ${currentStage > totalModules ? 'finish-active' : ''}`}
            style={{ left: `${layout.finishX}px`, top: `${layout.finishY}px` }}
          >
            <div className="winding-node-circle node-finish">
              <Trophy size={17} />
            </div>
            <div className="winding-finish-label">
              <span className="node-kicker kicker-gold">GOAL ACHIEVED</span>
              <b>{roadmap.goal ? `Mastery in ${roadmap.goal}` : 'Your destination reached'}</b>
              <small>All {totalModules} milestone units connected</small>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Topic Inspector Modal / Bottom Sheet */}
      <AnimatePresence>
        {selectedTopic && (
          <motion.div
            className="winding-topic-inspector"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
          >
            <div className="inspector-head">
              <span className="panel-overline">
                MODULE: {selectedTopic.module.name} · TOPIC PREVIEW
              </span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setSelectedTopic(null)}
                aria-label="Close inspector"
              >
                <X size={14} />
              </button>
            </div>
            <h4>{selectedTopic.topic.title}</h4>
            {selectedTopic.topic.introduction && (
              <p className="inspector-intro">{selectedTopic.topic.introduction}</p>
            )}
            {selectedTopic.topic.subtopics && selectedTopic.topic.subtopics.length > 0 && (
              <div className="inspector-subtopics">
                <small>SUB-CONCEPTS COVERED:</small>
                <div className="subtopic-chips">
                  {selectedTopic.topic.subtopics.map((sub, sIdx) => (
                    <span key={sIdx} className="subtopic-chip">
                      {sub.title}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="inspector-actions">

              <button
                type="button"
                className="button button-outline button-small"
                onClick={() => setSelectedTopic(null)}
              >
                Close
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stage 4 Completion Action Footer */}
      {(!isAnimating || currentStage > totalModules) && (
        <motion.div
          className="winding-completion-footer"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="completion-copy">
            <span className="panel-overline">
              <CheckCircle2 size={13} className="mint-tint" /> READY FOR ACTION
            </span>
            <h4>Your learning journey is mapped & verified.</h4>
            <p>
              Each milestone contains step-by-step topics structured around your current level and available study hours.
            </p>
          </div>

          <div className="completion-actions">
            {onConfirm && mode === 'preview' && (
              <button
                type="button"
                className="button button-primary button-large glow-cta"
                onClick={onConfirm}
                disabled={confirmDisabled || isSaving}
              >
                {isSaving ? (
                  <>Saving your roadmap...</>
                ) : (
                  <>
                    Confirm & Save this Roadmap <ArrowRight size={17} />
                  </>
                )}
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}

