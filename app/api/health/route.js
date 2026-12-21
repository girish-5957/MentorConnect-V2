import { database, respond } from "@/lib/mongodb";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const db = await database();
    await db.command({ ping: 1 }, { timeoutMS: 3000 });
    return respond({ ready: true });
  } catch {
    return respond({ ready: false }, 503);
  }
}
