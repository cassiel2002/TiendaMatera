import { forwardRef, type AnchorHTMLAttributes } from "react";
import { hrefToHash, navigate } from "../router";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; prefetch?: boolean; scroll?: boolean };

/** Reemplazo de next/link para la demo: navega por #hash. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, onClick, prefetch: _p, scroll = true, ...rest }, ref) {
  void _p;
  const hash = hrefToHash(href);
  return (
    <a
      ref={ref}
      href={hash}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        navigate(href);
        if (scroll && !hash.startsWith("#categoria-")) window.scrollTo({ top: 0 });
      }}
      {...rest}
    />
  );
});
export default Link;
