// Test-only preload: fake a connected MongoDB model boundary without opening
// a connection. Do not substitute Firebase Admin, Express or server.ts.
import mongoose from "mongoose";
mongoose.set("autoCreate", false);
mongoose.set("autoIndex", false);
const { PromptModel } = await import("../../models/Prompt.ts");
const { CollectionModel } = await import("../../models/Collection.ts");
const { FavoriteModel } = await import("../../models/Favorite.ts");
mongoose.connect = async (uri) => {
  if (uri !== "mongodb://fixture.invalid/vault") throw new Error("Unexpected fixture URI");
  mongoose.connection.db = { collection: () => ({}) };
  mongoose.connection.readyState = 1;
  return mongoose;
};
for (const [model, methods] of [
  [PromptModel, ["find", "create", "findOneAndUpdate", "findOneAndDelete", "exists"]],
  [CollectionModel, ["find", "create", "exists"]],
  [FavoriteModel, ["find", "findOne", "create", "deleteOne", "deleteMany"]],
]) {
  for (const method of methods) {
    model[method] = () => {
      console.error("UNEXPECTED_FIXTURE_MODEL_ACCESS");
      throw new Error("Test expected authorization before model access");
    };
  }
}
