import { useState, type FormEvent, type ReactNode } from 'react';
import { post } from './api';
import {
  AlertCircle, ArrowRight, BookOpen, CalendarDays, CheckCircle2,
  Clock3, Compass, Download, Flag, LoaderCircle, RefreshCw, Sparkles, Target
} from 'lucide-react';
import './career-development-planner.css';
import CareerRoleSuggestions from './CareerRoleSuggestions';

type DevelopmentPlan = {
  title: string;
  targetRole: string;
  durationWeeks: number;
  weeklyHours: number;
  overview: string;
  assumptions: string[];
  milestones: {
    phase: string;
    weekStart: number;
    weekEnd: number;
    goal: string;
    skills: string[];
    tasks: string[];
    deliverable: string;
    estimatedHours: number;
  }[];
  weeklyRoutine: { activity: string; frequency: string; hours: number; purpose: string }[];
  firstWeekPlan: { day: string; focus: string; task: string; hours: number }[];
  successMetrics: string[];
  adjustmentGuidance: string[];
};

export default function CareerDevelopmentPlannerPage() {
  const [targetRole, setTargetRole] = useState('Junior Data Analyst');
  const [currentLevel, setCurrentLevel] = useState<'student' | 'beginner' | 'intermediate' | 'advanced'>('student');
  const [education, setEducation] = useState('BTech student');
  const [currentSkills, setCurrentSkills] = useState('Python, Excel, SQL basics');
  const [interests, setInterests] = useState('Data analysis, dashboards, solving business problems');
  const [hoursPerWeek, setHoursPerWeek] = useState(10);
  const [durationWeeks, setDurationWeeks] = useState(12);
  const [learningPreference, setLearningPreference] = useState<'balanced' | 'project-based' | 'structured'>('balanced');
  const [plan, setPlan] = useState<DevelopmentPlan | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const generatePlan = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setPlan(null);
    setLoading(true);
    try {
      const response = await post('/career/development-plan', {
        targetRole, currentLevel, education, currentSkills, interests,
        hoursPerWeek, durationWeeks, learningPreference
      }) as { plan: DevelopmentPlan };
      setPlan(response.plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PATHLY could not create your development plan. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const printPlan = () => window.print();

  return (
    <main className="career-planner-page">
      <CareerRoleSuggestions />
      <header className="cp-hero">
        <div className="cp-hero-icon"><Compass size={25} /></div>
        <span className="cp-eyebrow">PATHLY CAREER INTELLIGENCE · STAGE 13</span>
        <h1>Career Development Planner</h1>
        <p>Turn your career goal into a realistic, week-by-week plan with skill milestones, practical tasks and portfolio outcomes.</p>
        <div className="cp-hero-points">
          <span><Target size={15} /> Role-focused</span>
          <span><CalendarDays size={15} /> Time-aware</span>
          <span><Flag size={15} /> Outcome-driven</span>
        </div>
      </header>

      <form className="cp-form" onSubmit={generatePlan}>
        <div className="cp-section-heading">
          <div><span className="cp-step">01 · YOUR CAREER GOAL</span><h2>Build your development plan</h2></div>
          <Sparkles size={22} />
        </div>
        <div className="cp-form-grid">
          <label className="cp-wide">Target role
            <input value={targetRole} onChange={e => setTargetRole(e.target.value)} list="pathly-it-role-suggestions" required minLength={2} maxLength={120} placeholder="e.g. Junior Data Analyst" />
          </label>
          <label>Current level
            <select value={currentLevel} onChange={e => setCurrentLevel(e.target.value as typeof currentLevel)}>
              <option value="student">Student / exploring</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label>Education / background
            <input value={education} onChange={e => setEducation(e.target.value)} maxLength={200} placeholder="e.g. BTech, Computer Science" />
          </label>
          <label className="cp-wide">Skills you already have
            <textarea value={currentSkills} onChange={e => setCurrentSkills(e.target.value)} rows={3} maxLength={2000} placeholder="List tools, technical skills, coursework or experience. Write 'Not sure yet' if needed." />
          </label>
          <label className="cp-wide">Career interests
            <textarea value={interests} onChange={e => setInterests(e.target.value)} rows={2} maxLength={1000} placeholder="What kind of work or problems interest you?" />
          </label>
          <label>Study hours per week
            <div className="cp-range-row"><input type="range" min="2" max="40" value={hoursPerWeek} onChange={e => setHoursPerWeek(Number(e.target.value))} /><strong>{hoursPerWeek} hrs</strong></div>
            <small>Choose a sustainable weekly commitment.</small>
          </label>
          <label>Plan duration
            <select value={durationWeeks} onChange={e => setDurationWeeks(Number(e.target.value))}>
              <option value={4}>4 weeks</option><option value={8}>8 weeks</option><option value={12}>12 weeks</option><option value={16}>16 weeks</option><option value={20}>20 weeks</option><option value={24}>24 weeks</option>
            </select>
          </label>
          <label className="cp-wide">Preferred learning approach
            <select value={learningPreference} onChange={e => setLearningPreference(e.target.value as typeof learningPreference)}>
              <option value="balanced">Balanced – learn, practise and build projects</option>
              <option value="project-based">Project-based – learn mainly by building</option>
              <option value="structured">Structured – concepts first, then guided practice</option>
            </select>
          </label>
        </div>
        <p className="cp-privacy"><AlertCircle size={15} /> Your answers are sent to PATHLY's configured AI service to generate this plan. This feature does not save a separate plan record.</p>
        {error && <div className="cp-error"><AlertCircle size={17} />{error}</div>}
        <button className="cp-generate" type="submit" disabled={loading}>
          {loading ? <><LoaderCircle className="cp-spin" size={18} /> Creating your plan...</> : <>Generate my career plan <ArrowRight size={18} /></>}
        </button>
      </form>

      {plan && <section className="cp-results" aria-live="polite">
        <div className="cp-results-header">
          <div><span className="cp-step">02 · YOUR DEVELOPMENT ROADMAP</span><h2>{plan.title}</h2><p>{plan.overview}</p></div>
          <button className="cp-print" type="button" onClick={printPlan}><Download size={16} /> Print / Save PDF</button>
        </div>
        <div className="cp-stat-row">
          <Stat icon={<Target size={18} />} value={plan.targetRole} label="Target role" />
          <Stat icon={<CalendarDays size={18} />} value={`${plan.durationWeeks} weeks`} label="Plan duration" />
          <Stat icon={<Clock3 size={18} />} value={`${plan.weeklyHours} hrs`} label="Per week" />
        </div>
        {plan.assumptions.length > 0 && <div className="cp-assumptions"><strong>Planning assumptions</strong><ul>{plan.assumptions.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
        <div className="cp-block-heading"><span className="cp-step">03 · MILESTONES</span><h3>Your progress phases</h3></div>
        <div className="cp-milestones">{plan.milestones.map((milestone, i) => <article className="cp-milestone" key={`${milestone.phase}-${i}`}>
          <div className="cp-milestone-marker">{String(i + 1).padStart(2, '0')}</div>
          <div className="cp-milestone-content">
            <div className="cp-milestone-top"><div><span>WEEK {milestone.weekStart}{milestone.weekEnd !== milestone.weekStart ? `–${milestone.weekEnd}` : ''}</span><h3>{milestone.phase}</h3></div><small>{milestone.estimatedHours} estimated hrs</small></div>
            <p>{milestone.goal}</p>
            <div className="cp-tags">{milestone.skills.map((skill, j) => <span key={`${skill}-${j}`}>{skill}</span>)}</div>
            <h4>Key actions</h4><ul>{milestone.tasks.map((task, j) => <li key={j}>{task}</li>)}</ul>
            <div className="cp-deliverable"><CheckCircle2 size={17} /><div><strong>Milestone deliverable</strong><span>{milestone.deliverable}</span></div></div>
          </div>
        </article>)}</div>
        <div className="cp-two-column">
          <section className="cp-card"><div className="cp-card-title"><BookOpen size={19} /><h3>Weekly learning rhythm</h3></div>{plan.weeklyRoutine.map((item, i) => <div className="cp-routine-item" key={i}><div><strong>{item.activity}</strong><span>{item.frequency} · {item.hours} hrs</span><p>{item.purpose}</p></div></div>)}</section>
          <section className="cp-card"><div className="cp-card-title"><CalendarDays size={19} /><h3>Your first week</h3></div>{plan.firstWeekPlan.map((item, i) => <div className="cp-first-week" key={i}><span>{item.day}</span><div><strong>{item.focus}</strong><p>{item.task}</p></div><small>{item.hours}h</small></div>)}</section>
        </div>
        <div className="cp-two-column">
          <section className="cp-card"><div className="cp-card-title"><CheckCircle2 size={19} /><h3>How to measure progress</h3></div><ul className="cp-check-list">{plan.successMetrics.map((item, i) => <li key={i}>{item}</li>)}</ul></section>
          <section className="cp-card"><div className="cp-card-title"><RefreshCw size={19} /><h3>Adjust your plan</h3></div><ul className="cp-check-list">{plan.adjustmentGuidance.map((item, i) => <li key={i}>{item}</li>)}</ul></section>
        </div>
        <p className="cp-disclaimer">This AI-generated plan is a learning guide, not a guarantee of employment or a fixed deadline. Adjust it to your progress and verify course, tool and role requirements as they change.</p>
      </section>}
    </main>
  );
}

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return <div className="cp-stat">{icon}<div><strong>{value}</strong><span>{label}</span></div></div>;
}
