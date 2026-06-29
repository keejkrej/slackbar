import { artifactsBaseDir } from "@slackbar/shared";
import { serveFile } from "@/lib/serve-file";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await ctx.params;
  return serveFile(artifactsBaseDir(), path);
}
