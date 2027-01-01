/** Shown above the generator when it was opened from a tester link (src/lib/playtest.ts). */
export default function PlaytestNote() {
  return (
    <p className="rounded border border-[#8a6020] bg-[#1a0d08] px-4 py-3 text-sm leading-relaxed text-[#e8d5a0]">
      <strong className="text-[#f0c040]">Playtest.</strong>{' '}
      Mods you make here have options and rules that aren&apos;t on the public page yet. They are part of the links you
      share from this page too, so please only share those with other testers.
    </p>
  );
}
