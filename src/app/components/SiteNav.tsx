'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';

const navLinks = [
  { href: '/generate', label: 'Generate Mod' },
  { href: '/challenge', label: 'Mutation Challenge' },
];

type MenuLink = { href: string; label: string; external: boolean };

const guideLinks: MenuLink[] = [
  { href: '/guide/install', label: 'Install Guide', external: false },
  { href: '/faq', label: 'FAQ', external: false },
  { href: '/mutations', label: 'Mutations Guide', external: false },
  { href: '/guide/off-class-skills', label: 'Off-Class Skills', external: false },
  { href: '/guide/d2r-skill-data', label: 'Modding Notes', external: false },
  { href: '/multiplayer', label: 'Multiplayer Guide', external: false },
  { href: '/guide', label: 'All Guides', external: false },
];

const communityLinks: MenuLink[] = [
  { href: 'https://discord.gg/y5r2sTxwS5', label: 'Discord Community', external: true },
  { href: 'https://ko-fi.com/d2rrando', label: 'Support on Ko-fi', external: true },
  { href: '/changelog', label: 'Patch Notes', external: false },
  { href: '/about', label: 'About', external: false },
];

const itemClass =
  'block px-4 py-2.5 font-cinzel text-[10px] tracking-[0.25em] uppercase text-[#a87830] hover:text-[#c8942a] hover:bg-[#1a0a06] transition-colors';

function NavDropdown({ label, links }: { label: string; links: MenuLink[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className="font-cinzel text-[11px] tracking-[0.2em] md:tracking-[0.3em] uppercase px-2 md:px-3 py-1.5 text-[#a87830] hover:text-[#c8942a] transition-colors flex items-center gap-1"
      >
        {label}
        <span className="text-[10px]">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-1 w-52 bg-[#0e0506] border border-[#3a1510] shadow-lg z-50">
          {links.map(({ href, label, external }) => (
            external ? (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={itemClass}
              >
                {label}
              </a>
            ) : (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={itemClass}>
                {label}
              </Link>
            )
          ))}
        </div>
      )}
    </div>
  );
}

export default function SiteNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 bg-[#060203]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {/* Brand — left */}
        <Link
          href="/"
          className="font-cinzel font-black tracking-[0.14em] text-lg md:text-xl text-[#c8942a] glow-gold uppercase hover:text-[#e0ac4a] transition-colors shrink-0"
        >
          D2R Randomizer
        </Link>

        {/* Nav links — right */}
        <nav className="flex items-center gap-1 flex-wrap w-full md:w-auto justify-center md:justify-end">
          {navLinks.map(({ href, label }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`font-cinzel text-[11px] tracking-[0.2em] md:tracking-[0.3em] uppercase px-2 md:px-3 py-1.5 transition-colors ${
                  isActive
                    ? 'text-[#c8942a]'
                    : 'text-[#a87830] hover:text-[#c8942a]'
                }`}
              >
                {label}
              </Link>
            );
          })}

          <span className="text-[#3a1510] px-1 select-none">|</span>

          <NavDropdown label="Guides" links={guideLinks} />
          <NavDropdown label="Community" links={communityLinks} />
        </nav>
      </div>

      {/* Bottom accent line */}
      <div className="flex items-center">
        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[#7a5818] to-[#c8942a]" />
        <span className="text-[#c8942a] text-[8px] px-2">◆</span>
        <div className="flex-1 h-px bg-gradient-to-l from-transparent via-[#7a5818] to-[#c8942a]" />
      </div>
    </header>
  );
}
