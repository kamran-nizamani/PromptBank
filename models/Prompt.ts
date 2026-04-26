import mongoose from 'mongoose';

const PromptSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  userId: { type: String, required: true },
  category: { type: String, required: true },
  tags: [String],
  isPublic: { type: Boolean, default: false },
  collectionId: { type: String },
  aiScore: {
    total: Number,
    clarity: Number,
    specificity: Number,
    structure: Number,
    feedback: String
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

export const PromptModel = mongoose.model('Prompt', PromptSchema);
