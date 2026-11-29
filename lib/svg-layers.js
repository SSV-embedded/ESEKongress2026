// Native reveal.js fragments control layers in a separate, same-origin SVG.
export default function SvgLayers() {
  const inkscape = "http://www.inkscape.org/namespaces/inkscape";
  const cleanups = [];
  return {
    id: "svg-layers",
    init(deck) {
      const hosts = deck.getSlidesElement().querySelectorAll("[data-svg]");
      for (const host of hosts) {
        const source = host.dataset.svg;
        const names =
          host.dataset.steps?.length > 0 ? host.dataset.steps.split("|") : [];
        const label = host.dataset.label || source;
        const transitionSpeed = host.dataset.transitionSpeed || "350ms";

        // Marker nodes for fragment handling
        const nodes = names.map(() => {
          const marker = document.createElement("span");
          marker.className = "fragment";
          marker.setAttribute("aria-hidden", "true");
          marker.style.position = "absolute";
          return marker;
        });

        let layers = [];
        function sync() {
          layers.forEach(({ layer, opacity }, i) => {
            const shown = nodes[i].classList.contains("visible");
            layer.style.opacity = shown ? opacity : "0";
            layer.toggleAttribute("data-layer-inactive", !shown);
          });
        }

        const object = document.createElement("object");
        object.type = "image/svg+xml";
        object.setAttribute("aria-label", label);
        object.style.cssText = "width:100%;height:100%;opacity:0";
        object.data = source;
        object.addEventListener("load", load);
        function load() {
          const svg = object.contentDocument?.documentElement;

          const groups = [...svg.querySelectorAll("g")];
          const selected = names.map((name) => {
            let layer = groups.find(
              (g) => g.getAttributeNS(inkscape, "label") === name,
            );
            if (!layer)
              throw new Error(`Cannot find find Layer with name ${name}`);
            return layer;
          });

          const style = svg.ownerDocument.createElementNS(
            svg.namespaceURI,
            "style",
          );
          style.textContent = `
              [data-reveal-layer] { transition: opacity ${transitionSpeed} ease-in-out; }
              [data-layer-inactive] { pointer-events: none !important; }
              @media (prefers-reduced-motion: reduce) {
                [data-reveal-layer] { transition-duration: 0s; }
              }
            `;
          svg.append(style);

          layers = selected.map((layer) => {
            console.log(layer);
            const opacity =
              svg.ownerDocument.defaultView.getComputedStyle(layer).opacity;
            layer.setAttribute("data-reveal-layer", "");
            return { layer, opacity: opacity === undefined ? "1" : opacity };
          });
          svg.style.width = "100%";
          svg.style.height = "100%";
          sync();

          object.style.opacity = "1";
        }

        host.append(object, ...nodes);
        ["ready", "slidechanged", "fragmentshown", "fragmenthidden"].forEach(
          (event) => deck.on(event, sync),
        );
        cleanups.push(() => {
          events.forEach((event) => deck.off(event, sync));
          object.removeEventListener("load", load);
          for (const item of [object, ...nodes]) item.remove();
        });
      }
    },
    destroy() {
      // Consumes clean-up callbacks
      cleanups.splice(0).forEach((cleanup) => cleanup());
    },
  };
}
