"use client";

import { useEffect, useRef } from "react";

// Same waving flag as the garage site: two halves that fold while the flag turns.
const shapes = [
  [
    "M18.8935 157.8042 L34.1672 157.8042 L49.4408 157.8039 L88.6036 157.8042 L98.0407 100.27 L28.3302 100.27 Z",
    "M27.687 110.1911 L65.5033 111.587 L58.0602 157.799 L88.6046 157.799 L98.0407 100.27 L27.687 104.5137 Z",
  ],
  [
    "M177.1669 42.7355 L157.5853 42.7355 L138.0037 42.7355 L107.4567 42.7355 L98.0197 100.2703 L167.7302 100.2703 Z",
    "M168.3941 90.3489 L130.5777 88.953 L138.0208 42.741 L107.4764 42.741 L98.0404 100.27 L168.3941 96.0263 Z",
  ],
];

export default function LoaderFlag() {
  const svg = useRef<SVGSVGElement>(null);

  // CSS cannot stop SVG <animate>, so reduced motion is handled here.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (media.matches) {
        svg.current?.pauseAnimations();
        svg.current?.setCurrentTime(0);
      } else {
        svg.current?.unpauseAnimations();
      }
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div className="loader-flag" aria-hidden="true">
      <svg ref={svg} className="loader-flag-art" viewBox="0 0 200 200" fill="#f1f1f1">
        {shapes.map(([flag, folded], index) => (
          <path key={index} d={flag}>
            <animate
              attributeName="d"
              dur="1.76s"
              repeatCount="indefinite"
              values={`${flag};${flag};${folded};${folded};${flag};${flag}`}
              keyTimes="0;0.25;0.431818;0.568182;0.75;1"
              calcMode="spline"
              keySplines="0.6 0 0.4 1;0.6 0 0.4 1;0.6 0 0.4 1;0.6 0 0.4 1;0.6 0 0.4 1"
            />
          </path>
        ))}
      </svg>
    </div>
  );
}
