import { MongoClient } from "mongodb";
const [email, option] = process.argv.slice(2);
if (!email || (option && option !== "--revoke"))
  throw Error("Usage: npm run verify -- alumni@example.edu [--revoke]");
const client = new MongoClient(process.env.MONGODB_URI);
try {
  const db = client.db(process.env.MONGODB_DB || "Bridge");
  const user = await db
    .collection("AlumniData")
    .findOne({ email: email.toLowerCase() });
  if (!user || (!option && !user.onboarded))
    throw Error("No matching completed alumni registration");
  const list = db.collection("VerifiedAlumni");
  if (option) await list.deleteOne({ _id: user._id });
  else
    await list.updateOne(
      { _id: user._id },
      { $set: { verifiedAt: new Date() } },
      { upsert: true },
    );
  console.log(option ? "Verification revoked" : "Verification granted");
} finally {
  await client.close();
}
