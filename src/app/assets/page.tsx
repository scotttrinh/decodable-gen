import { redirect } from "next/navigation"

export default async function AssetsPage({
}: {
  searchParams?: Promise<{ world?: string }>
}) {
  const { world } = (await searchParams) ?? {}
  redirect(world ? `/worlds/${world}/assets` : "/worlds")
}
