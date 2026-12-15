import { lazy, Suspense, useEffect, useRef, useState, createContext, useContext, type FormEvent } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown, ArrowLeft, ArrowRight, Bell, BookOpen, Check, ChevronDown, Compass,
  LayoutDashboard, LogOut, Menu, MessageCircle, Route as RouteIcon,
  Sparkles, Target, X, CalendarDays, ChartNoAxesCombined, Settings, UserRound, ClipboardCheck
} from 'lucide-react';
import { api, apiUrl, post, put } from './api';
import {
  AmbientParticles,
  DrawnPath,
  FloatingElement,
  PageTransition,
  Reveal,
  Stagger,
  pathlyEase
} from './motion';

const ChatPage = lazy(() => import('./pages').then((pages) => ({ default: pages.ChatPage })));
const CoursePage = lazy(() => import('./pages').then((pages) => ({ default: pages.CoursePage })));
const CourseProgressPage = lazy(() => import('./pages').then((pages) => ({ default: pages.CourseProgressPage })));
const CoursesPage = lazy(() => import('./pages').then((pages) => ({ default: pages.CoursesPage })));
const NotificationCenter = lazy(() => import('./pages').then((pages) => ({ default: pages.NotificationCenter })));
const OverviewPage = lazy(() => import('./pages').then((pages) => ({ default: pages.OverviewPage })));
const ProfilePage = lazy(() => import('./pages').then((pages) => ({ default: pages.ProfilePage })));
const ProgressPage = lazy(() => import('./pages').then((pages) => ({ default: pages.ProgressPage })));
const RoadmapDetailPage = lazy(() => import('./pages').then((pages) => ({ default: pages.RoadmapDetailPage })));
const RoadmapsPage = lazy(() => import('./pages').then((pages) => ({ default: pages.RoadmapsPage })));
const SchedulePage = lazy(() => import('./pages').then((pages) => ({ default: pages.SchedulePage })));
const SettingsPage = lazy(() => import('./pages').then((pages) => ({ default: pages.SettingsPage })));
const TestsPage = lazy(() => import('./pages').then((pages) => ({ default: pages.TestsPage })));
const JobsPage = lazy(() => import('./pages').then((pages) => ({ default: pages.JobsPage })));
const InterviewsPage = lazy(() => import('./pages').then((pages) => ({ default: pages.InterviewsPage })));
const LearningStudioPage = lazy(() => import('./pages').then((pages) => ({ default: pages.LearningStudioPage })));
const JobTrackerPage = lazy(() => import('./JobTrackerPage'));
const JobMatcherPage = lazy(() => import('./JobMatcherPage'));
const CareerDevelopmentPlannerPage = lazy(() => import('./CareerDevelopmentPlannerPage'));
const LearningRecommendationsPage = lazy(() => import('./LearningRecommendationsPage'));

export type AppUser = {
  _id: string;
  name: string;
  email: string;
  picture: string;
  preferences: Record<string, any>;
  createdAt: string;
};

const UserContext = createContext<AppUser | null>(null);
export const useAppUser = () => useContext(UserContext);

const navItems = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/chat', label: 'Roadmap creator', icon: MessageCircle },
  { to: '/app/roadmaps', label: 'Roadmaps', icon: RouteIcon },
  { to: '/app/courses', label: 'Courses', icon: BookOpen },
  { to: '/app/learn', label: 'Learning studio', icon: Sparkles },
  { to: '/app/jobs', label: 'Find jobs', icon: Target },
  { to: '/app/interviews', label: 'Mock interviews', icon: MessageCircle },
  { to: '/app/job-tracker', label: 'Job tracker', icon: Target },
  { to: '/app/job-matcher', label: 'Job matcher', icon: Compass },
  { to: '/app/career-planner', label: 'Career planner', icon: ChartNoAxesCombined },
  { to: '/app/learning-recommendations', label: 'Learning recommendations', icon: BookOpen },
  { to: '/app/timetable', label: 'Timetable', icon: CalendarDays },
  { to: '/app/progress', label: 'Progress', icon: ChartNoAxesCombined },
  { to: '/app/tests', label: 'Tests', icon: ClipboardCheck },
  { to: '/app/settings', label: 'Settings', icon: Settings },
  { to: '/app/profile', label: 'Profile', icon: UserRound }
];

type SessionResponse = { authenticated: boolean; googleConfigured: boolean; user?: AppUser };

function CursorOrb() {
  const orb = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const particles = useRef<Array<HTMLSpanElement | null>>([]);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || window.matchMedia('(pointer: coarse)').matches) return;
    let frame = 0;
    let x = window.innerWidth / 2, y = window.innerHeight / 2;
    let targetX = x, targetY = y;
    let scale = 1, targetScale = 1;
    const positions = Array.from({ length: 3 }, () => ({ x, y }));

    const animate = () => {
      frame = 0;
      x += (targetX - x) * 0.14;
      y += (targetY - y) * 0.14;
      scale += (targetScale - scale) * 0.16;
      let needsFrame =
        Math.abs(targetX - x) > 0.1 ||
        Math.abs(targetY - y) > 0.1 ||
        Math.abs(targetScale - scale) > 0.01;

      if (orb.current) orb.current.style.transform = `translate3d(${x - 12}px, ${y - 12}px, 0) scale(${scale})`;
      if (trail.current) trail.current.style.transform = `translate3d(${x - 34}px, ${y - 34}px, 0)`;

      positions.forEach((point, index) => {
        const previous = index === 0 ? { x, y } : positions[index - 1];
        const deltaX = previous.x - point.x;
        const deltaY = previous.y - point.y;
        if (Math.abs(deltaX) > 0.1 || Math.abs(deltaY) > 0.1) needsFrame = true;
        point.x += deltaX * (index === 0 ? 0.2 : 0.14);
        point.y += deltaY * (index === 0 ? 0.2 : 0.14);
        const particle = particles.current[index];
        if (particle) particle.style.transform = `translate3d(${point.x - 3}px, ${point.y - 3}px, 0) scale(${scale * (1 - index * 0.15)})`;
      });

      if (needsFrame) frame = requestAnimationFrame(animate);
    };

    const scheduleAnimation = () => {
      if (!frame) frame = requestAnimationFrame(animate);
    };

    const move = (event: PointerEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      targetScale = event.target instanceof Element && Boolean(event.target.closest('button,a,input,select,textarea,.interactive')) ? 1.6 : 1;
      scheduleAnimation();
    };

    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, [reduceMotion]);

  if (reduceMotion) return null;
  return (
    <>
      <div className="cursor-trail" ref={trail} aria-hidden="true" />
      {[0, 1, 2].map((index) => (
        <span
          className={`cursor-particle particle-${index}`}
          ref={(element) => {
            particles.current[index] = element;
          }}
          aria-hidden="true"
          key={index}
        />
      ))}
      <div className="cursor-orb" ref={orb} aria-hidden="true" />
    </>
  );
}

function Brand({
  compact = false,
  size = 'medium',
  to = '/',
  hover = true,
  className = ''
}: {
  compact?: boolean;
  size?: 'small' | 'medium' | 'large';
  to?: string | null;
  hover?: boolean;
  className?: string;
}) {
  const classes = `brand brand-${size}${compact ? ' brand-compact' : ''}${hover ? '' : ' brand-no-hover'} ${className}`.trim();
  const contents = (
    <>
      <img className="brand-logo" src="/assets/pathly-logo.png" alt={to === null ? 'PATHLY' : ''} />
      {!compact && (
        <span className="brand-text">
          pathly<span className="brand-period">.</span>
        </span>
      )}
    </>
  );

  return to === null ? (
    <span className={classes}>{contents}</span>
  ) : (
    <Link className={classes} to={to} aria-label="PATHLY home">
      {contents}
    </Link>
  );
}

function LandingPage() {
  const [authMessage, setAuthMessage] = useState('');
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const authResult = new URLSearchParams(window.location.search).get('auth');
    if (authResult === 'failed') {
      setAuthMessage('Sign-in could not be completed. Please try again or check the Google OAuth setup.');
      window.history.replaceState({}, '', '/');
    } else if (authResult === 'unavailable') {
      setAuthMessage('Google sign-in is not configured yet. Ask your administrator to add the server OAuth credentials described in the setup guide.');
      window.history.replaceState({}, '', '/');
    }
  }, []);

  const signInUrl = apiUrl('/auth/google');
  const reveal = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.16 },
        transition: { duration: 0.65, ease: pathlyEase }
      };

  const milestones = [
    { title: 'Discover your goal', subtitle: 'Start with your ambition.', icon: Target },
    { title: 'Build your roadmap', subtitle: 'See the skills that connect.', number: '02' },
    { title: 'Learn every day', subtitle: 'Learn at a steady rhythm.', number: '03' },
    { title: 'Practice with AI', subtitle: 'Ask, apply, understand.', number: '04' },
    { title: 'Track your growth', subtitle: 'Notice every bit of growth.', number: '05' },
    { title: 'Achieve your future', subtitle: 'Keep building on what you know.', icon: Sparkles }
  ];

  const journeyPath =
    'M35 140 C110 140 100 48 195 48 S285 230 380 230 S480 48 570 48 S675 230 765 230 S865 48 955 48 S1030 140 1070 140';
  const previewPath =
    'M 25 58 C 75 58 115 18 165 18 S 245 74 300 74 S 375 24 425 24 S 475 42 495 42';

  const heroReady = true;

  return (
    <main className="landing">
      <CursorOrb />
      <AmbientParticles count={18} />
      <div className="landing-glow glow-a" aria-hidden="true" />
      <div className="landing-glow glow-b" aria-hidden="true" />

      {/* Landing navigation */}
      <header className="landing-nav">
        <Brand />
        <nav className="landing-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#path">How it works</a>
          <a href="#tutor">AI tutor</a>
          <a href="#about">About</a>
        </nav>
        <div className="nav-actions">
          <a className="button button-quiet" href={signInUrl}>
            Sign in
          </a>
          <a className="button button-primary nav-cta glow-cta" href={signInUrl}>
            Get started <ArrowRight size={16} />
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-copy">
          <motion.span
            className="eyebrow"
            initial={reduceMotion || !heroReady ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.5 }}
          >
            <span className="pulse-dot" /> A PLAN THAT STARTS WITH YOU
          </motion.span>
          <h1>
            Big goals feel smaller
            <br />
            <span className="hero-highlight">
              when you can see the way.
            </span>
          </h1>
          <motion.p
            initial={reduceMotion || !heroReady ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65, duration: 0.55, ease: pathlyEase }}
          >
            PATHLY turns â€œsomedayâ€ into a sequence of real, manageable stepsâ€”then makes it easier to keep going.
          </motion.p>
          <motion.div
            className="hero-actions"
            initial={reduceMotion || !heroReady ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            <a className="button button-primary button-large glow-cta" href={signInUrl}>
              Build my roadmap <ArrowRight size={18} />
            </a>
            <a className="text-link" href="#path">
              See how it works <ArrowDown size={16} />
            </a>
          </motion.div>
          <motion.div
            className="hero-proof"
            initial={reduceMotion || !heroReady ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.95, duration: 0.5 }}
          >
            <div className="proof-avatars">
              <span>J</span>
              <span>A</span>
              <span>M</span>
            </div>
            <p>
              <strong>A clearer next step.</strong>
              <br />A path shaped around you.
            </p>
            <span className="proof-star">âœ³</span>
          </motion.div>
        </div>

        {/* Hero Preview: Personal Learning Map */}
        <motion.div
          className="hero-art"
          initial={reduceMotion || !heroReady ? false : { opacity: 0, scale: 0.94, y: 28 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.95, delay: 0.18, ease: pathlyEase }}
        >
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-orbit orbit-three" />
          <span className="orbit-dot dot-a" />
          <span className="orbit-dot dot-b" />
          <span className="orbit-dot dot-c" />
          <span className="orbit-dot dot-d" />

          {/* Demo Preview Header Tag */}
          <div className="preview-label">
            <span className="preview-live" /> PERSONAL LEARNING MAP <span className="preview-demo-tag">DEMO PREVIEW</span>
          </div>

          {/* Browser-style Dashboard Window */}
          <motion.div
            className="preview-window"
            initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.32, duration: 0.8, ease: pathlyEase }}
          >
            <div className="preview-top">
              <div className="window-dots">
                <i className="dot-red" />
                <i className="dot-yellow" />
                <i className="dot-green" />
              </div>
              <div className="preview-user">
                <span>Good morning, Alex</span>
                <span className="tiny-avatar">A</span>
              </div>
            </div>

            <div className="preview-content">
              <motion.div
                className="preview-welcome"
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.52 }}
              >
                <div>
                  <small>MONDAY, OCTOBER 19</small>
                  <h3>
                    Your next step is<br />
                    <span className="preview-welcome-highlight">already taking shape.</span>
                  </h3>
                </div>
                <div className="preview-streak">
                  <span className="streak-icon">âœ¦</span>
                  <b>3</b>
                  <small>DAY STREAK</small>
                </div>
              </motion.div>

              <div className="preview-roadmap">
                <div className="preview-map-head">
                  <span>YOUR PATH</span>
                  <span>
                    Machine learning engineer <ArrowRight size={12} />
                  </span>
                </div>

                {/* Animated Curved Path Visualization */}
                <div className="mini-path">
                  <DrawnPath
                    d={previewPath}
                    viewBox="0 0 510 100"
                    className="preview-path-svg"
                    duration={2.2}
                    delay={0.7}
                    stroke="#9b7bff"
                  />

                  {[
                    ['01', 'Python foundations', true],
                    ['02', 'Data & statistics', true],
                    ['03', 'ML essentials', false],
                    ['04', 'Build & deploy', false]
                  ].map(([n, name, isDone], i) => (
                    <motion.div
                      key={String(n)}
                      className={`mini-node node-${i + 1}`}
                      initial={reduceMotion ? false : { opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.95 + i * 0.22, duration: 0.4, ease: pathlyEase }}
                    >
                      <span className={isDone ? 'node-done' : ''}>
                        {isDone ? <Check size={11} /> : n}
                      </span>
                      <small>{name}</small>
                    </motion.div>
                  ))}
                </div>

                <div className="preview-progress">
                  <span>YOUR MOMENTUM</span>
                  <div className="progress-track">
                    <motion.i
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{ width: '32%' }}
                      transition={{ delay: 1.6, duration: 0.9, ease: pathlyEase }}
                    />
                  </div>
                  <b>32%</b>
                </div>
              </div>

              <motion.div
                className="preview-bottom"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.35 }}
              >
                <div className="preview-today">
                  <span className="mini-icon mint-icon">
                    <BookOpen size={15} />
                  </span>
                  <div>
                    <small>UP NEXT Â· 25 MIN</small>
                    <b>Functions &amp; loops</b>
                  </div>
                  <ArrowRight size={15} />
                </div>
                <div className="preview-tutor">
                  <span className="mini-icon violet-icon">
                    <Sparkles size={15} />
                  </span>
                  <div>
                    <small>PATHLY TUTOR</small>
                    <b>Ready when you are.</b>
                  </div>
                  <span className="tutor-pulse" />
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* Floating cards matching Screenshot 1 */}
          <FloatingElement amplitude={7} duration={5} className="floating-note-wrapper note-top-wrap">
            <motion.div
              className="floating-note note-top"
              initial={reduceMotion ? false : { opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.45, duration: 0.55 }}
            >
              <span className="note-icon">
                <Target size={15} />
              </span>
              <div>
                <small>BUILT FOR YOUR GOAL</small>
                <b>Not someone else's syllabus</b>
              </div>
            </motion.div>
          </FloatingElement>

          <FloatingElement amplitude={6} duration={5.5} delay={0.6} className="floating-note-wrapper note-bottom-wrap">
            <motion.div
              className="floating-note note-bottom"
              initial={reduceMotion ? false : { opacity: 0, x: -28 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.65, duration: 0.55 }}
            >
              <span className="note-icon note-mint">
                <Check size={16} />
              </span>
              <div>
                <small>SMALL STEPS ADD UP</small>
                <b>One lesson at a time</b>
              </div>
            </motion.div>
          </FloatingElement>

          <div className="hero-spark spark-a">âœ³</div>
          <div className="hero-spark spark-b">âœ¦</div>
        </motion.div>

        <div className="hero-side-caption">YOUR FUTURE IS A SERIES OF SMALL, GOOD DAYS.</div>
      </section>

      {/* Infinite Marquee */}
      <div className="ticker" aria-label="Pathly features">
        <div>
          {[
            'LEARN WITH INTENTION',
            'BUILD REAL MOMENTUM',
            'MAKE YOUR OWN PATH',
            'A LITTLE CLOSER EVERY DAY',
            'LEARN WITH INTENTION',
            'BUILD REAL MOMENTUM'
          ].map((text, i) => (
            <span key={i}>
              {text}
              <i>âœ³</i>
            </span>
          ))}
        </div>
      </div>

      {/* Personalization Section: "Start with the person you are." (Screenshot 4) */}
      <section className="section-story" id="about">
        <motion.div className="section-heading story-heading" {...reveal}>
          <span className="eyebrow">A PLAN THAT STARTS WITH YOU</span>
          <h2>
            Start with the<br />
            <span>person you are.</span>
          </h2>
          <p>
            Your experience, time, and learning style matter. We start thereâ€”not at the beginning of a generic course catalogue.
          </p>
        </motion.div>

        <div className="story-columns">
          <Reveal x={-28} y={0} className="story-note">
            <span className="note-number">01 / THE FIRST STEP</span>
            <h3>
              Start with the<br />
              person you are.
            </h3>
            <p>
              Your experience, time, and learning style matter. We start thereâ€”not at the beginning of a generic course catalogue.
            </p>
            <span className="handwritten-mark">your pace â†—</span>
          </Reveal>

          {/* Central Orbital Visualization */}
          <div className="story-visual">
            <div className="story-ring ring-a" />
            <div className="story-ring ring-b" />
            <div className="story-ring ring-c" />
            <div className="story-center">
              <Sparkles size={24} />
              <span>
                your<br />possibility
              </span>
            </div>

            <FloatingElement amplitude={6} duration={5} className="story-tag tag-goal">
              the goal <Target size={14} />
            </FloatingElement>
            <FloatingElement amplitude={5} duration={4.6} delay={0.6} className="story-tag tag-skill">
              <BookOpen size={14} /> your skills
            </FloatingElement>
            <FloatingElement amplitude={6} duration={5.8} delay={1.1} className="story-tag tag-time">
              <CalendarDays size={14} /> your time
            </FloatingElement>
            <FloatingElement amplitude={5} duration={4.9} delay={1.5} className="story-tag tag-you">
              you, at the center
            </FloatingElement>
          </div>

          <Reveal x={28} y={0} delay={0.12} className="story-note story-right">
            <span className="note-number">02 / THE WAY FORWARD</span>
            <h3>
              Make progress<br />
              feel possible.
            </h3>
            <p>
              A living roadmap, a personal tutor, and a schedule that makes room for your real life. All connected as you learn.
            </p>
            <Link className="text-link" to="/app">
              Explore your workspace <ArrowRight size={15} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* How PATHLY Works Section: "One clear step. Then another." (Screenshot 2) */}
      <section className="path-section" id="path">
        <motion.div className="section-heading path-heading" {...reveal}>
          <span className="eyebrow">A JOURNEY, NOT A JUMP</span>
          <h2>
            One clear step.<br />
            <span>Then another.</span>
          </h2>
          <p>Your route is personal. The momentum is yours to make.</p>
        </motion.div>

        {/* Continuous Flowing Dotted Path with Traveling Highlight */}
        <div className="journey-map">
          <DrawnPath
            d={journeyPath}
            viewBox="0 0 1100 280"
            className="journey-line"
            duration={2.6}
            delay={0.15}
            stroke="#9b7bff"
            continuousTravel
          />

          {milestones.map((milestone, i) => {
            const Icon = milestone.icon;
            return (
              <motion.div
                className={`journey-stop stop-${i}`}
                key={milestone.title}
                initial={reduceMotion ? false : { opacity: 0, scale: 0.82, y: 18 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ delay: 0.2 + i * 0.12, duration: 0.5, ease: pathlyEase }}
              >
                <span className="stop-index">0{i + 1}</span>
                <span className={`stop-node node-color-${i}`}>
                  <i>
                    {Icon ? <Icon size={18} /> : <span>{milestone.number}</span>}
                  </i>
                </span>
                <b>{milestone.title}</b>
                <small>{milestone.subtitle}</small>
              </motion.div>
            );
          })}
        </div>

        <div className="journey-caption">
          <span className="caption-line" /> YOUR PATH CAN CHANGE AS YOU DO <span className="caption-line" />
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section" id="features">
        <motion.div className="section-heading features-heading" {...reveal}>
          <span className="eyebrow">THE RIGHT SUPPORT, RIGHT HERE</span>
          <h2>
            More than a roadmap.<br />
            <span>A place to grow into it.</span>
          </h2>
        </motion.div>

        <Stagger className="feature-grid" delay={0.1}>
          <article className="feature-card feature-roadmap">
            <span className="feature-icon">
              <RouteIcon size={19} />
            </span>
            <span className="feature-index">01 â€” FIND YOUR WAY</span>
            <h3>
              A roadmap made<br />around your goal.
            </h3>
            <p>
              Learn what comes next with phases, topics, time estimates, practice, and meaningful milestones shaped to your starting point.
            </p>
            <div className="feature-path">
              <i />
              <i />
              <i />
              <i />
              <span>your goal â†’ your path</span>
            </div>
          </article>

          <article className="feature-card feature-tutor" id="tutor">
            <span className="feature-icon mint-feature">
              <Sparkles size={19} />
            </span>
            <span className="feature-index">02 â€” ASK WITHOUT HESITATION</span>
            <h3>
              A tutor that knows<br />what you're learning.
            </h3>
            <p>
              Get a clear explanation, another example, or a fresh way to think about the topic right in your course workspace.
            </p>
            <div className="feature-chat">
              <span className="chat-spark">
                <Sparkles size={13} />
              </span>
              <span>Could you explain that another way?</span>
              <i>â†—</i>
            </div>
          </article>

          <article className="feature-card feature-calendar">
            <span className="feature-icon pink-feature">
              <CalendarDays size={19} />
            </span>
            <span className="feature-index">03 â€” MAKE SPACE FOR IT</span>
            <h3>
              Study plans that<br />respect your time.
            </h3>
            <p>
              Choose your available days, make room for learning, and see scheduling conflicts before anything moves.
            </p>
            <div className="calendar-strip">
              <span>
                MON<em>12</em>
              </span>
              <span>
                TUE<em>13</em>
              </span>
              <span className="calendar-active">
                WED<em>14</em>
              </span>
              <span>
                THU<em>15</em>
              </span>
              <span>
                FRI<em>16</em>
              </span>
            </div>
          </article>

          <article className="feature-card feature-progress">
            <span className="feature-icon gold-feature">
              <ChartNoAxesCombined size={19} />
            </span>
            <span className="feature-index">04 â€” SEE WHAT'S CHANGING</span>
            <h3>
              Real progress,<br />not made-up numbers.
            </h3>
            <p>
              Your learning history, completed topics, study time, and test attempts make the pictureâ€”no filler stats.
            </p>
            <div className="tiny-bars" aria-hidden="true">
              {[22, 43, 35, 67, 50, 81, 60, 100].map((n, i) => (
                <motion.i
                  key={i}
                  initial={reduceMotion ? false : { height: 0 }}
                  whileInView={{ height: `${n}%` }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.06, duration: 0.5 }}
                />
              ))}
            </div>
          </article>
        </Stagger>
      </section>

      {/* Inspiring Quote Section */}
      <section className="quote-section">
        <motion.div {...reveal} className="quote-inner">
          <span className="quote-mark">â€œ</span>
          <blockquote>
            I don't need to have the whole future figured out. I just need to know what to do next.
          </blockquote>
          <span className="quote-note">A thought worth keeping close.</span>
          <div className="quote-scribble">âœ³</div>
        </motion.div>
      </section>

      {/* Connected Workspace Preview Section */}
      <section className="preview-section">
        <motion.div className="preview-section-copy" {...reveal}>
          <span className="eyebrow">YOUR LEARNING, IN ONE PLACE</span>
          <h2>
            Made for the<br />
            <span>work in progress.</span>
          </h2>
          <p>
            Roadmaps, course content, tutor conversations, schedules, and results share one connected home. Pick up where you left off.
          </p>
          <Link to="/app" className="button button-outline">
            Take a look inside <ArrowRight size={17} />
          </Link>
        </motion.div>

        <motion.div className="workspace-preview" {...reveal}>
          <aside>
            <Brand compact />
            <span className="workspace-mini-active">
              <LayoutDashboard size={14} />
            </span>
            <span>
              <MessageCircle size={14} />
            </span>
            <span>
              <BookOpen size={14} />
            </span>
            <span>
              <CalendarDays size={14} />
            </span>
            <span>
              <ChartNoAxesCombined size={14} />
            </span>
          </aside>
          <div className="workspace-screen">
            <div className="workspace-top">
              <span>MY LEARNING SPACE</span>
              <span className="tiny-avatar">A</span>
            </div>
            <h3>
              Welcome back, Alex <span>âœ¦</span>
            </h3>
            <p>Take today one step at a time.</p>
            <div className="workspace-banner">
              <div>
                <small>YOUR CURRENT PATH</small>
                <b>Machine learning engineer</b>
                <span>Phase 2 Â· Data foundations</span>
              </div>
              <div className="workspace-progress-ring">
                32<small>%</small>
              </div>
            </div>
            <div className="workspace-columns">
              <div>
                <small>CONTINUE LEARNING</small>
                <b>Python for data work</b>
                <span>Functions &amp; loops Â· 25 min</span>
                <div className="workspace-bar">
                  <i />
                </div>
              </div>
              <div>
                <small>THIS WEEK</small>
                <div className="workspace-week">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => (
                    <span key={i} className={i === 2 || i === 4 ? 'week-dot' : ''}>
                      {x}
                    </span>
                  ))}
                </div>
                <b>2 of 5 days</b>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Testimonials / Learner Voices */}
      <section className="testimonial-section">
        <motion.div className="testimonial-head" {...reveal}>
          <div>
            <span className="eyebrow">A SMALL THOUGHT, FOR THE ROAD</span>
            <h2>
              Progress looks different<br />
              <span>on every person.</span>
            </h2>
          </div>
          <span className="demo-label">ILLUSTRATIVE DEMO VOICES Â· NOT REAL TESTIMONIALS</span>
        </motion.div>
        <div className="testimonial-grid">
          {[
            [
              'â€œ',
              'It helped me turn a vague goal into a week I could actually follow.',
              'A learner finding their rhythm',
              'voice 01'
            ],
            [
              'â€œ',
              'Having the course and the questions in one place made it easier to keep showing up.',
              'A learner building new skills',
              'voice 02'
            ]
          ].map(([quote, text, byline, label]) => (
            <motion.article className="testimonial-card" {...reveal} key={label}>
              <span className="testimonial-quote">{quote}</span>
              <p>{text}</p>
              <div>
                <span className="demo-avatar">{label.slice(-1)}</span>
                <span>
                  <b>{byline}</b>
                  <small>Illustrative example</small>
                </span>
                <span className="demo-tag">DEMO</span>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="faq-section">
        <motion.div className="faq-intro" {...reveal}>
          <span className="eyebrow">GOOD QUESTIONS</span>
          <h2>
            A few things<br />
            <span>you might wonder.</span>
          </h2>
          <p>Learning something new can feel like a lot. Let's make the first part easier.</p>
          <span className="faq-doodle">â†˜</span>
        </motion.div>
        <div className="faq-list">
          {[
            [
              'How does PATHLY personalize a roadmap?',
              'It begins with a short conversation about your goal, experience, study time, preferred days, timeline, and how you like to learn. When the AI service is configured, those details guide the structure and depth of your roadmap.'
            ],
            [
              'Does it promise a job or a particular result?',
              'No. PATHLY helps organize learning and practice. A roadmap is a guide, not a guarantee of employment, certification, or mastery.'
            ],
            [
              'Will my learning progress be saved?',
              'Yes. After you sign in, your roadmap, course topics, tutor chats, test attempts, and schedule are stored for your account and used to calculate your progress.'
            ],
            [
              'What if AI or sign-in has not been configured?',
              'The app clearly explains when Google sign-in or Gemini is unavailable. Your interview answers and messages remain saved so you can retry after setup.'
            ],
            [
              'Can I change my plan as I go?',
              'You can rename and revisit saved roadmaps, update your learning preferences, and regenerate a roadmap when AI is available. Previous roadmap versions and completion records are retained.'
            ]
          ].map(([question, answer], i) => (
            <motion.div className={`faq-item ${activeFaq === i ? 'faq-open' : ''}`} {...reveal} key={question}>
              <button onClick={() => setActiveFaq(activeFaq === i ? null : i)} aria-expanded={activeFaq === i}>
                <span>
                  <small>0{i + 1}</small>
                  {question}
                </span>
                <ChevronDown size={18} />
              </button>
              <AnimatePresence initial={false}>
                {activeFaq === i && (
                  <motion.p
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.28, ease: pathlyEase }}
                  >
                    {answer}
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Final CTA Section (Screenshot 3) */}
      <section className="final-cta">
        <motion.div className="cta-path-art" {...reveal}>
          <div className="cta-orb">
            <Sparkles size={28} />
          </div>
          <i className="cta-node n1" />
          <i className="cta-node n2" />
          <i className="cta-node n3" />
          <i className="cta-node n4" />
          <span>YOUR NEXT STEP IS WAITING</span>
        </motion.div>

        <motion.div className="cta-copy" {...reveal}>
          <span className="eyebrow">START WHERE YOU ARE</span>
          <h2>
            Your future starts<br />
            with <span>one roadmap.</span>
          </h2>
          <p>You bring the ambition. We'll help you find a thoughtful way forward.</p>
          <a className="button button-primary button-large glow-cta" href={signInUrl}>
            Build my roadmap <ArrowRight size={18} />
          </a>
          <small>No perfect starting point required.</small>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Brand />
            <p>Big ambitions. Thoughtful next steps.</p>
          </div>
          <div>
            <b>EXPLORE</b>
            <a href="#features">Features</a>
            <a href="#path">How it works</a>
            <Link to="/app">Learning space</Link>
          </div>
          <div>
            <b>PATHLY</b>
            <a href="#about">Our approach</a>
            <a href="#tutor">AI tutor</a>
            <a href="#features">Roadmaps</a>
          </div>
          <div>
            <b>YOUR ACCOUNT</b>
            <a href={signInUrl}>Sign in</a>
            <a className="footer-text-button" href={signInUrl}>
              Get started
            </a>
            <a href="mailto:hello@pathly.example">Contact</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>Â© 2026 PATHLY Â· A more human way to find your next step.</span>
          <span>Built for learning, not for guarantees.</span>
        </div>
      </footer>

      {authMessage && (
        <div className="toast-overlay" role="alert">
          <div className="auth-alert">
            <button className="icon-button alert-close" onClick={() => setAuthMessage('')} aria-label="Dismiss">
              <X size={18} />
            </button>
            <span className="feature-icon">
              <Compass size={18} />
            </span>
            <h3>One small setup step</h3>
            <p>{authMessage}</p>
            <button className="button button-primary" onClick={() => setAuthMessage('')}>
              Got it
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function AuthGate({ googleConfigured }: { googleConfigured: boolean }) {
  return (
    <main className="auth-gate">
      <Brand />
      <motion.div
        className="auth-gate-card"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: pathlyEase }}
      >
        <span className="feature-icon">
          <Compass size={18} />
        </span>
        <h1>
          Your learning space<br />
          <span>is just ahead.</span>
        </h1>
        <p>Sign in to see your saved roadmaps, courses, and real learning progress.</p>
        {googleConfigured ? (
          <a className="button button-primary button-large glow-cta" href={apiUrl('/auth/google')}>
            Continue with Google <ArrowRight size={17} />
          </a>
        ) : (
          <div className="setup-notice">
            <b>Sign-in setup is required</b>
            <span>Google OAuth credentials have not been added to the server yet. See the setup guide to configure them.</span>
          </div>
        )}
        <Link to="/" className="text-link">
          Back to PATHLY <ArrowLeft size={15} />
        </Link>
      </motion.div>
    </main>
  );
}

function Onboarding({ onComplete }: { onComplete: () => void }) {
  const [goal, setGoal] = useState('');
  const [level, setLevel] = useState('beginner');
  const [dailyHours, setDailyHours] = useState(1);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [language, setLanguage] = useState('English');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await put('/settings', {
        careerGoals: goal.trim() ? [goal.trim()] : [],
        level,
        dailyHours,
        availableDays: days,
        language,
        onboardingComplete: true
      });
      onComplete();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save your preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="onboarding-page">
      <div className="onboarding-top">
        <Brand />
        <span>YOUR SPACE, YOUR PACE</span>
      </div>
      <motion.form
        className="onboarding-card"
        onSubmit={submit}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: pathlyEase }}
      >
        <span className="eyebrow">A FEW THINGS ABOUT YOU</span>
        <h1>
          Let's make this<br />
          <span>feel like your path.</span>
        </h1>
        <p>These preferences shape your first experience. You can change them any time.</p>
        <label>
          What are you curious about?
          <input
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
            placeholder="e.g. data analyst, UX designer, something new"
          />
        </label>
        <div className="onboard-grid">
          <label>
            Starting level
            <select value={level} onChange={(event) => setLevel(event.target.value)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label>
            Study time each day
            <select value={dailyHours} onChange={(event) => setDailyHours(Number(event.target.value))}>
              {[0.5, 1, 1.5, 2, 3, 4].map((hour) => (
                <option key={hour} value={hour}>
                  {hour} {hour === 1 ? 'hour' : 'hours'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Days that might work</legend>
          <div className="day-picks">
            {weekdays.map((day, i) => (
              <button
                type="button"
                className={days.includes(i) ? 'day-pick selected' : 'day-pick'}
                onClick={() =>
                  setDays(days.includes(i) ? days.filter((value) => value !== i) : [...days, i])
                }
                key={day}
                aria-pressed={days.includes(i)}
              >
                {day}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Learning language
          <input value={language} onChange={(event) => setLanguage(event.target.value)} />
        </label>
        {error && <p className="error-text">{error}</p>}
        <button className="button button-primary button-large onboarding-submit glow-cta" disabled={saving}>
          {saving ? 'Saving your preferencesâ€¦' : 'Enter my learning space'} <ArrowRight size={17} />
        </button>
      </motion.form>
    </main>
  );
}

function AppShell({ user, onSignOut }: { user: AppUser; onSignOut: () => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const userInitial = user.name?.trim().charAt(0).toUpperCase() || 'L';

  return (
    <UserContext.Provider value={user}>
      <div className={`app-frame ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {mobileOpen && (
          <button
            className="mobile-backdrop"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
        )}
        <aside className={`app-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-brand">
            <Brand compact={collapsed && !mobileOpen} size="small" />
            <button
              className="icon-button sidebar-collapse"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <ChevronDown size={15} />
            </button>
          </div>
          <div className="sidebar-label">YOUR LEARNING</div>
          <nav className="sidebar-nav" aria-label="Learning navigation">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                title={collapsed ? label : undefined}
              >
                {({ isActive }) => (
                  <>
                    <AnimatePresence>
                      {isActive && (
                        <motion.span
                          className="sidebar-active-pill"
                          layoutId="sidebar-active"
                          transition={{ duration: 0.28, ease: pathlyEase }}
                        />
                      )}
                    </AnimatePresence>
                    <Icon size={18} />
                    <span>{label}</span>
                    {label === 'Roadmap creator' && <span className="nav-new">NEW</span>}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-nudge">
              <span className="nudge-icon">
                <Sparkles size={16} />
              </span>
              <b>One step at a time.</b>
              <p>Your next lesson is always within reach.</p>
              <Link to="/app/courses">
                See your courses <ArrowRight size={13} />
              </Link>
            </div>
            <div className="sidebar-user">
              <div className="avatar">
                {user.picture ? <img src={user.picture} alt="" /> : userInitial}
              </div>
              <div className="sidebar-user-copy">
                <b>{user.name}</b>
                <span>{user.email}</span>
              </div>
              <button className="icon-button logout-icon" aria-label="Sign out" onClick={onSignOut}>
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </aside>

        <div className="app-content">
          <header className="app-topbar">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>
            <div className="topbar-crumb">
              <Brand compact size="small" className="topbar-brand" />
              <i>/</i>
              <b>
                {navItems.find((item) => item.to === location.pathname)?.label ??
                  (location.pathname.includes('/courses/')
                    ? 'Course workspace'
                    : location.pathname.includes('/roadmaps/')
                    ? 'Roadmap'
                    : 'Your learning')}
              </b>
            </div>
            <div className="topbar-actions">
              <span className="topbar-date">
                {new Intl.DateTimeFormat('en', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric'
                }).format(new Date())}
              </span>
              <button
                className={`icon-button notification-trigger ${notificationsOpen ? 'is-open' : ''}`}
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                aria-label="Notifications"
              >
                <Bell size={18} />
                <span className="notification-dot" />
              </button>
              <div className="avatar topbar-avatar">
                {user.picture ? <img src={user.picture} alt="" /> : userInitial}
              </div>
            </div>
            {notificationsOpen && (
              <Suspense fallback={<div className="loading-panel" role="status">Loading notificationsâ€¦</div>}>
                <NotificationCenter onClose={() => setNotificationsOpen(false)} />
              </Suspense>
            )}
          </header>

          <div className="app-page">
            <Suspense fallback={<div className="loading-panel" role="status">Loading your learningâ€¦</div>}>
              <AnimatePresence>
                <PageTransition key={location.pathname} pageKey={location.pathname}>
                  <Outlet />
                </PageTransition>
              </AnimatePresence>
            </Suspense>
          </div>
        </div>
      </div>
    </UserContext.Provider>
  );
}

function ProtectedApp() {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    const load = (attempt: number): void => {
      api<SessionResponse>('/auth/session')
        .then((data) => {
          if (active) {
            setSession(data);
            setLoading(false);
          }
        })
        .catch((reason) => {
          if (!active) return;
          if (attempt < 6) {
            setTimeout(() => load(attempt + 1), 4000);
            return;
          }
          setSession({ authenticated: false, googleConfigured: false });
          setError(reason.message || 'The PATHLY API is unavailable. Start the backend and try again.');
          setLoading(false);
        });
    };
    load(0);
    return () => {
      active = false;
    };
  }, [refresh]);

  const signOut = async () => {
    try {
      await post('/auth/logout', {});
    } finally {
      setSession({ authenticated: false, googleConfigured: session?.googleConfigured ?? false });
    }
  };

  if (loading)
    return (
      <div className="full-loading">
        <Brand compact size="large" to={null} hover={false} />
        <div className="loader-orbit" />
        <span>Finding your learning spaceâ€¦</span>
      </div>
    );

  if (error && !session?.authenticated)
    return (
      <main className="auth-gate">
        <Brand />
        <div className="auth-gate-card">
          <span className="feature-icon">
            <Compass size={18} />
          </span>
          <h1>
            Your path is here.<br />
            <span>The server is not ready.</span>
          </h1>
          <p>{error}</p>
          <button
            className="button button-outline"
            onClick={() => {
              setError('');
              setLoading(true);
              setRefresh((value) => value + 1);
            }}
          >
            Try again <ArrowRight size={16} />
          </button>
          <Link to="/" className="text-link">
            Back to PATHLY <ArrowLeft size={15} />
          </Link>
        </div>
      </main>
    );

  if (!session?.authenticated || !session.user)
    return <AuthGate googleConfigured={session?.googleConfigured ?? false} />;

  if (!session.user.preferences?.onboardingComplete) {
    return <Onboarding onComplete={() => setRefresh((value) => value + 1)} />;
  }

  return (
    <Routes>
      <Route element={<AppShell user={session.user} onSignOut={signOut} />}>
        <Route index element={<OverviewPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="roadmaps" element={<RoadmapsPage />} />
        <Route path="roadmaps/:id" element={<RoadmapDetailPage />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="courses/:id" element={<CoursePage />} />
        <Route path="learn" element={<LearningStudioPage />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route path="interviews" element={<InterviewsPage />} />
        <Route path="job-tracker" element={<JobTrackerPage />} />
        <Route path="job-matcher" element={<JobMatcherPage />} />
        <Route path="career-planner" element={<CareerDevelopmentPlannerPage />} />
        <Route path="learning-recommendations" element={<LearningRecommendationsPage />} />
        <Route path="timetable" element={<SchedulePage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="progress/courses/:id" element={<CourseProgressPage />} />
        <Route path="tests" element={<TestsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
    </Routes>
  );
}

function ReturningUserHome() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  useEffect(() => {
    let active = true;
    api<SessionResponse>('/auth/session')
      .then((session) => { if (active) { setAuthenticated(session.authenticated); setChecking(false); } })
      .catch(() => { if (active) { setAuthenticated(false); setChecking(false); } });
    return () => { active = false; };
  }, []);
  if (checking) return <div className="full-loading" role="status"><Brand compact size="large" to={null} hover={false} /><div className="loader-orbit" /><span>Restoring your learning spaceâ€¦</span></div>;
  if (authenticated) return <Navigate to="/app" replace />;
  return <LandingPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ReturningUserHome />} />
      <Route path="/app/*" element={<ProtectedApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
