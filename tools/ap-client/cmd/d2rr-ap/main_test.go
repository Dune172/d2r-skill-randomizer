//go:build windows

package main

import (
	"context"
	"encoding/binary"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/apc"
	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/ids"
	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/manifest"
	"github.com/Dune172/d2r-skill-randomizer/tools/ap-client/internal/save"
)

func TestLocalManifestWaitsForCompatibleRoom(t *testing.T) {
	a := &app{man: &manifest.Manifest{}, saveDir: t.TempDir()}
	if a.ready() {
		t.Fatal("local manifest allowed game writes before the room handshake")
	}
}

func TestLiveQuestsWaitForSave(t *testing.T) {
	if got := (&app{}).liveQuestChecks(nil, 0); len(got) != 0 {
		t.Fatalf("no save should yield no live checks, got %v", got)
	}
}

func TestSaveChecksRespectRoomOptions(t *testing.T) {
	for _, tc := range []struct {
		name      string
		goal      int
		waypoints bool
		want      int
	}{
		{"normal without waypoints", 0, false, 2},
		{"normal with waypoints", 0, true, 3},
		{"nightmare without waypoints", 1, false, 3},
		{"nightmare with waypoints", 1, true, 5},
	} {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			data := make([]byte, 900)
			binary.LittleEndian.PutUint32(data, 0xaa55aa55)
			copy(data[403:], "Woo!")
			copy(data[701:], "WS")
			copy(data[0x12B:], "Test")
			data[413+2] = 1    // Normal Den of Evil
			data[413+76] = 1   // Normal Baal unlocks Nightmare
			data[413+96+2] = 1 // Nightmare Den of Evil
			for d := 0; d < 3; d++ {
				data[709+d*24+2] = 1 // town waypoint pre-set in all difficulties
			}
			if err := os.WriteFile(filepath.Join(dir, "Test.d2s"), data, 0o600); err != nil {
				t.Fatal(err)
			}
			session, err := apc.NewSession(t.TempDir(), "room", "slot")
			if err != nil {
				t.Fatal(err)
			}
			if err := session.BindCharacter("Test"); err != nil {
				t.Fatal(err)
			}
			a := &app{saveDir: dir, session: session, goalDifficulty: tc.goal,
				includeWaypoints: tc.waypoints, lastSeen: map[string]bool{},
				conn: apc.NewConn("127.0.0.1", 1, "slot", "", session, apc.Handler{})}
			a.pollSave(context.Background())
			checks := session.AllChecks()
			if len(checks) != tc.want {
				t.Fatalf("got %v, want %d checks", checks, tc.want)
			}
			hellWP, _ := ids.WaypointLocationID(2, 0)
			for _, check := range checks {
				if check == hellWP {
					t.Fatal("reported a locked Hell waypoint")
				}
			}
			a.pollSave(context.Background())
			if len(session.AllChecks()) != tc.want {
				t.Fatal("second poll duplicated checks")
			}
		})
	}
}

func TestSaveSelectionDoesNotMergeCharacters(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "One.d2s"), nil, 0600)
	os.WriteFile(filepath.Join(dir, "Two.d2s"), nil, 0600)
	if _, e := selectSave(dir, ""); e == nil {
		t.Fatal("silently selected one of several characters")
	}
	if p, e := selectSave(dir, "One"); e != nil || filepath.Base(p) != "One.d2s" {
		t.Fatalf("%s %v", p, e)
	}
	if _, e := selectSave(dir, "../Other"); e == nil {
		t.Fatal("accepted a character outside the folder")
	}
}
func TestTrainingFragmentsAreIdempotent(t *testing.T) {
	s, e := apc.NewSession(t.TempDir(), "room", "slot")
	if e != nil {
		t.Fatal(e)
	}
	a := &app{session: s}
	items := []apc.NetworkItem{{Item: ids.SkillPointItemID}}
	for i := 0; i < 5; i++ {
		items = append(items, apc.NetworkItem{Item: ids.TrainingFragmentItemID})
	}
	s.ApplyReceivedItems(0, items)
	a.recomputeDesired()
	if a.pointsReceived != 2 {
		t.Fatal("five fragments should add one point")
	}
	s.ApplyReceivedItems(0, items)
	a.recomputeDesired()
	if a.pointsReceived != 2 {
		t.Fatal("resync duplicated training reward")
	}
}

func TestGoalIsTheQuestThatRecordsTheBossOnTheGoalDifficulty(t *testing.T) {
	quest := func(d, act, index int) *save.State {
		return &save.State{CompletedQuests: []save.Quest{{Difficulty: d, Act: act, Index: index}}}
	}
	for act, index := range ids.GoalQuestIndex {
		if !goalReached(quest(1, act, index), goalBoss, 1, act) {
			t.Errorf("act %d: the boss quest did not complete the goal", act)
		}
		if goalReached(quest(0, act, index), goalBoss, 1, act) {
			t.Errorf("act %d: the boss on an easier difficulty completed the goal", act)
		}
		if goalReached(quest(1, act, 0), goalBoss, 1, act) && index != 0 {
			t.Errorf("act %d: another quest of the act completed the goal", act)
		}
	}
	// Baal must not complete a Diablo goal, and an out-of-range act must not panic.
	if goalReached(quest(0, 4, 5), goalBoss, 0, 3) || goalReached(quest(0, 4, 5), goalBoss, 0, 9) {
		t.Fatal("the wrong boss completed the goal")
	}
}

func TestBaalKillThatIsNotTheGoalIsExplained(t *testing.T) {
	baal := func(ds ...int) *save.State {
		st := &save.State{}
		for _, d := range ds {
			st.CompletedQuests = append(st.CompletedQuests, save.Quest{Difficulty: d, Act: 4, Index: 5})
		}
		return st
	}
	// Nightmare Baal on a Hell-goal room says so.
	if got := goalNotYet(baal(0, 1), goalBoss, 2, 4); !strings.Contains(got, "Baal is dead on Nightmare") || !strings.Contains(got, "kill Baal on Hell") {
		t.Fatalf("hell goal: %q", got)
	}
	// All bosses: Baal down on the goal difficulty names the bosses still alive.
	st := baal(1)
	st.CompletedQuests = append(st.CompletedQuests, save.Quest{Difficulty: 1, Act: 0, Index: 5})
	got := goalNotYet(st, goalAllBosses, 1, 4)
	if !strings.Contains(got, "Duriel, Mephisto, Diablo") || strings.Contains(got, "Andariel") {
		t.Fatalf("all bosses: %q", got)
	}
	// Nothing to explain: no Baal kill, or a goal that is not about bosses.
	if goalNotYet(&save.State{}, goalBoss, 1, 4) != "" || goalNotYet(baal(0), goalCheckPercentage, 1, 4) != "" {
		t.Fatal("explained a goal that needed no explaining")
	}
}

func TestChecksTheRoomDoesNotHaveAreNeverRecorded(t *testing.T) {
	session, err := apc.NewSession(t.TempDir(), "room", "slot")
	if err != nil {
		t.Fatal(err)
	}
	a := &app{session: session, lastSeen: map[string]bool{},
		conn: apc.NewConn("127.0.0.1", 1, "slot", "", session, apc.Handler{})}
	// Before the room has said what exists, checks are kept for the reconnect.
	a.sendChecks(context.Background(), []int64{10})
	if len(session.AllChecks()) != 1 {
		t.Fatalf("offline check was dropped: %v", session.AllChecks())
	}
}

// saveHeader is the start of a new character's .d2s: enough to name the character.
func saveHeader(name string) []byte {
	data := make([]byte, 0x12B+16)
	binary.LittleEndian.PutUint32(data, 0xaa55aa55)
	copy(data[0x12B:], name)
	return data
}

// The ready-made Open Acts character and one the player made share the folder: the
// one loaded in the game is bound, without a -character flag.
func TestBindsTheLoadedCharacterAmongSeveralSaves(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "Ready.d2s"), saveHeader("Ready"), 0600)
	os.WriteFile(filepath.Join(dir, "Mine.d2s"), saveHeader("Mine"), 0600)
	session, err := apc.NewSession(t.TempDir(), "room", "slot")
	if err != nil {
		t.Fatal(err)
	}
	a := &app{session: session, saveDir: dir}
	if err := a.bindCurrentCharacter("Mine"); err != nil {
		t.Fatal(err)
	}
	if got := session.CharacterName(); got != "Mine" {
		t.Fatalf("bound %q", got)
	}
	// Once bound, another character is refused.
	if err := a.bindCurrentCharacter("Ready"); err == nil {
		t.Fatal("rebound to a different character")
	}
}

func TestAttachRetryDelayBacksOff(t *testing.T) {
	want := []time.Duration{time.Second, time.Second, 2 * time.Second, 4 * time.Second}
	for n, d := range want {
		if got := attachRetryDelay(n); got != d {
			t.Fatalf("after %d failures: %s, want %s", n, got, d)
		}
	}
	if got := attachRetryDelay(100); got != 30*time.Second {
		t.Fatalf("cap: %s", got)
	}
}

func TestOtherGoalTypes(t *testing.T) {
	var all save.State
	for act, index := range ids.GoalQuestIndex {
		if act != 2 {
			all.CompletedQuests = append(all.CompletedQuests, save.Quest{Difficulty: 2, Act: act, Index: index})
		}
	}
	if goalReached(&all, goalAllBosses, 2, 4) {
		t.Fatal("All Bosses finished without Mephisto")
	}
	all.CompletedQuests = append(all.CompletedQuests, save.Quest{Difficulty: 2, Act: 2, Index: ids.GoalQuestIndex[2]})
	if !goalReached(&all, goalAllBosses, 2, 4) || goalReached(&all, goalAllBosses, 1, 4) {
		t.Fatal("All Bosses: wrong answer on Hell or Nightmare")
	}

	cows := &save.State{}
	cows.CowKingKilled[1] = true
	if !goalReached(cows, goalCowKing, 1, 4) || goalReached(cows, goalCowKing, 0, 4) {
		t.Fatal("Cow King read from the wrong difficulty")
	}
	// The save never finishes a percentage goal: the room's count does.
	if goalReached(&all, goalCheckPercentage, 2, 4) {
		t.Fatal("a save finished a percentage goal")
	}

	for _, c := range []struct {
		found, all, pct int
		want            bool
	}{{59, 100, 60, false}, {60, 100, 60, true}, {7, 11, 60, true}, {6, 11, 60, false}, {0, 0, 10, false}, {11, 11, 100, true}} {
		if got := checkGoalReached(c.found, c.all, c.pct); got != c.want {
			t.Errorf("%d of %d at %d%%: %v", c.found, c.all, c.pct, got)
		}
	}
}

func TestSlotDataSetsTheGoalType(t *testing.T) {
	a := &app{session: boundSession(t, t.TempDir())}
	a.applySlotData(map[string]any{"goal_difficulty": float64(1), "goal_act": float64(2),
		"goal_type": float64(goalCheckPercentage), "goal_check_percentage": float64(75)})
	if a.goalType != goalCheckPercentage || a.goalPercent != 75 || a.goalAct != 2 {
		t.Fatalf("type %d percent %d act %d", a.goalType, a.goalPercent, a.goalAct)
	}
	a.applySlotData(map[string]any{"goal_difficulty": float64(0), "goal_act": float64(4)})
	if a.goalType != goalBoss {
		t.Fatal("a room without goal_type is not a boss goal")
	}
}

// The advice names how to reopen Cain's quest, only where the room still wants its check.
func TestCainAdvice(t *testing.T) {
	cain := func(d int) int64 {
		id, ok := ids.QuestLocationID(d, ids.CainAct, ids.CainQuestIndex)
		if !ok {
			t.Fatalf("no Cain check on difficulty %d", d)
		}
		return id
	}
	if got := ids.QuestNames[ids.CainAct][ids.CainQuestIndex]; got != "The Search for Cain" {
		t.Fatalf("Cain's quest is %q", got)
	}
	closed := &save.State{CainClosed: [save.Difficulties]bool{true, true, false}}
	all := []int64{cain(0), cain(1), cain(2)}

	got := cainAdvice(closed, 2, all)
	if got[0] == "" || got[1] == "" || got[2] != "" {
		t.Fatalf("advice %q", got)
	}
	if !strings.Contains(got[1], "nightmare") || !strings.Contains(got[1], "Save and Exit") {
		t.Errorf("advice %q", got[1])
	}
	if got := cainAdvice(closed, 0, all); got[0] == "" || got[1] != "" {
		t.Errorf("past the highest difficulty in play: %q", got)
	}
	if got := cainAdvice(closed, 2, []int64{cain(1)}); got[0] != "" || got[1] == "" {
		t.Errorf("Normal's check is already found: %q", got)
	}
	if got := cainAdvice(&save.State{}, 2, all); got != [save.Difficulties]string{} {
		t.Errorf("nothing is closed: %q", got)
	}
}
