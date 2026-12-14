import { useState, type FormEvent } from 'react';
import { post } from './api';
import CareerRoleSuggestions from './CareerRoleSuggestions';
import { AlertCircle, ArrowRight, CheckCircle2, ClipboardList, FileSearch, LoaderCircle, Target, TrendingUp } from 'lucide-react';
import './job-matcher.css';

type MatchAnalysis = {
  overallMatchScore: number; summary: string; matchedSkills: string[]; partiallyMatchedSkills: string[]; missingSkills: string[];
  strengths: string[]; gaps: { skill: string; importance: 'high'|'medium'|'low'; explanation: string }[];
  recommendations: string[]; interviewQuestions: string[]; caveats: string[];
};
export default function JobMatcherPage() {
  const [targetRole, setTargetRole] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [analysis, setAnalysis] = useState<MatchAnalysis | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function match(event: FormEvent) {
    event.preventDefault(); setError(''); setAnalysis(null); setLoading(true);
    try {
      const response = await post<{ analysis: MatchAnalysis }>('/career/job-match', { targetRole, resumeText, jobDescription });
      setAnalysis(response.analysis);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'PATHLY could not compare this resume and role.'); }
    finally { setLoading(false); }
  }
  return <main className="job-matcher-page">
    <CareerRoleSuggestions />
    <header className="jm-hero"><span className="jm-eyebrow">PATHLY CAREER INTELLIGENCE</span><div className="jm-hero-icon"><Target size={25}/></div><h1>AI Job Matcher</h1><p>Compare your actual experience with a job description. See where you align, what evidence is missing and what to prepare next.</p><div className="jm-points"><span><FileSearch size={15}/> Evidence-based</span><span><Target size={15}/> Role-specific</span><span><TrendingUp size={15}/> Actionable gaps</span></div></header>
    <form className="jm-form" onSubmit={event=>void match(event)}><div className="jm-form-head"><div><span className="jm-step">01 · MATCH YOUR PROFILE</span><h2>Provide the role and evidence</h2></div><ClipboardList size={23}/></div>
      <label>Target job role<input list="pathly-it-role-suggestions" value={targetRole} onChange={e=>setTargetRole(e.target.value)} required minLength={2} maxLength={120} placeholder="e.g. Cybersecurity Analyst"/></label>
      <label>Your resume text<textarea value={resumeText} onChange={e=>setResumeText(e.target.value)} required minLength={80} maxLength={12000} rows={8} placeholder="Paste the relevant text from your resume. Remove personal contact details before sharing."/><small>{resumeText.length.toLocaleString()} / 12,000 characters</small></label>
      <label>Job description<textarea value={jobDescription} onChange={e=>setJobDescription(e.target.value)} required minLength={100} maxLength={12000} rows={8} placeholder="Paste the job description, including responsibilities and required qualifications."/><small>{jobDescription.length.toLocaleString()} / 12,000 characters</small></label>
      <p className="jm-privacy"><AlertCircle size={15}/> Your resume and job description are sent to PATHLY's configured AI service for this comparison. They are not stored as a job-match report.</p>
      {error&&<div className="jm-error"><AlertCircle size={17}/>{error}</div>}
      <button className="jm-submit" disabled={loading}>{loading?<><LoaderCircle className="jm-spin" size={18}/> Comparing evidence…</>:<>Analyse job match <ArrowRight size={18}/></>}</button>
    </form>
    {analysis&&<section className="jm-results" aria-live="polite"><div className="jm-score-card"><div><span className="jm-step">02 · YOUR MATCH REPORT</span><h2>{analysis.overallMatchScore}% evidence match</h2><p>{analysis.summary}</p></div><div className="jm-score-ring" style={{'--score':`${analysis.overallMatchScore}%`} as React.CSSProperties}><strong>{analysis.overallMatchScore}</strong><small>/ 100</small></div></div>
      {analysis.caveats.length>0&&<div className="jm-caveats"><strong>Interpretation notes</strong>{analysis.caveats.map((v,i)=><p key={i}>{v}</p>)}</div>}
      <div className="jm-three"><section className="jm-panel"><h3><CheckCircle2 size={18}/> Matched skills</h3>{analysis.matchedSkills.length?analysis.matchedSkills.map((v,i)=><span className="jm-chip jm-good" key={i}>{v}</span>):<p>No direct evidence identified.</p>}</section><section className="jm-panel"><h3>Partial matches</h3>{analysis.partiallyMatchedSkills.length?analysis.partiallyMatchedSkills.map((v,i)=><span className="jm-chip jm-mid" key={i}>{v}</span>):<p>No partial matches identified.</p>}</section><section className="jm-panel"><h3>Missing evidence</h3>{analysis.missingSkills.length?analysis.missingSkills.map((v,i)=><span className="jm-chip jm-missing" key={i}>{v}</span>):<p>No major missing skills identified from the supplied text.</p>}</section></div>
      <div className="jm-two"><section className="jm-panel"><h3>Strengths in your resume</h3><ul>{analysis.strengths.map((v,i)=><li key={i}>{v}</li>)}</ul></section><section className="jm-panel"><h3>Priority skill gaps</h3>{analysis.gaps.map((v,i)=><article className="jm-gap" key={i}><b className={`jm-priority jm-${v.importance}`}>{v.importance}</b><strong>{v.skill}</strong><p>{v.explanation}</p></article>)}</section></div>
      <section className="jm-panel"><h3>Recommended next actions</h3><ol>{analysis.recommendations.map((v,i)=><li key={i}>{v}</li>)}</ol></section><section className="jm-panel"><h3>Interview preparation questions</h3><ol>{analysis.interviewQuestions.map((v,i)=><li key={i}>{v}</li>)}</ol></section>
      <p className="jm-disclaimer">This is an AI-assisted comparison of the supplied text, not a hiring prediction or an ATS guarantee. Missing evidence does not prove you lack a skill. Verify each recommendation against your actual experience.</p>
      <button className="jm-print" type="button" onClick={()=>window.print()}>Print / Save report</button>
    </section>}
  </main>;
}
