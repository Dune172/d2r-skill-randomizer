import { NextRequest, NextResponse } from 'next/server';
import { seedFromString } from '@/lib/randomizer/seed';
import { getCached, makeCacheKey, withBuildSegment } from '@/lib/zip-cache';
import { BuildRequestError, resolveClassBuild } from '@/lib/builder/class-build-server';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { getActiveMutations } from '@/lib/mutations/registry';
import { getCurrentWeekNumber } from '@/lib/challenge/week';
import { challengeItemRando, challengeOpenActs, challengeRandomizesMonsters } from '@/lib/challenge/rules';
import { DEFAULT_OPEN_ACTS, openActsCacheSegment, openActsFromParams, withLaunchedPool } from '@/lib/randomizer/open-acts/options';
import { mutationCacheSegment, parseMutationParam } from '@/lib/mutations/custom';
import { parseSkillPoints, skillPointsCacheSegment } from '@/lib/skill-points';
import { parseShuffleAmount, shuffleAmountCacheSegment } from '@/lib/shuffle-amount';
import { leftOutCacheSegment, ownClassSkillsCacheSegment, parseLeftOutClasses, parseOwnClassSkills } from '@/lib/skill-mix';
import { DEFAULT_MOD_EXTRAS, modExtrasCacheSegment, modExtrasFromParams } from '@/lib/mod-extras';
import { DEFAULT_QOL, qolCacheSegment, qolFromParams } from '@/lib/qol';
import { DEFAULT_EXPLORATION, explorationCacheSegment, explorationFromParams } from '@/lib/exploration';
import { baseGameCacheSegment, baseGameFromParams, baseGameModName } from '@/lib/base-game';
import { itemRandoCacheSegment, parseItemRando } from '@/lib/item-rando';
import { resolveStartingPresents, startingPresentsCacheSegment } from '@/lib/challenge/early-presents';

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  try {
    // Lighter rate limit than /randomize — downloads are cheap, but we still
    // don't want someone hammering the endpoint in a loop.
    const ip = getClientIp(request);
    const rl = checkRateLimit(`download:${ip}`, 30, 60_000);
    if (!rl.ok) {
      return rateLimitResponse(rl.retryAfter);
    }

    const { searchParams } = new URL(request.url);
    const seedParam = searchParams.get('seed');
    const playersParam = searchParams.get('players');
    // Class Builder downloads carry the share code instead of a seed. It must resolve
    // to the same canonical code and seed /api/randomize keyed the zip under.
    const buildParam = searchParams.get('build');
    let classBuild: ReturnType<typeof resolveClassBuild> | null = null;
    if (buildParam) {
      try {
        classBuild = resolveClassBuild(buildParam);
      } catch (e) {
        if (e instanceof BuildRequestError) return NextResponse.json({ error: e.message }, { status: 400 });
        throw e;
      }
    }

    if (!seedParam && !classBuild) {
      return NextResponse.json({ error: 'Seed parameter required' }, { status: 400 });
    }

    const teleportParam = searchParams.get('teleportStaff');
    const dropSourceParam = searchParams.get('dropSource') || 'Corpsefire';
    const actsParam = searchParams.get('acts');
    const seed = classBuild ? classBuild.seed
      : isNaN(Number(seedParam)) ? seedFromString(seedParam!) : Number(seedParam);
    const playersCount = Math.min(8, Math.max(1, Number(playersParam) || 1));
    const weeklyParam = !classBuild && searchParams.get('weekly') === '1';
    const weekOverrideParam = searchParams.get('weekOverride');
    const weekOverride = weekOverrideParam !== null && Number.isInteger(Number(weekOverrideParam))
      ? Math.max(1, Math.trunc(Number(weekOverrideParam)))
      : null;
    const weeklyKey = weeklyParam ? (weekOverride ?? getCurrentWeekNumber()) : 0;
    const forgottenArts = weeklyParam
      ? getActiveMutations(weeklyKey).some(m => m.id === 'forgotten-arts') : false; // challenge-only
    const teleportStaffLevel = forgottenArts ? 0 : Number(teleportParam) || 0;
    const playersActs = actsParam
      ? actsParam.split(',').map(Number).filter(n => n >= 1 && n <= 5)
      : [1, 2, 3, 4, 5];
    const hirelingAura   = searchParams.get('hirelingAura')   !== '0';  // default true
    const disableChat    = searchParams.get('disableChat')    === '1';  // default false
    const horadricCube   = searchParams.get('cube')           === '1';  // default false
    // Same guard as /api/randomize: extra presents only for an upcoming Krampus challenge.
    const startingPresents = weeklyParam ? resolveStartingPresents(searchParams.get('presents'), weeklyKey) : 1;
    const enablePrereqs  = searchParams.get('noPrereqs')      !== '1';  // default true
    const xpMultiplier   = Math.min(3, Math.max(1, Number(searchParams.get('xpMultiplier')) || 1));
    const xpActsParam    = searchParams.get('xpActs');
    const xpActs = xpActsParam
      ? xpActsParam.split(',').map(Number).filter(n => n >= 1 && n <= 5)
      : [1, 2, 3, 4, 5];
    const xpDifficultiesParam = searchParams.get('xpDifficulties');
    const xpDifficulties = xpDifficultiesParam
      ? xpDifficultiesParam.split(',').map(Number).filter(n => n >= 1 && n <= 3)
      : [1, 2, 3];

    const teleportStaffSpeed = teleportStaffLevel > 0 && searchParams.get('staffSpeed') !== '0';
    // Weekly challenges are never Race Mode — force off (matching the identical
    // guard in /api/randomize) so the cache key resolves even if the link omits
    // raceMode=0. Outside weekly, raceMode defaults true.
    const raceMode = classBuild || weeklyParam || forgottenArts ? false : (searchParams.get('raceMode') !== '0');
    // Same guard as /api/randomize: no exploration options for challenges or Race Mode.
    const exploration = weeklyParam || forgottenArts ? DEFAULT_EXPLORATION : explorationFromParams(name => searchParams.get(name), raceMode);
    const enemyShuffle = weeklyParam ? challengeRandomizesMonsters(weeklyKey) : searchParams.get('enemyShuffle') === '1';
    // Same guard as /api/randomize: no Open Acts for challenges.
    // Same guard as /api/randomize: a challenge plays its own Open Acts settings.
    const openActs = weeklyParam ? challengeOpenActs(weeklyKey)
      : forgottenArts ? DEFAULT_OPEN_ACTS : withLaunchedPool(openActsFromParams(name => searchParams.get(name), raceMode));
    // Picked mutations, normalized the same way /api/randomize does; challenges ignore them.
    const customMutations = weeklyParam ? [] : parseMutationParam(searchParams.get('mut'));
    // Same guard as /api/randomize: challenges keep vanilla skill points.
    const skillPoints = weeklyParam || forgottenArts ? 1 : parseSkillPoints(searchParams.get('skillPoints'));
    // Same guard as /api/randomize: full shuffle for challenges and builds.
    const shuffleAmount = classBuild || weeklyParam || forgottenArts ? 100 : parseShuffleAmount(searchParams.get('shuffle'));
    const extras = weeklyParam || forgottenArts ? DEFAULT_MOD_EXTRAS : modExtrasFromParams(name => searchParams.get(name));
    // Same guard as /api/randomize: challenges keep vanilla quality-of-life settings.
    const qol = weeklyParam || forgottenArts ? DEFAULT_QOL : qolFromParams(name => searchParams.get(name));
    // Same guard as /api/randomize: challenges are always Reign of the Warlock.
    const baseGame = weeklyParam || forgottenArts ? false : baseGameFromParams(name => searchParams.get(name));
    // Same guard as /api/randomize: a challenge plays its own item stats setting.
    const itemRando = weeklyParam ? challengeItemRando(weeklyKey) : forgottenArts ? 0 : parseItemRando(searchParams.get('items'));
    // Same guards as /api/randomize: Generate page only; own-class skills need a full shuffle.
    const mixOff = !!classBuild || weeklyParam || forgottenArts;
    const ownClassSkills = mixOff || shuffleAmount < 100 ? 0 : parseOwnClassSkills(searchParams.get('own'));
    const leftOutClasses = mixOff ? [] : parseLeftOutClasses(searchParams.get('leaveOut'), baseGame);
    const cacheKey = withBuildSegment(
      makeCacheKey(seed, playersCount, teleportStaffLevel, playersActs, hirelingAura, dropSourceParam, disableChat, horadricCube, enablePrereqs, xpMultiplier, xpActs, xpDifficulties, weeklyKey, teleportStaffSpeed, false, raceMode, enemyShuffle, forgottenArts)
        + openActsCacheSegment(openActs) + mutationCacheSegment(customMutations) + skillPointsCacheSegment(skillPoints)
        + shuffleAmountCacheSegment(shuffleAmount) + modExtrasCacheSegment(extras) + baseGameCacheSegment(baseGame)
        + itemRandoCacheSegment(itemRando) + startingPresentsCacheSegment(startingPresents)
        + ownClassSkillsCacheSegment(ownClassSkills) + leftOutCacheSegment(leftOutClasses) + qolCacheSegment(qol)
        + explorationCacheSegment(exploration),
      classBuild?.code,
    );
    const zipBuffer = getCached(cacheKey);

    if (!zipBuffer) {
      return NextResponse.json(
        { error: 'Zip not found. Please generate first.' },
        { status: 404 },
      );
    }

    // The zip's root is the mod folder (src/lib/zip-builder.ts), so it is named after
    // the mod: Windows' Extract All then makes exactly the folder that goes into mods.
    // Must match generateMod's modName.
    const filename = `${baseGameModName(classBuild ? classBuild.modName : `seed${seed}`, baseGame)}.zip`;

    // A stream serves the cached bytes without rebuilding the archive or
    // copying the whole Buffer into a new response body for each download.
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(zipBuffer);
        controller.close();
      },
    });
    return new NextResponse(body, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(zipBuffer.byteLength),
      },
    });
  } catch (error) {
    console.error('Download error:', error);
    return NextResponse.json(
      { error: 'Failed to download' },
      { status: 500 },
    );
  }
}
