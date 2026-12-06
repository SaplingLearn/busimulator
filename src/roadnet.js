// The road, bike and walking network that traffic and people move on. STUB: empty network.
// Contract (see docs/plan-life-and-light.md): loadRoadnet(ctx) -> roadnet object.

export async function loadRoadnet(ctx) {
  return { lanes: [], intersections: [], walk: { nodes: [], edges: [] }, bikeways: [] };
}
