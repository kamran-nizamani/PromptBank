import mongoose from 'mongoose';

const CollectionSchema = new mongoose.Schema({
  name: { type: String, required: true },
  userId: { type: String, required: true },
  color: { type: String, default: 'text-indigo-500' },
  createdAt: { type: Date, default: Date.now }
});

export const CollectionModel = mongoose.model('Collection', CollectionSchema);
