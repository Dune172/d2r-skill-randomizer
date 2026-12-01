import { NextRequest, NextResponse } from 'next/server';
import AdmZip from 'adm-zip';
import { generateMod } from '@/lib/randomizer/generate-mod';
import { AP_CONTRACT_VERSION, type ApManifest } from '@/lib/randomizer/ap-mode';
import { ClassCode } from '@/lib/randomizer/types';
import { CLASS_DEFS } from '@/lib/randomizer/config';
import { DEFAULT_OPEN_ACTS } from '@/lib/randomizer/open-acts/options';
import { apModCacheSegment, apSlotCacheFlags, parseApModOptions } from '@/lib/archipelago/mod-options';
import { seasonCacheTag, seasonDateFor } from '@/lib/seasons/overlay';
import { getCachedFromDisk, setCachedOnDisk, makeCacheKey, withApSegment } from '@/lib/zip-cache';
import { enqueueGeneration, getQueueDepth } from '@/lib/generation-queue';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';

export const maxDuration = 60;

/**
 * POST /api/archipelago/mod — build an Archipelago-mode mod and return the ZIP directly.
 *
 * One call, unlike the public POST /api/randomize + GET /api/download pair, which has to
 * re-derive the same cache key in two routes. The caller here is the companion client,
 * a program, so there is no page to hand a "ready" status to.
 *
 * The manifest travels inside the zip, so the mod and its description cannot drift apart.
 *
 * The settings are the Generate page's, less the ones that fight the Archipelago design
 * (src/lib/archipelago/mod-options.ts lists them): Race Mode replaces seven classes with
 * filler, and a weekly challenge can rewrite the very tables AP mode pins. The client
 * cannot ask for a combination that would not work.
 */

const VALID_CLASSES = new Set<string>(CLASS_DEFS.map(d => d.code));

// A fresh build also carries its manifest, so a manifest request need not unzip it again.
type Built = { zip: Buffer; manifest?: ApManifest };

// Concurrent requests for the same mod share one build.
const pendingBuilds = new Map<string, Promise<Built>>();

export async function POST(request: NextRequest) {
  // Malformed JSON is the caller's mistake, not a server error.
  const body = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'Request body must be a JSON object' }, { status: 400 });
  }

  try {
    if (Number(body.contractVersion) !== AP_CONTRACT_VERSION) {
      return NextResponse.json({
        error: `Contract version mismatch: client sent ${body.contractVersion ?? 'nothing'}, ` +
               `server speaks ${AP_CONTRACT_VERSION}. Download the app again from /archipelago.`,
        serverContractVersion: AP_CONTRACT_VERSION,
      }, { status: 409 });
    }

    const seed = Number(body.seed);
    if (!Number.isInteger(seed) || seed < 1 || seed > 0x7fffffff) {
      return NextResponse.json({ error: 'seed must be a positive 31-bit integer' }, { status: 400 });
    }

    const characterClass = String(body.characterClass ?? '');
    if (!VALID_CLASSES.has(characterClass)) {
      return NextResponse.json({
        error: `Unknown characterClass "${body.characterClass}"`,
        valid: [...VALID_CLASSES],
      }, { status: 400 });
    }

    // This becomes a folder name on the player's disk: reject rather than rewrite, so
    // the client is never told about a folder other than the one it asked for.
    const savepath = String(body.savepath ?? '');
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(savepath)) {
      return NextResponse.json(
        { error: 'savepath must be 1-40 characters: letters, digits, dash or underscore' },
        { status: 400 },
      );
    }

    const s = parseApModOptions(body.options);
    const openActs = s.openActs.length > 0;
    const allActs = [1, 2, 3, 4, 5];

    // No season segment unless the room asked for decorations: without them an AP mod's
    // key must not change when the month does.
    const cacheKey = withApSegment(
      makeCacheKey(seed, 1, s.teleportStaffLevel, allActs, s.hirelingAura, s.teleportStaffDropSource,
        s.disableChat, s.startingCube, s.enablePrereqs, s.xpMultiplier, s.xpActs, s.xpDifficulties, 0,
        s.teleportStaffSpeed, false, false, s.enemyShuffle, false,
        s.seasonal ? seasonCacheTag(seasonDateFor(0)) : '') + apModCacheSegment(s),
      `${characterClass}:${savepath}:${apSlotCacheFlags(s)}:${AP_CONTRACT_VERSION}`,
    );

    const respond = ({ zip, manifest }: Built) =>
      body.format === 'manifest' ? manifestResponse(zip, manifest) : zipResponse(zip, seed, characterClass);

    const cached = getCachedFromDisk(cacheKey);
    if (cached) return respond({ zip: cached });

    const pending = pendingBuilds.get(cacheKey);
    if (pending) return respond(await pending);

    // Queue check before the rate limit, so a retry of a shed request costs no quota.
    if (getQueueDepth() >= 8) {
      return NextResponse.json(
        { error: 'Server is busy generating mods. Try again shortly.' },
        { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
      );
    }
    // Each build is ~47 MB of CPU-heavy output, so the allowance is small.
    const rl = checkRateLimit(`ap:${getClientIp(request)}`, 3, 60_000);
    if (!rl.ok) return rateLimitResponse(rl.retryAfter);

    const build = enqueueGeneration(async (): Promise<Built> => {
      const again = getCachedFromDisk(cacheKey);
      if (again) return { zip: again };

      const { zip, manifest } = await generateMod(seed, {
        classBuild: null,
        weeklyEnabled: false,      // weekly mutations can rewrite the tables AP mode pins
        weekNumber: 0,
        forgottenArts: false,      // disables skill trees altogether
        enablePrereqs: s.enablePrereqs,
        playersEnabled: false,
        playersCount: 1,
        playersActs: allActs,
        startingTeleportStaff: s.teleportStaffLevel > 0,
        teleportStaffLevel: s.teleportStaffLevel,
        teleportStaffDropSource: s.teleportStaffDropSource,
        teleportStaffSpeed: s.teleportStaffSpeed,
        hirelingAura: s.hirelingAura,
        disableChat: s.disableChat,
        startingHoradricCube: s.startingCube,
        xpMultiplier: s.xpMultiplier,
        xpActs: s.xpActs,
        xpDifficulties: s.xpDifficulties,
        shuffleAmount: s.shuffleAmount,
        extras: { seasonal: s.seasonal, anyClassItems: s.anyClassItems },
        itemRando: s.itemRando,
        raceMode: false,           // would replace seven classes with Prayer filler
        enemyShuffle: s.enemyShuffle,
        // The starter save only: the quest shuffle is not part of AP mode.
        openActs: openActs
          ? { ...DEFAULT_OPEN_ACTS, acts: s.openActs, hardcore: s.hardcore, name: s.starterName }
          : DEFAULT_OPEN_ACTS,
        mutationIds: [],
        customMutations: [],
        ap: {
          characterClass: characterClass as ClassCode, savepath,
          keyItems: s.keyItems, pooledStats: s.pooledStats, openActs,
        },
      });
      if (!manifest) throw new Error('Archipelago mode produced no manifest');

      // Disk only: a slot's mod is fetched once or twice, and must not evict public
      // seeds from the memory tier. Not counted: the public seed counter is for public
      // seeds, and this endpoint is an unlisted preview.
      setCachedOnDisk(cacheKey, zip);
      return { zip, manifest };
    });
    pendingBuilds.set(cacheKey, build);
    try {
      return respond(await build);
    } finally {
      pendingBuilds.delete(cacheKey);
    }
  } catch (error) {
    console.error('Archipelago mod error:', error);
    return NextResponse.json(
      { error: 'Failed to generate the Archipelago mod.' },
      { status: 500 },
    );
  }
}

/**
 * Just the manifest. A fresh build passes the object it serialized into the zip; a cache
 * hit reads it back out of the zip. Either way it is the one that ships.
 */
function manifestResponse(zip: Buffer, manifest?: ApManifest): NextResponse {
  if (manifest) return NextResponse.json(manifest);
  const entry = new AdmZip(zip)
    .getEntries()
    .find(e => e.entryName.endsWith('d2rr-ap-manifest.json'));
  if (!entry) {
    return NextResponse.json({ error: 'Manifest missing from generated zip' }, { status: 500 });
  }
  return NextResponse.json(JSON.parse(entry.getData().toString('utf-8')));
}

function zipResponse(zip: Buffer, seed: number, characterClass: string): NextResponse {
  // A stream hands over the Buffer as it is; `new Uint8Array(zip)` would copy all ~47 MB.
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(zip);
      controller.close();
    },
  });
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Length': String(zip.byteLength),
      'Content-Disposition': `attachment; filename="d2rr_ap_${seed}_${characterClass}.zip"`,
      'X-D2RR-Contract-Version': String(AP_CONTRACT_VERSION),
      'Cache-Control': 'no-store',
    },
  });
}
