import { getAllWork } from "@/lib/work";
import { coverSvg } from "@/lib/work-cover";

// The project covers as files, so the front page's HTML does not carry them.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllWork().flatMap((w) => (w.arch ? [{ file: `${w.slug}.svg` }] : []));
}

export async function GET(_: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const arch = getAllWork().find((w) => `${w.slug}.svg` === file)?.arch;
  if (!arch) return new Response(null, { status: 404 });
  return new Response(coverSvg(arch), { headers: { "Content-Type": "image/svg+xml" } });
}
