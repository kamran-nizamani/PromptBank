import mongoose from 'mongoose';

const FavoriteSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  promptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prompt', required: true },
  createdAt: { type: Date, default: Date.now }
});

export const FavoriteModel = mongoose.model('Favorite', FavoriteSchema);
