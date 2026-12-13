// Optional Gaussian Splat Lite adapter. The host supplies its reviewed
// dependency and a locally approved scan. Never resolve a visitor's URL here.
export function createRadView({ library, renderer, scene, url, transform, compact = false, onFailure }) {
  const asset = new URL(url, location.href);
  if (asset.origin !== location.origin || !/^https?:$/.test(asset.protocol) ||
      asset.username || asset.password || !asset.pathname.endsWith('.rad')) {
    throw new TypeError('Use a trusted local RAD file');
  }
  const budget = compact ? [130000, 380000] : [200000, 740000];
  let disposed = false, started = false, previous, bad;
  let fail;
  const errors = new Promise((_, reject) => { fail = reject; });
  // Preparation can be cancelled before a scheduler has returned its first promise.
  errors.catch(() => {});
  const stream = new library.RadStreamScheduler({
    splatBudget: budget[0], splatBudgetTolerance: 0, fadeDurationMs: 0,
    maxResidentCpuBytes: (compact ? 80 : 128) * 1048576,
    maxResidentGpuBytes: (compact ? 64 : 96) * 1048576,
    maxConcurrentLoads: 2, cooldownMs: 500,
    onError(error) {
      if (disposed || bad) return;
      bad = error;
      fail(error);
      onFailure?.(error);
    },
  });
  const splats = new library.GaussianSplatRenderer({ renderer, depthTest: true, minPixelRadius: .65 });
  scene.add(stream.group, splats);
  function update(camera, preview, width, height) {
    if (disposed || bad) return;
    const target = budget[preview ? 0 : 1];
    if (stream.splatBudget !== target) stream.splatBudget = target;
    if (previous !== camera) {
      if (previous) stream.deleteCamera(previous);
      stream.setCamera(camera);
      previous = camera;
    }
    if (width > 0 && height > 0) stream.setResolution(camera, width, height);
    else stream.setResolutionFromRenderer(camera, renderer);
    stream.update();
  }
  let timeout, raf;
  // Drive uploads while the view is still offscreen. Failure leaves the
  // calling host on its existing side, with no capability to walk through.
  async function prepare(camera, maxMs = 18000) {
    if (started || disposed) throw new Error('Create a fresh view to prepare again');
    started = true;
    const tick = () => {
      if (disposed) return;
      try {
        update(camera, true);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      } catch (error) { fail(error); }
    };
    timeout = setTimeout(() => fail(new Error('Scan did not become ready')), maxMs);
    try {
      const first = Promise.all([stream.addSource({ url: asset.href, transform }), stream.firstRenderable]);
      tick();
      await Promise.race([first, errors]);
      if (disposed || bad) throw bad ?? new Error('Scan was released');
      await Promise.race([splats.update({ scene, camera }), errors]);
      if (disposed || bad) throw bad ?? new Error('Scan was released');
      renderer.render(scene, camera);
    } finally {
      cancelAnimationFrame(raf);
      clearTimeout(timeout);
    }
  }
  return {
    prepare, update,
    stats() {
      const { visibleSplats, residentCpuBytes, residentGpuBytes } = stream.stats;
      return { visibleSplats, residentCpuBytes, residentGpuBytes, budget: stream.splatBudget };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (started) fail(new Error('Scan was released'));
      cancelAnimationFrame(raf);
      clearTimeout(timeout);
      stream.group.removeFromParent();
      splats.removeFromParent();
      stream.dispose();
      splats.dispose();
    },
  };
}
