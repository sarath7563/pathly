import { useState, type FormEvent } from 'react';
import { post } from './api';
import {
  AlertCircle, ArrowDown, ArrowRight, BookOpen, CheckCircle2, Clock3,
  ExternalLink, GraduationCap, Lightbulb, LoaderCircle, Target, TrendingUp
} from 'lucide-react';
import './learning-recommendations.css';
import CareerRoleSuggestions from './CareerRoleSuggestions';

type Recommendations = {
  headline: string;
  summary: string;
  nextSkills: { skill: string; priority: 'high' | 'medium' | 'low'; reason: string; estimatedHours: number; prerequisite: string }[];
  learningSequence: { step: number; title: string; objective: string; practiceTask: string; completionCheck: string }[];
  resources: { title: string; provider: string; type: 'course' | 'documentation' | 'tutorial' | 'practice' | 'video'; url: string; cost: 'Free' | 'Free to audit' | 'Freemium'; level: 'Beginner' | 'Intermediate' | 'Advanced' | 'All levels'; skills: string[]; whyRecommended: string }[];
  weeklyPlan: { focus: string; hours: number; activity: string }[];
  quickWins: string[];
  progressSignals: string[];
  caveats: string[];
};

export default function LearningRecommendationsPage() {
  const [targetRole, setTargetRole] = useState('Junior Data Analyst');
  const [currentLevel, setCurrentLevel] = useState<'student' | 'beginner' | 'intermediate' | 'advanced'>('student');
  const [currentSkills, setCurrentSkills] = useState('Python basics, Excel basics, SQL fundamentals');
  const [completedTopics, setCompletedTopics] = useState('Excel formulas, basic SQL SELECT queries, Python variables and loops');
  const [strugglingWith, setStrugglingWith] = useState('Solving practical problems independently and choosing the right SQL query');
  const [weeklyHours, setWeeklyHours] = useState(8);
  const [learningPreference, setLearningPreference] = useState<'videos' | 'reading' | 'hands-on' | 'balanced'>('balanced');
  const [result, setResult] = useState<Recommendations | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function generate(event: FormEvent) {
    event.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const response = await post('/career/learning-recommendations', {
        targetRole, currentLevel, currentSkills, completedTopics, strugglingWith, weeklyHours, learningPreference
      }) as { recommendations: Recommendations };
      setResult(response.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate recommendations. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="learning-recs-page">
      <CareerRoleSuggestions />
    <header className="lr-hero">
      <div className="lr-hero-icon"><Lightbulb size={26} /></div>
      <span className="lr-eyebrow">PATHLY LEARNING INTELLIGENCE · STAGE 14</span>
      <h1>Know what to learn next.</h1>
      <p>Get a role-focused learning sequence, practical next steps and free-first resources based on your current skills, progress and available study time.</p>
      <div className="lr-hero-points"><span><Target size={15}/> Career aligned</span><span><GraduationCap size={15}/> Skill aware</span><span><BookOpen size={15}/> Free-first resources</span></div>
    </header>

    <form className="lr-form" onSubmit={generate}>
      <div className="lr-form-heading"><div><span className="lr-step">01 · YOUR LEARNING PROFILE</span><h2>Personalize your recommendations</h2></div><TrendingUp size={23}/></div>
      <div className="lr-form-grid">
        <label className="lr-wide">Career target<input value={targetRole} onChange={e=>setTargetRole(e.target.value)} list="pathly-it-role-suggestions" required minLength={2} maxLength={120} placeholder="e.g. Junior Data Analyst"/></label>
        <label>Current level<select value={currentLevel} onChange={e=>setCurrentLevel(e.target.value as typeof currentLevel)}><option value="student">Student / exploring</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
        <label>Learning preference<select value={learningPreference} onChange={e=>setLearningPreference(e.target.value as typeof learningPreference)}><option value="balanced">Balanced mix</option><option value="videos">Video lessons</option><option value="reading">Reading / documentation</option><option value="hands-on">Hands-on practice</option></select></label>
        <label className="lr-wide">Skills you currently know<textarea rows={3} maxLength={2000} value={currentSkills} onChange={e=>setCurrentSkills(e.target.value)} placeholder="List tools, concepts and skills you have learned"/></label>
        <label className="lr-wide">Topics you have already completed<textarea rows={3} maxLength={1500} value={completedTopics} onChange={e=>setCompletedTopics(e.target.value)} placeholder="Avoid recommending the same beginner topics again"/></label>
        <label className="lr-wide">What are you finding difficult?<textarea rows={2} maxLength={1200} value={strugglingWith} onChange={e=>setStrugglingWith(e.target.value)} placeholder="Optional: describe topics or practical tasks that feel difficult"/></label>
        <label className="lr-wide">Study time available each week<div className="lr-range"><input type="range" min="1" max="40" value={weeklyHours} onChange={e=>setWeeklyHours(Number(e.target.value))}/><strong>{weeklyHours} hours</strong></div></label>
      </div>
      <p className="lr-note"><AlertCircle size={15}/> Your answers are sent to PATHLY's configured AI service to generate recommendations. This feature does not save a separate recommendation record.</p>
      {error && <div className="lr-error"><AlertCircle size={17}/>{error}</div>}
      <button className="lr-submit" type="submit" disabled={loading}>{loading?<><LoaderCircle className="lr-spin" size={18}/> Finding your next steps...</>:<>Recommend what I should learn <ArrowRight size={18}/></>}</button>
    </form>

    {result && <section className="lr-results" aria-live="polite">
      <div className="lr-results-head"><div><span className="lr-step">02 · YOUR PERSONALIZED LEARNING PATH</span><h2>{result.headline}</h2><p>{result.summary}</p></div><button className="lr-print" type="button" onClick={()=>window.print()}>Print / Save PDF</button></div>
      {result.caveats.length>0 && <div className="lr-caveats"><strong>Keep in mind</strong>{result.caveats.map((item,i)=><p key={i}>{item}</p>)}</div>}
      <div className="lr-section-title"><span className="lr-step">03 · PRIORITY SKILLS</span><h3>What to focus on next</h3></div>
      <div className="lr-skills-grid">{result.nextSkills.map((item,i)=><article className="lr-skill-card" key={`${item.skill}-${i}`}><div className="lr-skill-top"><span className={`lr-priority lr-${item.priority}`}>{item.priority} priority</span><small><Clock3 size={13}/>{item.estimatedHours} hrs</small></div><h4>{item.skill}</h4><p>{item.reason}</p>{item.prerequisite&&<small className="lr-prereq">Prerequisite: {item.prerequisite}</small>}</article>)}</div>
      <div className="lr-section-title"><span className="lr-step">04 · LEARNING ORDER</span><h3>Follow this sequence</h3></div>
      <div className="lr-sequence">{result.learningSequence.map((item,i)=><article className="lr-sequence-card" key={`${item.step}-${i}`}><div className="lr-sequence-number">{String(item.step).padStart(2,'0')}</div><div><h4>{item.title}</h4><p>{item.objective}</p><div className="lr-practice"><strong>Try this:</strong> {item.practiceTask}</div><div className="lr-completion"><CheckCircle2 size={15}/><span><strong>Done when:</strong> {item.completionCheck}</span></div></div></article>)}</div>
      <div className="lr-section-title"><span className="lr-step">05 · RESOURCE LIBRARY</span><h3>Free-first learning resources</h3><p>Resource access and pricing can change. Check the provider's page before starting.</p></div>
      <div className="lr-resource-grid">{result.resources.map((item,i)=><article className="lr-resource-card" key={`${item.title}-${i}`}><div className="lr-resource-top"><span>{item.type}</span><b className={`lr-cost lr-cost-${item.cost.toLowerCase().replaceAll(' ','-')}`}>{item.cost}</b></div><h4>{item.title}</h4><small>{item.provider} · {item.level}</small><p>{item.whyRecommended}</p><div className="lr-tags">{item.skills.map((skill,j)=><span key={j}>{skill}</span>)}</div>{item.url&&/^https:\/\//i.test(item.url)?<a href={item.url} target="_blank" rel="noreferrer">Open resource <ExternalLink size={14}/></a>:<span className="lr-no-link">Search the provider's official site for this resource.</span>}</article>)}</div>
      <div className="lr-two-col"><section className="lr-panel"><div className="lr-panel-title"><Clock3 size={18}/><h3>Your weekly learning plan</h3></div>{result.weeklyPlan.map((item,i)=><div className="lr-week-row" key={i}><div><strong>{item.focus}</strong><p>{item.activity}</p></div><b>{item.hours}h</b></div>)}</section><section className="lr-panel"><div className="lr-panel-title"><ArrowDown size={18}/><h3>Quick wins to start today</h3></div><ul>{result.quickWins.map((item,i)=><li key={i}>{item}</li>)}</ul></section></div>
      <section className="lr-panel lr-progress-panel"><div className="lr-panel-title"><CheckCircle2 size={18}/><h3>How to know you're progressing</h3></div><ul>{result.progressSignals.map((item,i)=><li key={i}>{item}</li>)}</ul></section>
      <p className="lr-disclaimer">Recommendations are AI-generated learning guidance, not a guarantee of employment or a certification. Confirm current course availability, pricing and prerequisites with each provider.</p>
    </section>}
  </main>;
}
