import { Router, type Request, type Response, type NextFunction } from 'express';
import mongoose, { Schema } from 'mongoose';
import { z } from 'zod';
import type { AuthenticatedRequest } from './auth.js';

const jobSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, required: true, index: true },
  role: { type: String, required: true, trim: true, maxlength: 120 },
  company: { type: String, required: true, trim: true, maxlength: 120 },
  location: { type: String, default: '', maxlength: 120 },
  type: { type: String, default: 'Full-time', maxlength: 40 },
  url: { type: String, default: '', maxlength: 500 },
  status: { type: String, enum: ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'], default: 'Saved' },
  appliedAt: { type: String, default: '' },
  deadline: { type: String, default: '' },
  notes: { type: String, default: '', maxlength: 3000 }
}, { timestamps: true, versionKey: false });
jobSchema.index({ owner: 1, createdAt: -1 });
const JobApplication = mongoose.models.JobApplication || mongoose.model('JobApplication', jobSchema);

const inputSchema = z.object({
  role: z.string().trim().min(2).max(120), company: z.string().trim().min(1).max(120),
  location: z.string().max(120).default(''), type: z.string().max(40).default('Full-time'),
  url: z.string().max(500).default(''), status: z.enum(['Saved', 'Applied', 'Interview', 'Offer', 'Rejected']).default('Saved'),
  appliedAt: z.string().max(30).default(''), deadline: z.string().max(30).default(''), notes: z.string().max(3000).default('')
}).strict();
const router = Router();
function handler(fn: (req: AuthenticatedRequest, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => fn(req as AuthenticatedRequest, res).catch(next);
}
function serialize(item: any) {
  return { id: String(item._id), role: item.role, company: item.company, location: item.location, type: item.type, url: item.url, status: item.status, appliedAt: item.appliedAt, deadline: item.deadline, notes: item.notes, createdAt: new Date(item.createdAt).toISOString(), updatedAt: new Date(item.updatedAt).toISOString() };
}
router.get('/', handler(async (req, res) => {
  const items = await JobApplication.find({ owner: req.userId }).sort({ createdAt: -1 }).lean();
  res.json({ jobs: items.map(serialize) });
}));
router.post('/', handler(async (req, res) => {
  const input = inputSchema.parse(req.body);
  const item = await JobApplication.create({ ...input, owner: req.userId });
  res.status(201).json({ job: serialize(item) });
}));
router.put('/:id', handler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(404).json({ error: 'Job application not found.' }); return; }
  const input = inputSchema.parse(req.body);
  const item = await JobApplication.findOneAndUpdate({ _id: req.params.id, owner: req.userId }, { $set: input }, { new: true, runValidators: true }).lean();
  if (!item) { res.status(404).json({ error: 'Job application not found.' }); return; }
  res.json({ job: serialize(item) });
}));
router.delete('/:id', handler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(404).json({ error: 'Job application not found.' }); return; }
  const item = await JobApplication.findOneAndDelete({ _id: req.params.id, owner: req.userId });
  if (!item) { res.status(404).json({ error: 'Job application not found.' }); return; }
  res.status(204).end();
}));
export { router as jobTrackerRouter };
