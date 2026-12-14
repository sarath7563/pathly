import { useEffect, useMemo, useState } from 'react';
import { api, post, put } from './api';
import CareerRoleSuggestions from './CareerRoleSuggestions';
import { BriefcaseBusiness, Building2, CalendarDays, Check, CirclePlus, ExternalLink, Filter, Search, Trash2, X, Cloud, CloudOff } from 'lucide-react';
import './job-tracker.css';

type Status = 'Saved' | 'Applied' | 'Interview' | 'Offer' | 'Rejected';
type Job = { id: string; role: string; company: string; location: string; type: string; url: string; status: Status; appliedAt: string; deadline: string; notes: string; createdAt: string; updatedAt?: string };
type JobInput = Omit<Job, 'id' | 'createdAt' | 'updatedAt'>;
const STORAGE_KEY = 'pathly.jobTracker.v1';
const statuses: Status[] = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];
const emptyForm: JobInput = { role: '', company: '', location: '', type: 'Full-time', url: '', status: 'Saved', appliedAt: '', deadline: '', notes: '' };
const readJobs = (): Job[] => { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };

export function JobTrackerPage() {
  const [jobs, setJobs] = useState<Job[]>(readJobs);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<JobInput>(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState(false);
  const [syncMessage, setSyncMessage] = useState('Connecting your tracker…');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await api<{ jobs: Job[] }>('/jobs');
        if (!active) return;
        if (response.jobs.length) {
          setJobs(response.jobs);
          setSyncMessage('Your applications are synced to your account.');
        } else {
          const legacy = readJobs();
          if (legacy.length) {
            const migrated: Job[] = [];
            for (const item of legacy) {
              const { id: _oldId, createdAt: _oldDate, ...payload } = item;
              const saved = await post<{ job: Job }>('/jobs', payload);
              migrated.push(saved.job);
            }
            setJobs(migrated);
            setSyncMessage(`Migrated ${migrated.length} saved application${migrated.length === 1 ? '' : 's'} to your account.`);
          } else setSyncMessage('Your applications will sync securely to your account.');
        }
        setCloudAvailable(true);
      } catch {
        if (active) { setCloudAvailable(false); setSyncMessage('Cloud sync is unavailable. Your changes are kept on this device until the connection returns.'); }
      } finally { if (active) setReady(true); }
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs)); }, [jobs]);

  const visible = useMemo(() => jobs.filter(j => (filter === 'All' || j.status === filter) && `${j.role} ${j.company} ${j.location}`.toLowerCase().includes(query.toLowerCase())).sort((a,b) => b.createdAt.localeCompare(a.createdAt)), [jobs, filter, query]);
  const counts = useMemo(() => ({ total: jobs.length, applied: jobs.filter(j => ['Applied','Interview','Offer','Rejected'].includes(j.status)).length, interviews: jobs.filter(j => j.status === 'Interview').length, offers: jobs.filter(j => j.status === 'Offer').length }), [jobs]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (!form.role.trim() || !form.company.trim() || busy) return;
    setBusy(true);
    try {
      if (cloudAvailable) {
        if (editing) {
          const response = await put<{ job: Job }>(`/jobs/${editing}`, form);
          setJobs(old => old.map(j => j.id === editing ? response.job : j));
        } else {
          const response = await post<{ job: Job }>('/jobs', form);
          setJobs(old => [response.job, ...old]);
        }
        setSyncMessage('Saved and synced to your account.');
      } else if (editing) setJobs(old => old.map(j => j.id === editing ? { ...j, ...form } : j));
      else setJobs(old => [{ ...form, id: crypto.randomUUID(), createdAt: new Date().toISOString() }, ...old]);
      setForm(emptyForm); setEditing(null); setShowForm(false);
    } catch (error) { setSyncMessage(error instanceof Error ? error.message : 'Could not sync this change.'); }
    finally { setBusy(false); }
  };
  const edit = (job: Job) => { const { id, createdAt: _createdAt, updatedAt: _updatedAt, ...fields } = job; setForm(fields); setEditing(id); setShowForm(true); };
  const remove = async (id: string) => {
    if (!window.confirm('Delete this job application?')) return;
    try { if (cloudAvailable) await api(`/jobs/${id}`, { method: 'DELETE' }); setJobs(old => old.filter(j => j.id !== id)); }
    catch (error) { setSyncMessage(error instanceof Error ? error.message : 'Could not delete this application.'); }
  };
  const updateStatus = async (id: string, status: Status) => {
    const current = jobs.find(j => j.id === id); if (!current) return;
    const updated = { ...current, status };
    try {
      if (cloudAvailable) {
        const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...payload } = updated;
        const response = await put<{ job: Job }>(`/jobs/${id}`, payload);
        setJobs(old => old.map(j => j.id === id ? response.job : j));
      } else setJobs(old => old.map(j => j.id === id ? updated : j));
    } catch (error) { setSyncMessage(error instanceof Error ? error.message : 'Could not update this application.'); }
  };
  return <main className="job-tracker-page">
    <CareerRoleSuggestions />
    <header className="jt-heading"><div><span className="jt-eyebrow">CAREER WORKSPACE</span><h1>Job application tracker</h1><p>Organise opportunities, track every application, and keep your next move clear.</p><div className={`jt-sync ${cloudAvailable ? 'is-online' : 'is-offline'}`}>{cloudAvailable ? <Cloud size={15}/> : <CloudOff size={15}/>} {ready ? syncMessage : 'Connecting your tracker…'}</div></div><button className="jt-primary" onClick={() => { setForm(emptyForm); setEditing(null); setShowForm(true); }}><CirclePlus size={18}/> Add opportunity</button></header>
    <section className="jt-stats"><article><span>Total opportunities</span><strong>{counts.total}</strong><small>Saved in your tracker</small></article><article><span>Applications</span><strong>{counts.applied}</strong><small>Submitted or progressed</small></article><article><span>Interviews</span><strong>{counts.interviews}</strong><small>Active interview stages</small></article><article><span>Offers</span><strong>{counts.offers}</strong><small>Positive outcomes</small></article></section>
    <section className="jt-panel"><div className="jt-toolbar"><div className="jt-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search role, company or location"/></div><div className="jt-filter"><Filter size={16}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></div></div>
      {visible.length ? <div className="jt-list">{visible.map(job=><article className="jt-job" key={job.id}><div className="jt-company-icon"><Building2 size={21}/></div><div className="jt-job-main"><div className="jt-job-title"><div><h3>{job.role}</h3><p>{job.company}{job.location ? ` · ${job.location}` : ''}</p></div><span className={`jt-status jt-${job.status.toLowerCase()}`}>{job.status}</span></div><div className="jt-meta"><span>{job.type}</span>{job.appliedAt && <span><CalendarDays size={13}/> Applied {job.appliedAt}</span>}{job.deadline && <span><CalendarDays size={13}/> Deadline {job.deadline}</span>}</div>{job.notes && <p className="jt-notes">{job.notes}</p>}<div className="jt-actions"><label>Move to <select value={job.status} onChange={e=>void updateStatus(job.id,e.target.value as Status)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>{job.url && <a href={job.url} target="_blank" rel="noreferrer">Open listing <ExternalLink size={13}/></a>}<button onClick={()=>edit(job)}>Edit</button><button className="jt-delete" onClick={()=>void remove(job.id)} aria-label="Delete job"><Trash2 size={15}/></button></div></div></article>)}</div> : <div className="jt-empty"><BriefcaseBusiness size={34}/><h3>{jobs.length ? 'No matching opportunities' : 'Your next opportunity starts here'}</h3><p>{jobs.length ? 'Try another search or status filter.' : 'Save a job listing to start tracking your applications and interview progress.'}</p>{!jobs.length && <button className="jt-primary" onClick={()=>{setForm(emptyForm);setShowForm(true);}}><CirclePlus size={17}/> Add your first job</button>}</div>}
    </section>
    {showForm && <div className="jt-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false);}}><section className="jt-modal"><div className="jt-modal-head"><div><span className="jt-eyebrow">OPPORTUNITY DETAILS</span><h2>{editing ? 'Edit opportunity' : 'Add a job opportunity'}</h2></div><button onClick={()=>setShowForm(false)} aria-label="Close"><X/></button></div><form onSubmit={event=>void submit(event)}><div className="jt-form-grid"><label>Job title *<input required list="pathly-it-role-suggestions" value={form.role} onChange={e=>setForm({...form,role:e.target.value})} placeholder="e.g. Junior Data Analyst"/></label><label>Company *<input required value={form.company} onChange={e=>setForm({...form,company:e.target.value})} placeholder="Company name"/></label><label>Location<input value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="e.g. Hyderabad / Remote"/></label><label>Employment type<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option>Full-time</option><option>Internship</option><option>Part-time</option><option>Contract</option><option>Remote</option></select></label><label>Application status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value as Status})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label>Job listing URL<input type="url" value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://..."/></label><label>Applied date<input type="date" value={form.appliedAt} onChange={e=>setForm({...form,appliedAt:e.target.value})}/></label><label>Deadline<input type="date" value={form.deadline} onChange={e=>setForm({...form,deadline:e.target.value})}/></label></div><label className="jt-notes-label">Notes<textarea rows={3} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Recruiter contact, follow-up date, interview notes..."/></label><div className="jt-modal-actions"><button type="button" className="jt-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="jt-primary" type="submit" disabled={busy}><Check size={17}/>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save opportunity'}</button></div></form></section></div>}
  </main>;
}
export default JobTrackerPage;
