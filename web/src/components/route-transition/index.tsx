import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useLocation, type Location } from "react-router-dom";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function RouteTransition({
  children,
}: {
  children: (location: Location) => ReactNode;
}) {
  const location = useLocation();
  const [renderLocation, setRenderLocation] = useState(location);
  const renderedPath = useRef(location.pathname);
  const activeTransition = useRef<ViewTransition | null>(null);

  useLayoutEffect(() => {
    if (location.pathname === renderedPath.current) {
      setRenderLocation(location);
      return;
    }

    const update = (sync = false) => {
      renderedPath.current = location.pathname;
      if (sync) {
        flushSync(() => setRenderLocation(location));
      } else {
        setRenderLocation(location);
      }
      window.scrollTo(0, 0);
    };

    if (
      !document.startViewTransition ||
      window.matchMedia(REDUCED_MOTION_QUERY).matches
    ) {
      update();
      return;
    }

    activeTransition.current?.skipTransition();
    try {
      const transition = document.startViewTransition(() => update(true));
      activeTransition.current = transition;
      void transition.finished
        .catch(() => {
          // A skipped or interrupted transition is harmless; the route is already updated.
        })
        .finally(() => {
          if (activeTransition.current === transition) activeTransition.current = null;
        });
    } catch {
      update();
    }
  }, [location]);

  useLayoutEffect(() => {
    return () => activeTransition.current?.skipTransition();
  }, []);

  return (
    <div className="route-view" key={renderLocation.pathname} data-route-path={renderLocation.pathname}>
      {children(renderLocation)}
    </div>
  );
}
