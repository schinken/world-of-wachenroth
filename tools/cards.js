// Shows every plant as its far cards, to compare with the full shapes:
// --js "return (await import('/tools/cards.js')).cards(true)" (false undoes).
// The next refill (camera moved a few metres) brings the full shapes back.

/**
 * @param {boolean} on
 */
export function cards(on) {
  for (const m of window.plants.children) {
    const key = m.material.customProgramCacheKey?.();
    if (key === 'plant-near') {
      m.visible = !on && m.count > 0;
    }
    const imp = m.geometry.attributes.imp;
    if (key !== 'plant-impostor') {
      continue;
    }
    m.userData.rings ||= imp.array.filter((v, i) => i % 3 === 1);
    for (let i = 0; i < imp.count; i++) {
      imp.array[i * 3 + 1] = on ? 0 : m.userData.rings[i];
    }
    imp.needsUpdate = true;
  }
}
