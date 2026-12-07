import React, { useEffect, useRef, useState } from "react";
import { ConciergeBell, Package, Utensils, Wine } from "lucide-react";
import { cachedMaterialImage, resolveMaterialImage, searchNameOf } from "./materialImage";
import "./MaterialThumb.css";

export interface MaterialThumbProps {
  description?: string | null;
  groupDescription?: string | null;
  /** BEVERAGE | FOOD | MINIBAR | TOBACCO | GENERAL; picks the fallback icon. */
  productClass?: string | null;
  size?: number;
  className?: string;
}

const icon = (productClass: string | null | undefined, size: number) => {
  switch ((productClass ?? "").toUpperCase()) {
    case "BEVERAGE":
      return <Wine size={size} />;
    case "FOOD":
      return <Utensils size={size} />;
    case "MINIBAR":
      return <ConciergeBell size={size} />;
    default:
      return <Package size={size} />;
  }
};

/** Material picture from an open source, loaded when it scrolls into view; a class icon stands in until then. */
const MaterialThumb: React.FC<MaterialThumbProps> = ({ description, groupDescription, productClass, size = 44, className }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const key = (searchNameOf(description) || groupDescription || "").toLowerCase();
  const [url, setUrl] = useState<string | null>(() => (key ? cachedMaterialImage(key) ?? null : null));
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
    const known = key ? cachedMaterialImage(key) : undefined;
    if (known !== undefined) {
      setUrl(known);
      return undefined;
    }
    setUrl(null);
    const node = ref.current;
    if (!node || !key) return undefined;
    let active = true;
    const start = () => {
      resolveMaterialImage(description, groupDescription).then((found) => active && setUrl(found));
    };
    if (typeof IntersectionObserver === "undefined") {
      start();
      return () => {
        active = false;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [key, description, groupDescription]);

  return (
    <span
      ref={ref}
      className={`mthumb mthumb--${(productClass ?? "general").toLowerCase()}${className ? ` ${className}` : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {url && !broken ? (
        <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        icon(productClass, Math.round(size * 0.45))
      )}
    </span>
  );
};

export default MaterialThumb;
