// A single listener also covers controls in portals and lazy-loaded screens.
// Animate the individual scale property so layout, transforms and focus rings
// owned by the control remain intact.
export function installInteractionMotion() {
  if (!window.matchMedia || !Element.prototype.animate) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const active = new Map<Element, Animation>();
  function animate(target: Element, frames: Keyframe[], duration: number) {
    if (reduced.matches || document.hidden || target.closest("[inert],[aria-disabled=true],:disabled,[data-motion=off]")) return;
    active.get(target)?.cancel();
    const effect = target.animate(frames, { duration, easing: "cubic-bezier(.2,.7,.3,1)" });
    active.set(target, effect);
    effect.oncancel = effect.onfinish = () => {
      if (active.get(target) === effect) active.delete(target);
    };
  }
  function activate(event: Event) {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest('button, a[href], summary, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="radio"], [role="checkbox"], input[type="checkbox"], input[type="radio"]');
    if (!control || control.closest('[contenteditable="true"],.student-character__button')) return;
    // Home cards have a calmer, whole-card spring. Animate one surface per
    // activation rather than bouncing both the icon and its button.
    if (control.matches('[data-home-press], .study-primary, .study-ask, .study-panel, .home-illustrated-card') &&
        control.closest('.study-start, .home-dashboard, .tmz-home')) {
      animate(control, [{ scale: ".985" }, { scale: "1.008", offset: .57 }, { scale: "1" }], 250);
      return;
    }
    const artwork = control.querySelector(".home-card-art");
    if (artwork) animate(artwork, [{ scale: ".89" }, { scale: "1.07", offset: .56 }, { scale: "1" }], 295);
    else animate(control, [{ scale: ".975" }, { scale: "1" }], 185);
  }
  function change(event: Event) {
    if (event.target instanceof HTMLSelectElement) animate(event.target, [{ scale: ".98" }, { scale: "1" }], 200);
  }
  function invalid(event: Event) {
    if (event.target instanceof HTMLElement) animate(event.target,
      [{ translate: "0px" }, { translate: "-3px" }, { translate: "2px" }, { translate: "0px" }], 230);
  }
  function stop() {
    active.forEach(effect => effect.cancel());
    active.clear();
  }
  document.addEventListener("click", activate, true);
  document.addEventListener("change", change, true);
  document.addEventListener("invalid", invalid, true);
  reduced.addEventListener?.("change", stop);
  return () => {
    stop();
    document.removeEventListener("click", activate, true);
    document.removeEventListener("change", change, true);
    document.removeEventListener("invalid", invalid, true);
    reduced.removeEventListener?.("change", stop);
  };
}
