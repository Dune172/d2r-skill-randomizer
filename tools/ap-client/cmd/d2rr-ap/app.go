//go:build windows

package main

import (
	"context"
	"sync"
	"time"

	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/apc"
	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/game"
	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/manifest"
	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/save"
)

// Poll live checks and reconcile what the character holds.
const pollInterval = 400 * time.Millisecond

// app owns the poll loop that joins the save file, the game and the server.
type app struct {
	man     *manifest.Manifest
	session *apc.Session
	conn    *apc.Conn
	saveDir string
	class   string
	dryRun  bool

	baseURL                                                     string
	modOut                                                      string
	saveDirFlag                                                 string
	characterFlag, gameDir, localManifest, stateDir, statusFile string
	installMod, launchGame, setupOK                             bool
	player                                                      uintptr
	pointSample                                                 int
	pointSampleOK                                               bool
	balance                                                     game.PointBalance
	difficultySource                                            string
	lastStatus                                                  time.Time
	difficultyProfile                                           game.DifficultyProfile

	mu       sync.Mutex
	lastSeen map[string]bool
	// checksQuiet: saving checks is failing, so "check:" lines are held back.
	checksQuiet bool

	// Last value written, so the log speaks only on change, and how many points had been
	// received when it landed.
	lastPointsWritten int
	receivedAtWrite   int

	// Skill points Archipelago has sent. The client hands the player unspent points and
	// the game builds the skill when one is spent.
	pointsReceived int
	// The last item summary logged, so it is repeated only when something changed.
	itemSummary string

	// From slot_data: which optional grants this room uses.
	statPointsPooled bool
	keyItems         bool
	deathLink        bool

	// Items sent to and from this slot, shown in the game's message box until they
	// expire, and what the box shows now.
	messages     []shownMessage
	messageBox   uintptr
	messageShown string
	messageOK    bool
	messageRetry time.Time
	// Which optional kinds of message the player wants in the game (/chat, /joins).
	messagePrefs messagePrefs

	// Test seams: a character made of a map, and a death that goes nowhere.
	fakeGame  gameView
	sendDeath func(ctx context.Context, cause string) error

	// A Skill Lock Trap withholds unspent skill points until this time.
	skillLockUntil time.Time

	// DeathLink. pendingDeaths are deaths received and not yet carried out; killStarted
	// is when the current one was written, so a write the game ignores can be noticed.
	pendingDeaths int
	deathQueuedAt time.Time
	killStarted   time.Time
	// linkKillAt is when the app emptied life for a death from the room; that death is
	// not sent back to the room (see reportDeath).
	linkKillAt      time.Time
	killUnsupported bool
	wasDead         bool

	// Last line logged per topic, so a standing condition is stated once.
	notes map[string]string

	// The AP class's own 30 skill ids, from the manifest. Only these count as SPENT:
	// innate skills and anything granted by charstats sit in the list at level 1 and
	// were never paid for, so counting them would swallow points the player is owed.
	classSkillIDs map[int]bool
	// Their names, for messages the player has to act on.
	classSkillNames map[int]string

	gc       *game.Client
	attached bool

	// Goal from slot_data: the act boss and the difficulty to kill it on. goalDifficulty
	// is -1 until Connected arrives, so the goal is never reported against a guess.
	goalDifficulty int
	goalAct        int
	// What finishes the slot (goalBoss, goalAllBosses, ...) and, for a share of checks,
	// the percentage.
	goalType    int
	goalPercent int

	// Retained so the mod fetch can be retried without another Connected packet.
	slotData      map[string]any
	lastSetupTry  time.Time
	setupFailures int
	// setupNotBefore paces retries (and honours a server's Retry-After); setupBlocked
	// stops them for good when the app and the site disagree on the mod format.
	setupNotBefore time.Time
	setupBlocked   bool
	// The mod zip and manifest from the last successful fetch, so a retry after a
	// failed install does not ask the server to build the mod again.
	fetchedZip []byte
	fetchedMan *manifest.Manifest

	// Which optional check groups the room generated with, from slot_data. Sending a
	// check for a location the room does not contain is rejected by the server, so
	// these are read rather than assumed.
	includeWaypoints bool
	includeAreas     bool
	includeLevels    bool
	levelCap         int
	// includeSuperUniques: the room has super-unique kill checks.
	includeSuperUniques bool

	// Latest parsed save, kept so area checks can resolve the current difficulty. The
	// save is the only thing that proves which difficulties are even unlocked.
	lastState *save.State
	// newCharacter: the bound save is still the header D2R writes at creation, so the
	// character is on Normal (set by pollSave while the save cannot be parsed).
	newCharacter bool
	lastDiffWarn time.Time

	// Difficulty the player told us they are on, or -1 to infer. Area checks need a
	// difficulty and no reliable automatic source has been found (see
	// internal/save/difficulty.go), so on a Nightmare or Hell goal this is how you get
	// them filed correctly while farming a difficulty you have already finished.
	// difficultyFlag is -difficulty as given (-1 when absent); a flag wins over a saved
	// /difficulty choice. difficultyHinted: the Nightmare/Hell advice was printed.
	difficultyOverride int
	difficultyFlag     int
	difficultyHinted   bool
	// The player unit a Normal sample of the memory field was last tried for.
	normalSampledFor uintptr

	// Lines typed in the window that the app answers itself, handled on the poll loop.
	commands chan consoleCommand

	// Why the game side is idle, and when each reason was last logged, so a standing
	// condition is stated once a minute rather than every 400ms.
	lastAttachWarn string
	attachWarnedAt map[string]time.Time

	// When the player unit first stopped resolving, used to decide when to re-attach.
	noPlayerSince time.Time
	// Attach backoff after failures in a row, and the game process already verified
	// (command line, mod files, executable), so a re-attach to it skips that work.
	attachNotBefore time.Time
	attachFailures  int
	verifiedPID     uint32
	// The last Battle.net check, the unit it was made for, and its answer.
	online           bool
	onlineCheckedAt  time.Time
	onlineCheckedFor uintptr
	// When the UI or waypoint offset was first seen unresolved, for the same reason, and
	// whether the next attach is such a retry (and so not worth announcing).
	offsetsMissingSince time.Time
	offsetsRetries      int
	reattaching         bool

	// The confirmed in-memory quest layout, once the save has proved one. Zero value
	// means unproven, and quest checks stay on the save path until it is.
	questLayout    game.QuestLayout
	questLayoutOK  bool
	warnedNoLayout bool
}

func (a *app) ready() bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.setupOK && a.slotData != nil && a.man != nil && a.saveDir != ""
}

func (a *app) run(ctx context.Context) {
	ticker := time.NewTicker(pollInterval)
	defer ticker.Stop()
	defer a.detachGame()

	for {
		select {
		case <-ctx.Done():
			return
		case cmd := <-a.commands:
			a.handleCommand(cmd)
		case <-ticker.C:
			a.writeStatus()
			// Needs only the room, so it runs before the game is ready too.
			a.maybeReportCheckGoal(ctx)
			if !a.ready() {
				// Retry rather than wait forever. ensureMod used to run ONLY on
				// connect, so a transient failure (D2RR server not up yet) wedged the
				// client permanently — no grants, no checks, and nothing in the log
				// after the initial error.
				a.retrySetup()
				continue
			}
			a.pollGame(ctx)
			a.pollSave(ctx)
			// After pollSave, which supplies the save state the difficulty check needs,
			// and after pollGame, which does the attaching.
			a.pollProgress(ctx)
		}
	}
}

// seen records a save-derived check key, so log lines fire once rather than every tick.
func (a *app) seen(key string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.lastSeen[key] {
		return true
	}
	a.lastSeen[key] = true
	return false
}
