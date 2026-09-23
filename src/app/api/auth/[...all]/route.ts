import { getAuth } from "@/lib/server/auth";
import { guarded } from "@/lib/server/http";

const handle = (request: Request) => guarded(async () => (await getAuth()).handler(request));

export { handle as GET, handle as POST };
