// Per-frame visibility work for the static world (chunks, distance bands, LOD). STUB: does nothing yet.
// Contract (see docs/plan-life-and-light.md): createCulling(ctx) -> { update(dt, ctx), stats?() }.

export async function createCulling(ctx) {
  return { update() {} };
}
