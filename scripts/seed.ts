import { getWorkspace } from "../src/data/workspace-bootstrap"

async function main() {
  console.log("Forcing workspace seed...")
  const ws = getWorkspace()
  ws.ensureSeeded(true)
  console.log("Done!")
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
