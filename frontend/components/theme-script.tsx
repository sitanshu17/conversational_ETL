import { STORAGE_KEYS } from '@/lib/config';

/**
 * Applies the persisted theme before first paint (see Next.js "Preventing
 * flash before hydration"). The script type flips to text/plain on the client
 * so React doesn't warn about rendering a <script>.
 */
const script = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEYS.preferences)})||'{}');var t=(p.state&&p.state.theme)||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export function ThemeScript() {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
